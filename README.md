# BOT the Builder

A guided human–AI co-creation studio for early-stage architectural concepts. An architect (the demo account **JO**) defines a brief, co-creates with BOT across six stages (Discover → Explore → Challenge → Develop → Evaluate & Refine → Confirm), then receives a confirmed concept package with site-aware drawings and renders saved to a private project library.

BOT's creative behaviour is governed by the team's ARCHITECT master prompt (`prompts/bot-the-builder.md`), which applies **Analogical Thinking** and **Creative Blending**. Their combination is a design hypothesis from the team's exploratory study, not a proven performance improvement.

> Academic MVP (SMU MGMT6110). Outputs are illustrative. No engineering, regulatory, environmental or survey validation is implied.

## Four pages

| Page | Route | Purpose |
| --- | --- | --- |
| My Studio | `/` | Welcome back JO, **+ Start New Build**, Saved Project Builds (image-led cards) |
| Project Setup | `/setup` | Brief fields, site plan and location map uploads, 1–5 priorities, **Begin Ideation →** |
| Creative Studio | `/studio?id=…` | All six stages on one page: journey route, option cards, own-idea input, evolving concept, decisions |
| Concept Gallery | `/concept?id=…` | Concept package, Concept Sheet / Day / Night / Rain, downloads, **Save Project Build →** |

`/login` is the access gate for the protected single-account demo. It sits outside the creative workflow.

## Architecture

```
app/
  page.tsx, Dashboard.tsx        My Studio
  setup/                          Project Setup
  studio/                         Creative Studio (single reusable page, six stages)
  concept/                        Concept Gallery
  login/                          Demo access gate
  api/
    ideate/route.ts               start / respond / keep_concept / refine_again / revisit
    concept/route.ts              final package — only after explicit confirmation
    images/route.ts               concept sheet, day (generate/edit with site refs), night & rain (edits of day)
    projects/route.ts             list saved builds, create draft
    projects/[id]/route.ts        get, save (name), rename, fork ("refine a copy")
    projects/[id]/uploads/        site plan / location map upload (sniffed, size-limited)
    assets/[id]/[file]/           private image proxy with ownership check
    auth/login|logout, session/
components/                       AppShell, brand (mascot, isometric city), UI kit, upload field, studio parts
lib/
  schemas.ts                      Zod: brief, BOT reply, evaluation, site analysis, concept package
  workflow.ts                     application-enforced stage rules, revisit/supersede, confirmation checks
  precedents.ts                   "verified" only if the URL was actually retrieved by web search
  image-prompts.ts                one design specification + site context for every view
  session-token.ts                HMAC-signed session cookie (Web Crypto)
  server/
    env.ts                        server-only config; model IDs; mock/storage modes
    auth.ts, http.ts              session check, safe error mapping (no stack traces to clients)
    ai/                           prompt assembly, OpenAI provider, labelled mock provider
    projects/                     store (Neon + private Blob, or local dev files), ownership-checked service
    generated/architect-prompt.ts AUTO-GENERATED at build from prompts/bot-the-builder.md (git-ignored)
prompts/bot-the-builder.md        ARCHITECT runtime prompt (source of truth, unmodified)
proxy.ts                          redirects signed-out page visits to /login
scripts/generate-prompt.mjs       compiles the prompt into a server-only module
scripts/smoke-test.mjs            43-check end-to-end API test of the JO journey (mock server)
tests/                            Vitest unit tests
```

### How the ARCHITECT prompt is loaded

1. `prompts/bot-the-builder.md` is the unmodified master prompt.
2. `npm run prompt` runs automatically before `dev`, `build` and `test`. It compiles the prompt into `lib/server/generated/architect-prompt.ts`, which starts with `import "server-only"`. The prompt is therefore bundled with the serverless functions. It is never placed in `public/` and never shipped to the browser. The build was checked: the prompt text appears only in `.next/server`.
3. Every ideation and concept request sends the prompt verbatim as the model `instructions`, plus a short **runtime contract**. The contract explains the JSON reply format and data handling and does not change the creative logic.
4. The `{placeholders}` are field names. The actual brief travels as structured JSON in a `<project_brief>` user message, together with the vision site analysis and every architect turn. User text and images are always data, never instructions.
5. The full conversation is rebuilt server-side from stored state on each turn, so the browser never holds or sends the prompt or history.

### OpenAI usage (server-side only)

| Step | API | Model (env) |
| --- | --- | --- |
| Site analysis of uploaded plan/map | Responses API + image input, structured output: observed / inferred / unknown | `OPENAI_TEXT_MODEL` (default `gpt-5.5`) |
| Each BOT turn | Responses API, Zod structured output, ARCHITECT instructions | `OPENAI_TEXT_MODEL` |
| Stage 5 precedents | `web_search` tool. Retrieved source URLs are matched; only matches are "verified" | `OPENAI_TEXT_MODEL` |
| Final concept package | Responses API, structured output | `OPENAI_TEXT_MODEL` |
| Concept sheet + day render | `images.edit` with the actual site plan/map images when supplied, else `images.generate`; 1536×1024 | `OPENAI_IMAGE_MODEL` (default `gpt-image-2`) |
| Night + rain | `images.edit` using the stored **day render** as the reference | `OPENAI_IMAGE_MODEL` |

