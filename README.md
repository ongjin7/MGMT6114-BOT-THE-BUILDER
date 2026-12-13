# BOT the Builder

A guided human–AI co-creation studio for early-stage architectural concepts. An architect (the demo account **JO**) defines a brief, co-creates with BOT across six stages (Discover → Explore → Challenge → Develop → Evaluate & Refine → Confirm), then receives a confirmed concept package with site-aware drawings and renders saved to a private project library.

BOT's creative behaviour is governed by the team's ARCHITECT master prompt (`prompts/bot-the-builder.md`), which applies **Analogical Thinking** and **Creative Blending**. Their combination is a design hypothesis from the team's exploratory study, not a proven performance improvement.

> Academic MVP (SMU MGMT6110). Outputs are illustrative. No engineering, regulatory, environmental or survey validation is implied.

## Operating modes

The app is fully API-ready. One environment variable decides the mode, checked on the server for every request:

| | **Demo Mode** | **Live AI Mode** |
| --- | --- | --- |
| When | `OPENAI_API_KEY` is not set (or `BOT_MOCK_MODE=1`) | `OPENAI_API_KEY` is set in Vercel's server environment |
| BOT replies, site analysis, evaluation, package | Labelled sample responses (`lib/server/ai/mock-provider.ts`) | OpenAI Responses API (`lib/server/ai/openai-provider.ts`) |
| Images | Labelled placeholder images | OpenAI image generation and edits |
| Indicator | Red "Demo Mode" banner on every page, plus a header badge; samples tagged "Demo" | Green "Live AI Mode" header badge (also on the sign-in page) |

- **Switching to live** needs no code changes: add the key in Vercel and redeploy.
- **Same app in both modes.** Both providers implement one `AIProvider` interface (`lib/server/ai/types.ts`), and `lib/server/ai/index.ts` picks one by mode. Routes, storage and every frontend component are identical.
- **No silent fallback.** A failed live request returns an error ("Live AI request failed — …") with **Retry**. It is never replaced by a demo sample, and the project is left unchanged.
- **Labels stay with the content.** Each stored reply and image records whether it came from Demo Mode, so demo content in a saved project stays labelled after you go live.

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
    env.ts                        server-only config; model IDs; Demo/Live mode; storage mode
    auth.ts, http.ts              session check, safe error mapping (no stack traces to clients)
    ai/                           prompt assembly; openai-provider (live) and mock-provider (demo) behind one interface
    projects/                     store (Neon + private Blob, or local dev files), ownership-checked service
    generated/architect-prompt.ts AUTO-GENERATED at build from prompts/bot-the-builder.md (git-ignored)
prompts/bot-the-builder.md        ARCHITECT runtime prompt (source of truth, unmodified)
proxy.ts                          redirects signed-out page visits to /login
scripts/generate-prompt.mjs       compiles the prompt into a server-only module
scripts/smoke-test.mjs            end-to-end API test of the JO journey (Demo Mode: 46 checks; Live via fake API: 62)
scripts/fake-openai.mjs           LOCAL TEST FIXTURE: fake OpenAI HTTP API to exercise Live AI Mode without a key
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

## Local development (Demo Mode)

Requires Node 20.9+.

```powershell
npm install
npm run dev
```

Open http://localhost:3000 and click **Re-enter your studio** on the "Welcome back, JO" screen. No code is needed unless you set `BOT_ACCESS_CODE`.

Without `OPENAI_API_KEY`, the app runs in **Demo Mode**. A red banner, "DEMO MODE" image labels and `[DEMO]` text make it clear these are sample responses, not AI output. Without `DATABASE_URL` and `BLOB_READ_WRITE_TOKEN`, projects are stored in `.data/` (git-ignored). That file store is local development only and is refused on Vercel.

Do not put the real OpenAI key in a local `.env` file; live testing happens on the protected Vercel deployment.

## Tests

```powershell
npm run lint
npm run typecheck
npm test
npm run build
```

End-to-end API smoke test against a running **Demo Mode** dev server:

```powershell
$env:BASE_URL="http://localhost:3000"; $env:EXPECT_MODE="demo"; npm run smoke
```

**Testing the Live AI Mode code without a real key.** `scripts/fake-openai.mjs` is a local stand-in that speaks the OpenAI HTTP API. It records what the app sends and can inject failures. Start it, then start the app pointed at it with an obviously fake key. The official SDK honours `OPENAI_BASE_URL`.

