# BOT the Builder — Prototype Iteration Log

Evidence of iterative prototyping for the MGMT6110 group project. Each version is a recoverable Git checkpoint. Screenshots are in `docs/evidence/` (taken from local Demo/mock runs, so they are not live AI outputs).

| Version | Git checkpoint | Theme |
| --- | --- | --- |
| V1 | tag `v1-prototype` (branch `main`) | Technical proof of concept |
| V2 | tag `v2-prototype` (branch `v2-borrow-blend-build`) | Interactive creative rounds |
| V3 | branch `v3-visual-playground` | Visual creative playground |

To view an earlier prototype, check out its tag, or open the Vercel preview deployment of its branch.

---

## V1 — Technical proof of concept

**What it demonstrated**
- The six-stage ARCHITECT human–AI co-creation method running live on OpenAI, with the master prompt sent verbatim.
- Analogical Thinking and Creative Blending, creative challenge and refinement, and whole-building micro/meso/macro development.
- Novelty and fit-with-practice evaluation, with precedents verified only against real web-search sources.
- Human–AI contribution tracking.
- A concept sheet plus day, night and rain perspectives (night and rain edited from the day render).
- Saving and reopening named projects.

**Problems identified (team testing)**
- Too wordy and slow: six question-and-answer stages read like a questionnaire.
- About $1 of API cost per complete run, from a growing chat history sent on every turn and four images generated automatically.

## V2 — Interactive creative experience

**What it introduced**
- The six stages consolidated into three rounds: SPARK → REMIX → BUILD.
- The Blender, inspiration cards, Surprise Me, Shuffle, creative power-ups (Fuse, Borrow, Go Wild, Break, My Twist), Design DNA, version history, and prewritten BOT personality lines.
- **Cost:** structured state replaced the chat history, and the default fell to about four text calls with only the concept sheet generated automatically. Steps were cached, and a cheaper model was used for the lighter rounds.
- Demo Mode by default, with an owner-gated Live AI Mode.

**Problems identified (team testing of V2)**
- **Visual:** almost everything was a rectangular box; there was still too much reading; and the inspiration cards lacked character.
- **The Blender:** promising but not prominent enough.
- **Power-ups:** plain text buttons.
- **Concepts:** described rather than shown, and it was hard to see what a remix had changed.
- **Micro/meso/macro:** read like coursework.
- **BUILD:** cluttered, like an assessment report. The final confirmation panel was oversized and redundant.
- **Gallery:** an underwhelming payoff.
- **Demo Mode was inconsistent with the architect's choices.** For example, Octopus produced vineyard concepts; Clockwork Palazzo was described in theatre terms; the review discussed garden terraces; and the concept sheet showed a garden theatre.

## V3 — Visual creative playground

**Changes, and the limitation each responds to**

| Observed limitation | V3 change |
| --- | --- |
| Concepts described, not shown | A schematic **diagram system** (`lib/diagrams.ts`) with nine massing forms, fusion accents and power-up modifications. Every concept version carries a structured `diagram` spec. |
| Hard to see what a remix changed | A **transformation reveal**: before → creative action → after diagram, plus a one-line "what changed". An evolution timeline replaces version numbers. |
| Demo inconsistency | **Single source of truth:** a concept's diagram spec drives its words, scale-up, review, refinements, package and demo images. Demo Mode was rebuilt as an archetype engine keyed to the actual ingredients (`lib/server/ai/demo-archetypes.ts`). Unit tests reproduce the reported bugs (`tests/demo-consistency.test.ts`). |
| Free text faked in Demo | Demo Mode now *records* own ideas, twists and typed domains and says that Live AI interprets them. It never pretends. |
| Too many boxes, too much text | Open compositions, a tokens-not-cards ingredient pantry, chips, disclosures, and word budgets enforced in schemas and on the server. |
| The Blender not the hero | A large animated bowl where ingredients orbit and mix. Surprise Me is a wildcard tile with a flip; My Own Idea is a tile that opens a short field. |
| Power-ups were text buttons | A compact icon toolbar with custom icons. Planned moves show as visual stickers on a drafting-mat workbench (split line, wildcard, borrowed token, handwritten twist), clearly labelled as plans, not results. |
| Micro/meso/macro felt academic | **The Home / The Spaces / The Building** vignettes with one sentence each, editable without AI. |
| BUILD cluttered; redundant confirmation | A calm drawing board with **One last challenge**, refinement chips, and **Hard hats on — let's build** as the explicit approval. The assessment is collapsed by default. |
| Gallery payoff weak | An exhibition wall with a thumbnail rail, a subtle BOT celebration, and **The story behind your building** as a visual narrative. Academic sections are expandable. |
| Dashboard chart-like illustration | A "creative evolution" hero: simple form → inspiration → BOT transformation → distinctive architecture (cycling diagrams). |
| Setup felt like a form | A notebook layout in three sections (Site, People, Vision), with BOT prompts, priority chips, completion ticks and labels distinguishing mandatory, flexible and unverified input. |
| Live AI DNA listed unused ingredients | Design DNA shows only the ingredients the chosen concept actually drew on. |

**Methodology preserved**
- The ARCHITECT prompt (`prompts/bot-the-builder.md`) is unchanged and is still the instructions of every AI request.
- The V2 runtime contract gained three rules: return a schematic diagram spec, keep one consistent design, and respect word budgets.
- The six stages still map to the rounds:
  - **SPARK:** Stage 1.
  - **REMIX:** Stages 2–4, with scale-up automatic on every remix.
  - **BUILD:** Stages 5–6, where "Hard hats on" is the explicit confirmation.
