# Demo journeys — capture, review, publish, manage

Demo journeys are complete Live AI builds that you (the owner) save once. Anyone can then replay them in Demo Mode, on any device, at **zero API cost**.

## What is stored, and where

A capture copies the whole project server-side, into Neon Postgres (under a fixed demo-library owner, slots A, B and C) and private Vercel Blob. Nothing is kept in browser storage. It includes:
- the brief and site files, and the site reading;
- the SPARK deck: 6 cards, 12 Shuffle alternates and 6 Surprise Me wildcards;
- all three concepts with their sketches;
- every remix and refinement version, with its sketch and the original human inputs (twist, borrowed domain, own concept);
- the design development (individual, shared, building form) and the review (scores, challenge, refinements, novelty and fit);
- the confirmed package, the concept sheet, and any day, night and rain perspectives that exist **at the moment of capture**.

## Before your first paid run (Vercel → Settings → Environment Variables)

- `OPENAI_API_KEY` and `BOT_OWNER_CODE` must be set for the environment you'll use. The V3 preview link is the **Preview** environment.
- Neon (`DATABASE_URL`) and Blob (`BLOB_READ_WRITE_TOKEN` or `BLOB_STORE_ID`) must also be ticked for that environment.
- Do **not** set `BOT_DEFAULT_MODE=live`. Visitors must default to Demo.
- After changing variables, redeploy.

## Capture a journey (owner)

1. Open the site, click the **Demo mode** badge (top right), enter your owner code, then **Switch to Live AI**. The badge turns green.
2. **Start creating**, then fill in Project Setup (or use the brief you want to show).
3. **SPARK:** pick inspirations from the cards, Shuffle or Surprise Me. These replay exactly. An **own idea** only replays if a visitor types it identically, so prefer cards for demos.
4. **REMIX:** wait for the three sketches. Select a concept and apply the tool you want to demonstrate (e.g. Break it), then **Remix my design**. Optionally Remix again or refine. Every captured move becomes replayable.
5. **Continue to Build**, then **Bring it to life**. The concept sheet generates.
6. In the Concept Gallery, generate **Day / Night / Rain** if you want them in the demo. Anything generated after capture is not included.
7. Still in the gallery: **Owner · Save this build as a Demo journey → A, B or C**. That copies text and images (no AI call).

Estimated cost per journey at the Recommended tier: about $0.55–0.75, plus about $0.12 for three perspectives.

## Review (before you share)

- In My Studio, **Demo journeys** (owner panel at the bottom), click **Review**. It opens a free Demo build of that journey.
- Better still, check it as a visitor: open the link in a private window or on another device, then **Try a demo** and pick the journey. Lock Live first via the green badge → **Return to Demo Mode**.
- Walk the path you captured. Other choices show an honest "isn't in the demo" message naming what *is* supported.

## Publish

Capturing **is** publishing: a captured journey appears immediately in **Try a demo** for everyone on any deployment that runs the V3 code. The demo library lives in the shared database. Your main production site shows it only once V3 is merged into `main`. Until then, share the V3 preview link.

## Manage

- **Replace:** capture another finished build into the same slot. Saving asks before replacing.
- **Unpublish:** My Studio → Demo journeys → **Unpublish**. This removes the demo copy and its images; your original Live project is untouched.
- **Update images:** generate the missing perspective in the original project, then capture it again into the same slot.

## What visitors can and can't do

- **Free:** Try a demo → choose a journey → replay it end to end, including the sketches and final images. Every request is served from the copy; none reaches OpenAI.
- **No paid generation:** Live AI needs the owner code, so visitors can't trigger paid calls. Builds they start with **Start creating** run in Demo Mode.
- **Shared account:** everyone signs in as the same demo account, so builds a visitor saves appear in My Studio. You can delete them.