```powershell
node scripts/fake-openai.mjs
```

```powershell
$env:OPENAI_API_KEY="sk-fake-local-test"; $env:OPENAI_BASE_URL="http://127.0.0.1:4010/v1"; npx next dev -p 3200
```

```powershell
$env:BASE_URL="http://localhost:3200"; $env:EXPECT_MODE="live"; $env:FAKE_OPENAI_URL="http://127.0.0.1:4010"; npm run smoke
```

The live run adds checks that:
- every BOT turn sends the ARCHITECT prompt as `instructions` with a strict JSON schema, and the history grows;
- the site plan goes to the vision model as an actual image;
- `web_search` runs only for Stage 5, and only retrieved URLs become "verified";
- the concept sheet and day render use the site plan as an image-edit reference, and night/rain are edits of the day render;
- upstream text and image failures surface as errors, leave the project unchanged and can be retried.

This proves the integration wiring, not model quality.

It covers the JO journey from setup and upload through all six stages, refinement, revisit, confirm, parallel sheet/day generation, night-from-day, save, list, re-sign-in and reopen without regeneration. It also checks unauthenticated, forged-session, unknown-project, unreferenced-asset and path-traversal requests, stale and duplicate submissions, and the "refine a copy" path that leaves the saved original untouched.

## Deploying to Vercel

1. **Import the GitHub repo** in Vercel (framework: Next.js; defaults are fine; `npm run build` compiles the prompt first).
2. **Storage** (Project → Storage):
   - Add **Neon Postgres** from the Marketplace and connect it to the project. This injects `DATABASE_URL`. Tables are created automatically on first use.
   - Create a **Blob store with _Private_ access** and connect it. This injects `BLOB_READ_WRITE_TOKEN`.
3. **Environment variables** (Project → Settings → Environment Variables, Production and, if you test there, Preview). Mark secrets **Sensitive**:
   - `OPENAI_API_KEY`: your OpenAI project key. Enter it only here.
   - Optional `BOT_ACCESS_CODE` (6+ characters). If set, the welcome screen asks for this code. If not set, JO re-enters with one click.
   - Optional `SESSION_SECRET` (32+ characters). If not set, the cookie-signing secret is derived from `DATABASE_URL`, so connecting Neon is enough.
   - Optional: `OPENAI_TEXT_MODEL`, `OPENAI_IMAGE_MODEL`, `OPENAI_IMAGE_QUALITY`, quotas.
4. **Redeploy** after saving variables.
5. **Protect the deployment.** Without `BOT_ACCESS_CODE`, anyone who has the link can enter as JO. In Live AI Mode that means they can spend your OpenAI credit, up to the daily quotas. Before sharing a live link, either set `BOT_ACCESS_CODE` or turn on Vercel Deployment Protection (Settings → Deployment Protection → Vercel Authentication).
6. **Set OpenAI usage limits and alerts** in the OpenAI dashboard before sharing the link. One full session is roughly 8–15 text calls, 1 web-search evaluation and 2–4 images.

Before step 3's key is added, the deployment runs in **Demo Mode**. After adding `OPENAI_API_KEY` and redeploying, the header badge switches to **Live AI Mode**.

Storage (step 2) is required in **both** modes on Vercel, because saved builds must survive reloads. It also provides the session secret. If they are missing, the app returns a clear 503 configuration error rather than falling back to Vercel's temporary filesystem.

## Limitations

- **Single-account protected demo.** One server-assigned owner (`jo`), entered with one click or an optional shared access code. It is clearly labelled and is not a multi-user account system. Adding real auth (e.g. Auth.js or Clerk) would only replace `requireSession()`.
- **Real OpenAI calls have not been made** (no key was used, by design). The whole live code path was exercised end to end against the local fake OpenAI API: request shapes, structured parsing, web-search source handling, image generate/edit uploads and error handling. What remains is checking real model behaviour on the protected Vercel deployment: whether the configured models are available to your key, reply quality, real web-search citations, image quality and site fidelity.
- **Visual consistency** between the sheet, day, night and rain views is pursued (one shared specification, day render as the edit reference) but not guaranteed. Surroundings are indicative, not surveyed.
- **Precedent verification** depends on the web-search tool returning matching URLs. Otherwise precedents are labelled "uncertain" or "unverified".
- **Unsaved drafts** are kept server-side by URL but are listed in My Studio only after **Save Project Build**.
- PDF export is not implemented (optional in the brief).
