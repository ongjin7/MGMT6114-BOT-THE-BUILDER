# BOT the Builder — Creative Workflow (V3)

> V3 keeps this workflow and methodology. It changes the presentation into a visual playground. Each concept version carries a schematic **diagram spec**: the single source of truth for its words, scale-up, review and images. See `docs/PROTOTYPE-LOG.md` for V1 → V2 → V3.

**Borrow. Blend. Build.** — *Make creativity feel like play.*

V2 keeps the team's ARCHITECT methodology and its two creativity mechanisms, and changes how the architect *experiences* them: three playful rounds instead of six question-and-answer stages. The ARCHITECT master prompt (`prompts/bot-the-builder.md`) is unchanged and is still the instructions of every AI request. A short **V2 platform contract** (`lib/server/ai/studio.ts`) tells the model how the platform now exchanges data. It does not alter the creative logic.

## Six methodological stages → three rounds

| Round (user-facing) | ARCHITECT stage(s) represented | What the architect does | What BOT does |
| --- | --- | --- | --- |
| **01 SPARK** — *Inspiration can come from anywhere.* | 1 Human Inspiration | Adds **My own idea**. Drags or taps ingredient cards into **The Blender**. **Surprise me** draws a far-domain wildcard. **Shuffle** reveals alternates. **Let's create**. | Offers 6 contextual inspirations (near/middle/far) + 6 alternates, each with a transferable principle. Reads the site images once. |
| **02 REMIX** — *Make the ordinary extraordinary.* | 2 Creative Exploration · 3 Creative Challenge · 4 Joint Development & Scale-up | Picks, combines or overrules 3 visual concept directions (or writes their own). Places them on the **workbench** and attaches **power-ups**. Sees the **before → action → after** reveal. Adjusts The Home / The Spaces / The Building. | Generates three directions with different creative logics (conventional / hybrid / unconventional), each with a massing diagram. Remixes coherently and scales the principle up to **micro · meso · macro** in the same step, stating plainly what changed. |
| **03 BUILD** — *Brilliant or bonkers? Let's find out.* | 5 Evaluation & Refinement · 6 Final Confirmation | On the drawing board: sees **One last challenge**, applies a refinement chip or their own solution, or rewinds. Approves with **HARD HATS ON — LET'S BUILD**, which is the explicit Stage 6 confirmation; there is no separate confirmation panel. | Indicative scorecard (originality, interestingness, usefulness, integrative depth, preliminary feasibility), strongest feature, one key challenge, three refinements, novelty & fit (precedents with verification status), and the prepared concept package. |
| **Concept Gallery** (reveal) | 6 (output) | Saves the build, and requests day/night/rain views if wanted. | Concept sheet (automatic); other views on request. |

Stage 3 (Creative Challenge) is no longer a compulsory conversational round. It is available whenever the architect wants it: **Break it** challenges the most conventional feature, **Go wild** forces a distant transformation, and BUILD's challenge question invites a fix. Stage 4's scale-up is never skipped. It is produced automatically with every remix, so the principle always shapes the whole building.

## How the two mechanisms stay operational

| Mechanism | Where it acts |
| --- | --- |
| **Analogical Thinking** (Borrow & Transform) | SPARK ingredients are source domains at near/middle/far distance, each with a working principle (not a look). **Surprise me** adds curated far-domain wildcards (octopus, mechanical watch, open-world game…). **Borrow it** transfers a principle from a further domain, chosen by the architect or by BOT. **Go wild** forces a distant analogy. Concept cards are labelled "Borrow" when analogy-led. |
| **Creative Blending** (Combine & Reimagine) | The Blender combines several ingredients (human + AI + wildcard). **Fuse it** integrates two or more concepts and must state the **emergent value**. Concept cards are labelled "Blend" or "Borrow + Blend". |
| Both | The model is told to use them independently, sequentially or together, and never to force both (ARCHITECT H). Each developed concept records **mechanisms actually applied**, which the gallery reports. |

## Power-ups

| Power-up | Mechanism | Notes |
| --- | --- | --- |
| Fuse it | Creative Blending | Needs ≥2 sources (concepts, own direction or a developed concept). |
| Borrow it | Analogical Thinking | Optional domain typed by the architect. Otherwise BOT chooses and names it. |
| Go wild | Analogical Thinking + Creative Blending | Mandatory constraints still apply. |
| Break it | Creative Challenge | Targets the most conventional, predictable or underdeveloped feature. |
| My twist | Human contribution | The architect's own words, credited verbatim. |

All selected power-ups are applied in **one** request (**Remix my concept**). With none selected, the button reads **Develop this concept**. It still runs the scale-up, so the architect can move straight to BUILD.

## Human–AI contribution tracking

Recorded by the platform from what actually happened, not generated by the model:

- **Original human ideas:** only the architect's own words. That means My own idea cards, own direction, My twist, Borrow-it domain, own refinement, and edits to micro/meso/macro.
- **AI suggestions:** inspirations, concept directions, refinements BOT proposed.
- **Developed together:** each developed or refined concept.
- **Human decisions:** choosing BOT's ingredients or concepts, applying power-ups, accepting a refinement, keeping and confirming. *Selecting an AI option is a decision, never an "original idea".*

Ingredient origins are validated on the server. A card claiming to be a BOT suggestion must match what BOT actually offered, otherwise it is credited to the architect.

## AI calls (default build)

| # | Call | Model tier | Notes |
| --- | --- | --- | --- |
| 1 | SPARK: inspirations + site reading | cost-efficient (`OPENAI_TEXT_MODEL_LIGHT`) | Site images sent once, here only. |
| 2 | REMIX: three concept directions | cost-efficient | Cached by ingredient set. |
| 3 | REMIX: remix + micro/meso/macro | main (`OPENAI_TEXT_MODEL`) | Cached by inputs. |
| 4 | BUILD: review + novelty (web search) + package | main | Package reused at confirmation. |
| — | Confirm ("Hard hats on") | none | Builds the gallery package from call 4. |
| image | Concept sheet | image model | The only automatic image. |

Optional, only when asked: **Refine** (1 call; novelty research is reused), another remix (1 call), and day/night/rain images (1 each; night and rain are edits of day).

**No AI call** is made for any of these: selecting or dragging cards, Shuffle, Surprise me, undo, power-up selection, BOT's personality lines, editing micro/meso/macro, browsing or rewinding to earlier versions, viewing outputs, saving, or reopening.

## Demo Mode vs Live AI Mode

- **Demo Mode (default):** a pre-generated Italian luxury condominium case (`lib/server/ai/demo-provider.ts`) with pre-made illustrations. It reacts to the architect's real choices and never makes a network call. Even when a key is configured, it never reaches OpenAI. This is tested.
- **Live AI Mode:** requires the server key **and** the owner unlocking it with `BOT_OWNER_CODE` (or `BOT_DEFAULT_MODE=live`).
- **A build keeps its mode.** Live failures are shown as errors and are never replaced with demo content.