- Analogical Thinking and Creative Blending stay operational through the ingredients, the concept logics and the power-ups (see `docs/WORKFLOW.md`).

**Cost:** unchanged from V2. The new visuals are local SVG and CSS. Default builds still make 4 text calls and 1 image; the live schema only gained small structured fields.

**Still requires usability testing.** No user testing of V3 has been conducted, and no results are claimed. Suggested checks:
- Time to first concept.
- Whether architects can tell what a remix changed within about five seconds.
- Whether the schematic diagrams read as intended and don't mislead.
- Perceived playfulness versus professionalism.
- Live AI quality of the diagram choices and concise copy.


## V3.1–V3.3 — Programmatic visuals (checkpoints `v3.2-sketch-remix`, `v3.3-moodboard-remix`)

**Earlier approach.** To keep REMIX free of image costs we drew concepts ourselves: first hand-drawn SVG sketches generated from nine massing "forms" (V3.1/3.2), then composed creative-direction moodboards from an in-house asset library — materials, spatial-principle plates, experience and environment vignettes (V3.3).

**Observed limitations (from the owner's review, not formal testing).**
- The drawings looked rudimentary and geometric, and different concepts often looked alike.
- They did not explain *how* an inspiration changed the architecture.
- A predefined set of forms risked steering the AI and the architect towards library shapes (premature fixation) — a poor fit for a creativity platform.

## V4 — Bespoke concept sketches (this version)

**Revised approach.**
- **Live AI:** every concept carries a *visual brief* chosen by the model (drawing type, what must be obvious, what must be visible, relationships, the one highlighted feature, what would misrepresent it). The platform turns it into an architecture-specific prompt. The three directions are drawn as ONE three-panel exploration sheet and cropped per concept; each remix is an *edit* of the previous sketch(es), told what to keep, transform, introduce and what must visibly differ.
- **Demo:** two or three complete Live journeys are captured by the owner and replayed word for word, sketch for sketch, at zero cost; anything else is refused honestly.
- **Asset library:** kept only for supporting visuals (ingredients, Blender, tools, materials, BOT, scale-up vignettes, fallback boards). It no longer defines or limits concepts; the model is told so explicitly.
- Concept cards show INSPIRATION → PRINCIPLE → APPLICATION (ingredient icons → principle chip → proposition); the reveal adds "Look for" chips naming the visible differences.

**Intended improvement:** make architectural creativity visible and understandable without constraining the AI's or the architect's ideas.

**Not yet tested:** real image quality, whether three-panel sheets split cleanly, five-second comprehension of boards and before/after, and real costs. No usability results are claimed.

### V4.1 — Project Setup for early-stage briefs

**Observed problem.** The brief asked for decisions architects often haven't made at concept stage (storeys, separate site and surroundings, a Singapore postal code, sustainability as its own field) and duplicated the design priorities. The two sliders said *how much* but not *what*, and "Function" could be misread as "how much the requirements matter".

**Change.**
- Only three inputs are required: building type, who it's for, key spaces. Everything else is optional; sliders default to 3/5.
- Location accepts any address or place. Site and surroundings merged into **Site context**. One **Site references** area takes up to eight images, each optionally typed (site plan, map, aerial, photo). Site area, GFA, storeys, height limit and other parameters sit in a collapsed **Additional site parameters** panel.
- Priorities are chips plus **+ Custom** (the duplicate free-text field is gone). Sustainability lives in the chips, preferences and requirements. "Building constraints" became **Non-negotiable requirements (optional)**.
- **Function** now means *how strongly to prioritise efficient space utilisation* (Form-led → Space-optimised) and **Aesthetic Ambition** *how far to push architectural expression* (Understated → Experimental). Each level has a pre-written explanation shown in the form.
- The AI receives the brief in four layers — confirmed requirements, creative preferences (with the slider meanings), unknown parameters, and an assumptions rule — plus contract rules 14–15 on treating the sliders as independent and never inventing areas, ratios, costs or compliance. SPARK, concepts and the BUILD review each reference the two preferences. Every uploaded reference reaches SPARK's site reading and the final image.

**Compatibility.** Older saved briefs still parse and display; their legacy fields (surroundings, green features) are still passed to the AI.

**Still to test.** How strongly the slider wording changes real Live outputs (needs paid runs); whether architects find the three-field minimum sufficient.

### V4.2 — Design DNA as a record of translation

**Observed problem.** Design DNA mixed inspirations ("Octopus") with traits derived from them ("Independent arms"), used literal biological wording, took up a row of tags at the top of every screen, and kept growing as moves were applied.

**Change.**
- DNA now has three groups: **Inspirations** (sources from SPARK, plus domains the architect borrowed; marked as your idea, BOT suggestion or wildcard), **Design principles & features** (the architectural outcomes of the *current* version, developed together), and **Your design decisions** (twists, own concepts, own refinements, scale edits).
- Features belong to each version and are replaced, not accumulated: the AI returns the full current list, translated into professional terms (rule 16), and restoring an earlier version restores its features. Demo terms were rewritten the same way (e.g. "Independent arms" → "Independent residential wings", "Neighbour clusters" → "Neighbourhood clusters").
- Compact by default — two inspirations and two features in one line, with **View all** — and hidden during generation. The gallery shows the full record.
- No extra AI calls: DNA is derived locally from the stored design state.
