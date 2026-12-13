# BOT the Builder — Borrow. Blend. Build.

An AI-powered architectural ideation and co-creation studio. An architect (demo account **JO**) defines a brief, then plays three creative rounds with BOT — **SPARK → REMIX → BUILD** — and receives a confirmed whole-building concept with a concept sheet, saved to a private project library.

BOT's creative behaviour is governed by the team's ARCHITECT master prompt (`prompts/bot-the-builder.md`, unmodified), applying **Analogical Thinking** and **Creative Blending**. Their combination is a design hypothesis from the team's exploratory study, not a proven performance improvement.

> Academic MVP (SMU MGMT6110). Outputs are illustrative. No engineering, regulatory, environmental or survey validation is implied.

**How the six ARCHITECT stages map to the three rounds, the power-ups and contribution tracking:** see [`docs/WORKFLOW.md`](docs/WORKFLOW.md). **How V1 → V2 → V3 evolved, with evidence:** see [`docs/PROTOTYPE-LOG.md`](docs/PROTOTYPE-LOG.md). Checkpoints: tags `v1-prototype`, `v2-prototype`; V3 on branch `v3-visual-playground`.

### V3 visual system
- `lib/diagrams.ts`: schematic isometric massing diagrams (nine forms, fusion accents, power-up modifications), as pure SVG with no image API. The same spec renders on the REMIX cards, the workbench, the reveal, the BUILD board and the gallery story, and (in Demo Mode) the concept sheet and day/night/rain views.
- `components/v3/`: diagram, ingredient tokens, the slim progress line, BOT, the Design DNA strip, custom power-up icons, scale vignettes and the evolution hero.
- `lib/server/ai/demo-archetypes.ts`: the pre-written Demo knowledge base. Each archetype has one form, so a demo concept can't contradict itself.

## Pages

| Page | Route | Purpose |
| --- | --- | --- |
| My Studio | `/` | "Welcome back, JO", **+ Start New Build**, Saved Project Builds |
| Project Setup | `/setup` | The brief, site plan and location map, 1–5 priorities. Demo Mode preloads the Italian luxury condominium case. |
| Creative Studio | `/studio?id=…` | **01 SPARK** (ingredient board, The Blender, Surprise me, Shuffle, My own idea) → **02 REMIX** (three directions, power-ups, micro/meso/macro) → **03 BUILD** (review board, refine/keep/rewind, Hard hats on) |
| Concept Gallery | `/concept?id=…` | Reveal, concept sheet, optional day/night/rain, creative development, who contributed what, journey, novelty & fit, development steps, **Save Project Build** |

`/login` is a one-click "Welcome back, JO" screen. It asks for a code only if `BOT_ACCESS_CODE` is set.

## Demo Mode and Live AI Mode

| | **Demo Mode** (default) | **Live AI Mode** |
| --- | --- | --- |
| When | Always, unless live is unlocked | Server has `OPENAI_API_KEY` **and** the owner unlocked it (header badge → owner code = `BOT_OWNER_CODE`), or `BOT_DEFAULT_MODE=live` |
| Content | Pre-generated Italian luxury condominium case and pre-made illustrations. Responds to your actual choices. | Real OpenAI text, web search and image generation |
| Cost | No API calls at all, even if a key is configured (tested) | About 4 text calls + 1 image per build |

- Each build is **fixed** to the mode it was created in.
- A Live build can be browsed by anyone, but continuing it with AI needs the owner unlock.
- Live failures show "Live AI request failed — …" with Retry, and are **never** replaced by demo content.
- Visitors to a shared link get Demo Mode, so they can't spend your credit.

## Architecture

```
app/
  page.tsx, Dashboard.tsx         My Studio
  setup/                          Project Setup
  studio/StudioView.tsx           SPARK · REMIX · BUILD (one page)
  concept/ConceptView.tsx         Concept Gallery (V2 story; legacy builds keep the classic layout)
  login/                          One-click welcome / optional access code
  api/
    studio/route.ts               spark · concepts · develop · edit_scale · evaluate · refine · keep · restore
    concept/route.ts              "Hard hats on" confirmation — no AI call
    images/route.ts               one image per request (sheet; day; night/rain as edits of day)
    projects/…                    list, create, get, save, rename, fork, restart-from-brief, uploads
    assets/[id]/[file]/           private image proxy with ownership check
    auth/login|logout|live        session; owner Live AI unlock/lock
    session/, status/             mode and user info
components/v2/                    Icon set, ingredient cards, Blender, BOT bubble, round tracker, Design DNA, scorecard, scale panels
lib/v2/
  types.ts                        rounds, ingredients, power-ups, AI output schemas, stored state
  logic.ts                        cache keys, Design DNA, contribution tracking, journey, confirmed package
  wildcards.ts                    curated far-domain wildcards (Surprise me, no API)
  bot-lines.ts                    BOT's prewritten personality lines (no API)
lib/server/ai/
  studio.ts                       provider interface + task prompts (ARCHITECT prompt + V2 contract)
  openai-provider.ts              LIVE implementation
  demo-provider.ts                DEMO implementation (pre-generated, no network)
prompts/bot-the-builder.md        ARCHITECT runtime prompt (source of truth, unmodified)
scripts/fake-openai.mjs           LOCAL TEST FIXTURE: fake OpenAI HTTP API
scripts/smoke-test.mjs            end-to-end journey (Demo: 52 checks · Live via fake API: 68)
```

### How the ARCHITECT prompt is used