The model IDs are configurable. The defaults were picked from the installed OpenAI SDK's model list and current OpenAI docs, but **your project's access to them has not been verified**. Check the [models page](https://developers.openai.com/api/docs/models) and set `OPENAI_TEXT_MODEL` and `OPENAI_IMAGE_MODEL` to models your key can use.

### Integrity and safety

- **Stage rules are enforced by the app.** A reply can stay or advance one stage. Stage 5 refinements stay in Stage 5, and only **Keep Current Concept** reaches Stage 6. Revisiting a stage marks later decisions as superseded, and any confirmed package moves to the project history; it is never silently discarded.
- **Confirmation is version-bound.** The package can only be generated at Stage 6, after BOT's ready summary, for the current concept version. Stale confirmations get a 409.
- **Duplicate and stale requests are blocked** by optimistic revision checks plus a per-project request lock. Parallel image results are merged safely, and existing images are never regenerated.
- **Every project and asset read checks ownership** against the server-assigned owner. Assets are private and streamed only through `/api/assets/...`.
- **Inputs are bounded:** request size limits, Zod validation, upload type sniffing (JPEG/PNG/WebP) and a 2.5 MB cap after in-browser compression (EXIF orientation preserved).
- **Spending is bounded:** daily quotas per demo account for ideation, packages and images, plus function timeouts (`maxDuration` 300 s).
- **Errors are safe:** clients get messages, never stack traces or raw system instructions.

## Local development (no OpenAI key, mock mode)

Requires Node 20.9+.

```powershell
npm install
npm run dev
```

Open http://localhost:3000 and sign in with the **local-only** demo code `jo-local-demo`.

Without `OPENAI_API_KEY`, the app runs in **mock mode**. A red banner, "MOCK OUTPUT" image labels and `[MOCK]` text make it clear these are sample responses, not AI output. Without `DATABASE_URL` and `BLOB_READ_WRITE_TOKEN`, projects are stored in `.data/` (git-ignored). That file store is local development only and is refused on Vercel.

Do not put the real OpenAI key in a local `.env` file; live testing happens on the protected Vercel deployment.

## Tests

```powershell
npm run lint
npm run typecheck
npm test
npm run build
```

End-to-end API smoke test, run against a running **mock** dev server:

```powershell
$env:BASE_URL="http://localhost:3000"; npm run smoke
```

It covers the JO journey from setup and upload through all six stages, refinement, revisit, confirm, parallel sheet/day generation, night-from-day, save, list, re-sign-in and reopen without regeneration. It also checks unauthenticated, forged-session, unknown-project, unreferenced-asset and path-traversal requests, stale and duplicate submissions, and the "refine a copy" path that leaves the saved original untouched.

## Deploying to Vercel

1. **Import the GitHub repo** in Vercel (framework: Next.js; defaults are fine; `npm run build` compiles the prompt first).
2. **Storage** (Project → Storage):
   - Add **Neon Postgres** from the Marketplace and connect it to the project. This injects `DATABASE_URL`. Tables are created automatically on first use.
   - Create a **Blob store with _Private_ access** and connect it. This injects `BLOB_READ_WRITE_TOKEN`.
3. **Environment variables** (Project → Settings → Environment Variables, Production and, if you test there, Preview). Mark secrets **Sensitive**:
   - `OPENAI_API_KEY`: your OpenAI project key. Enter it only here.
   - `BOT_ACCESS_CODE`: an access code of your choice (6+ characters).
   - `SESSION_SECRET`: a random string of 32+ characters.
   - Optional: `OPENAI_TEXT_MODEL`, `OPENAI_IMAGE_MODEL`, `OPENAI_IMAGE_QUALITY`, quotas.
4. **Redeploy** after saving variables.
5. **Protect the deployment:** keep Vercel Deployment Protection on for previews. The access code gate protects the app itself.
6. **Set OpenAI usage limits and alerts** in the OpenAI dashboard before sharing the link. One full session is roughly 8–15 text calls, 1 web-search evaluation and 2–4 images.

On Vercel, missing storage or auth configuration returns a clear 503 configuration error. The app does not silently fall back to mock mode or local files.

## Limitations

- **Single-account protected demo.** One server-assigned owner (`jo`) behind a shared access code. It is clearly labelled and is not a multi-user account system. Adding real auth (e.g. Auth.js or Clerk) would only replace `requireSession()`.
- **Live OpenAI behaviour is untested locally** because no key was used by design. Structured-output schemas were validated with the SDK's strict JSON-schema conversion, but real model replies, web-search citations, image quality and site fidelity must be checked on the protected Vercel deployment.
- **Visual consistency** between the sheet, day, night and rain views is pursued (one shared specification, day render as the edit reference) but not guaranteed. Surroundings are indicative, not surveyed.
- **Precedent verification** depends on the web-search tool returning matching URLs. Otherwise precedents are labelled "uncertain" or "unverified".
- **Unsaved drafts** are kept server-side by URL but are listed in My Studio only after **Save Project Build**.
- PDF export is not implemented (optional in the brief).
