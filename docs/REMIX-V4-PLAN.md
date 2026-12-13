# REMIX v4 — Bespoke concept sketches: design, costs and demo assets

Status: **implemented; tier chosen: Recommended; demo assets: captured from Live runs.** No paid call has been made yet — the first Live run is yours to start.
Checkpoint of the previous approach: tag `v3.3-moodboard-remix` (creative direction boards).

## 1. What changes and why

| | v3.3 (current) | v4 (proposed) |
|---|---|---|
| REMIX concept visuals | Boards composed from an in-house asset library | **Bespoke AI concept sketches** per concept (Live) / cached sketches (Demo) |
| Role of the asset library | Defined the board | **Supports only**: ingredients, Blender, tools, materials, BOT, decoration |
| Architectural freedom | AI picked from 9 forms + library keys | AI free to propose any architecture; forms kept only as an internal fallback |
| Transformations | Text + board highlights | Text + **new sketch edited from the previous one** (continuity) |
| Demo | Archetype engine + boards | **2–3 curated, fully cached journeys**; other combinations clearly unsupported |

Learning recorded for the prototype log: predefined forms/boards kept costs at zero but looked generic, did not explain the mechanism, and risked fixation by steering the AI towards library forms.

## 2. Live orchestration (per step)

1. **Concepts (1 text call).** For each of 3 concepts the model returns, besides name/principle/proposition:
   `visual: { format (axonometric | cutaway | section | exploded | perspective | diagram), centralIdea, mustShow[], relationships[], highlight, avoid[], prompt }`.
   Format is chosen per concept (e.g. distributed adaptability → diagrammatic axonometric of modules around a core).
2. **Exploration sheet (1 image call).** One 1536×1024 landscape sheet, three equal panels, consistent competition-sketch style, no text; the server crops it into three panel images (fixed geometry) and stores each against its concept ID. If the sheet fails or a panel is unusable, the user can retry that sheet, or generate that one concept on its own (1024×1024) — never an automatic loop.
3. **Transformation (1 text + 1 image call).** Model returns `retained[] / transformed[] / introduced[] / visibleDifferences[]` plus a prompt; the image is an **edit** of the previous sketch (reference), so continuity is kept but the form can change.
4. **BUILD**: reuses the sketch. A refinement only regenerates a sketch if the model flags `materialChange: true` *and* the architect presses "Update sketch".
5. **Gallery**: concept sheet after "Bring it to life", using the approved sketch as reference; day/night/rain on request, as now.

Every image is stored with `{ conceptId | developmentId, promptHash, model, size, quality }`; restore never regenerates. Failures keep the concept and show "Sketch unavailable — retry", never an unrelated image.

## 3. Cost estimates (OpenAI list prices, checked 13 Dec 2026)

Sources: OpenAI image-generation guide and model pages. Image prices are per output image; reference/input image tokens add roughly $0.01 per edit (not officially documented — community estimate).

| Item | Economy | **Recommended** | Premium |
|---|---|---|---|
| Text model | gpt-5.4-mini ($0.75 / $4.50 per M) | gpt-5.5 for concepts + transformations, mini elsewhere | gpt-5.5 ($5 / $30 per M) everywhere |
| Text call (≈5k in, 2–4k out incl. reasoning) | ≈ $0.01–0.02 | $0.01–0.15 | ≈ $0.10–0.15 |
| Exploration sheet 1536×1024 | low $0.005 | **medium $0.041** | high $0.165 |
| Transformation sketch 1024×1024 (edit) | low ≈ $0.016 | **medium ≈ $0.063** | high ≈ $0.22 |
| Final concept sheet 1536×1024 | medium $0.041 | **high $0.165** | high $0.165 |
| Each extra day/night/rain | low $0.005 | **medium $0.041** | high $0.165 |

**Per normal project** (spark, concepts + sheet, 1 transformation, evaluation, final sheet):
- Economy ≈ **$0.10–0.15** · **Recommended ≈ $0.55–0.75** · Premium ≈ $1.00–1.20
- Each additional transformation: ≈ $0.02 / **$0.15–0.22** / $0.35
- Three optional perspectives: ≈ $0.02 / **$0.12** / $0.50

One three-panel sheet is not "a third of three images": it is one 1536×1024 output (≈ $0.041 medium), versus three 1024×1024 outputs (≈ $0.16 medium). The trade-off is resolution per panel (≈ 512×1024 each) and less control over each concept; that is why per-concept regeneration is offered as a fallback.

Indicative timing: text 10–40 s per call; images 20–60 s (medium) to 60–120 s (high).

## 4. Demo journeys (cached, zero cost)

| Journey | Mechanism | Path |
|---|---|---|
| A · Octopus | Analogical Thinking | Octopus → 3 concepts → *Adaptive Residential Clusters* → **Break it** |
| B · Opera + Vineyard | Creative Blending | Opera House + Vineyard → 3 concepts → *The Living Theatre* → **Fuse it** |
| C · Watch + Beehive | Unconventional | Mechanical Watch + Beehive → 3 concepts → *Clockwork Hive* → **Go wild** |

Any other selection in Demo shows: "Not in the demo — try journey A, B or C, or use Live AI for bespoke results."

### Images needed per journey (6 each, 18 total)

1. Exploration sheet with 3 panels (1536×1024), one per concept direction.
2. Transformation sketch (1024×1024) of the chosen concept after the power-up.
3. Final concept sheet (1536×1024).
4–6. Day, night and rain perspectives (1536×1024).

The V1 images in your production storage show a different concept (V1 Italian condo), so they can't honestly illustrate these journeys; at most one could be reused if Journey B ends on that same design.

**Proposed way to create them without exposing the key:** an owner-only **"Save as demo journey"** action on Vercel. You run each journey once in Live mode (≈ $0.75–1.00 per journey with perspectives at the recommended tier, ≈ $2.50–3.00 for all three), then the app copies that build's text and images into the demo library. The demo is then coherent by construction and costs nothing to replay.