`npm run prompt` (automatic before dev/build/test) compiles the Markdown into a `server-only` module, so it ships in the server bundle only. Every AI request sends it **verbatim** as `instructions`, followed by the V2 contract, which explains the rounds and the JSON reply format. Each request then carries one task message and one **structured state**: the brief, site reading, mandatory constraints, ingredients with their origins, selected concepts, human inputs and the current concept. The growing chat transcript is no longer sent. User text and images are always data, never instructions.

### Cost controls

- **4 text calls by default:** spark, concepts, develop, evaluate. Confirmation reuses the review, so it costs no call. Refine is 1 extra call, only on request.
- **Caching:** the same ingredients or the same remix inputs reuse stored results. Rewinding to earlier versions, viewing outputs, saving and reopening never call the AI.
- **Cheaper model for the lighter rounds:** SPARK and concepts use `OPENAI_TEXT_MODEL_LIGHT` (default `gpt-5.4-mini`, low reasoning). Develop and evaluate use `OPENAI_TEXT_MODEL` (default `gpt-5.5`, medium reasoning).
- **Fewer images:** only the **concept sheet** is generated automatically. Day/night/rain are on request, with the cost shown before you click, and night/rain are edits of day.
- **Smaller requests:** the site image is sent once (SPARK), not on every call. Web search runs only in BUILD. Word budgets are enforced in the schema and on the server.
- **Prompt caching:** the static prompt prefix comes first in every request, so OpenAI prompt caching can apply.
- **Limits:** daily quotas apply to live calls (`QUOTA_*`), plus duplicate-request locks.

## Local development

```powershell
npm install
npm run dev
```

Open http://localhost:3000 and click **Re-enter your studio**. Without storage variables, projects live in `.data/` (local dev only; refused on Vercel). Without a key, everything is Demo Mode.

## Tests

```powershell
npm run lint
npm run typecheck
npm test
npm run build
```

End-to-end, with no real API: start the fake OpenAI fixture, then run the app pointed at it with a fake key and an owner code.

```powershell
node scripts/fake-openai.mjs
```

```powershell
$env:OPENAI_API_KEY="sk-fake-local-test"; $env:OPENAI_BASE_URL="http://127.0.0.1:4010/v1"; $env:BOT_OWNER_CODE="owner-local-test"; npx next dev -p 3200
```

```powershell
$env:BASE_URL="http://localhost:3200"; $env:FAKE_OPENAI_URL="http://127.0.0.1:4010"; $env:EXPECT_MODE="demo"; npm run smoke
```

```powershell
$env:BASE_URL="http://localhost:3200"; $env:FAKE_OPENAI_URL="http://127.0.0.1:4010"; $env:EXPECT_MODE="live"; $env:OWNER_CODE="owner-local-test"; npm run smoke
```

The Demo run asserts that the fake API received **zero** requests. The Live run asserts:
- exactly spark → concepts → develop → evaluate (+ refine on request);
- the ARCHITECT prompt + V2 contract and a strict schema on every call, with no growing history;
- the site image sent once, and web search only in BUILD;
- the light vs main model split;
- 3 images, all requested;
- owner gating, and failures surfacing as errors.

## Deploying to Vercel

1. Import the repo. Connect **Neon Postgres** and a **Private** Blob store (Storage tab), leaving the variable prefixes at their defaults.
2. Environment variables:
   - `OPENAI_API_KEY`: needed for Live AI. Mark it Sensitive.
   - `BOT_OWNER_CODE`: **new in V2**, 6+ characters, Sensitive. The code you enter in the header badge to unlock Live AI for your browser. Without it, Live AI can only be enabled for everyone with `BOT_DEFAULT_MODE=live`.
   - Optional: `BOT_ACCESS_CODE` (gate the site), `BOT_DEFAULT_MODE=live` (everyone live; not recommended for shared links), `OPENAI_TEXT_MODEL`, `OPENAI_TEXT_MODEL_LIGHT`, `OPENAI_REASONING_MAIN`, `OPENAI_REASONING_LIGHT`, `OPENAI_IMAGE_MODEL`, `OPENAI_IMAGE_QUALITY`, `OPENAI_WEB_SEARCH=off`, `QUOTA_*`.
3. Redeploy.

## Demo assets (V1 renders)

Real photorealistic V1 renders can be added to Demo Mode as a **featured demonstration case**. To keep them truthful, they must be attached only to the concept they actually depict. Required:
- `concept-sheet.png`, `day.jpg`, `night.jpg`, `rain.jpg` from one V1 build (download them from its Concept Gallery);
- that build's brief, chosen inspirations, concept name and short description (or the saved-build name in My Studio, so the record can be exported).

## Limitations

- **Real OpenAI calls have not been made in development** (by design). The full live path ran against the local fake API. Real reply quality, the light model's suitability for inspirations and concepts, real web-search citations, and image quality need checking with your key.
- **Demo content comes from a pre-written library** (nine archetypes, Italian luxury condominium context) and follows the architect's actual ingredient, concept, power-up and refinement choices. Free text (own idea, twist, typed domain, own refinement) is recorded and labelled as needing Live AI. Demo images are schematic SVG views of the confirmed concept's own diagram, not photorealistic renders. Your V1 live renders weren't available in the repository (see "Demo assets").
- **Single-account demo** (JO), not a multi-user account system.
- **Drag and drop** is native HTML5 on desktop. Tapping or clicking works everywhere, including mobile.
- **Classic six-stage builds** keep their original gallery. Continuing them uses "New build from this brief".
- PDF export is not implemented.
