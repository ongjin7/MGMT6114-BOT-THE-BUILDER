# Reliability and workflow audit

Checkpoint before changes: tag `v4.3-pre-reliability-audit`. No paid API calls were made; Live paths were exercised against the local fake OpenAI (`scripts/fake-openai.mjs`), including its failure modes.

## A. Application health

Working correctly before the audit: session and sign-in, project creation and retrieval, the Setup form and validation, uploads, every SPARK / REMIX / BUILD action, cached-step reuse, save / reopen, delete, Demo / Live separation, the brief data flow (see `LIVE-AI-AUDIT.md`), and error responses for ordinary AI failures (the request lock was released and nothing half-written was saved).

Unreliable: anything that depended on a server request being **killed by the platform** rather than failing normally, and two duplicate-request paths.

## B. Root causes found

| # | Cause | Confirmed? | Effect |
|---|---|---|---|
| 1 | **Leftover "busy" marks.** Studio requests, sketches and images mark the project as busy while they run. If Vercel stops a request at its 300 s limit, the mark is never cleared — and the browser was shown it with no expiry check. | Confirmed (reproduced) | Gallery stuck on "Generating…" (polling forever); Studio blank with no Start button; concept cards stuck on "BOT is sketching…". |
| 2 | **AI calls could outlive the request.** The OpenAI client allowed 1 automatic retry with a 170 s timeout (worst case 340 s > the 300 s limit). | Confirmed (code) | The request is killed mid-way → cause 1; and a retry is a **second paid call**. |
| 3 | **Lock expiry shorter than the request limit** (4 min vs 5 min). | Confirmed (code) | A slow request's lock could be taken over → duplicate generation. |
| 4 | **Duplicate image / sketch generation under concurrency.** The "claimed" flag wasn't reset when the claim was retried after a lost race; sketches also didn't re-check for already-finished drawings. | Confirmed (reproduced: 2 paid generations from 2 simultaneous requests) | Double charges, wasted time. |
| 5 | **"No sketch" shown as "sketching".** A card with no sketch record and nothing running displayed "BOT is sketching…", and auto-draw only tries once. | Confirmed (code) | Endless sketching animation after a failed/timed-out sketch. |
| 6 | **Browser waited up to 310 s for every request**, including Demo and cached steps. | Confirmed (code) | Any stalled request looked like a 5-minute freeze, even in Demo. |
| 7 | **Gallery image preload had no time limit.** | Confirmed (code) | "Preparing your gallery" could hang on a slow image fetch. |
| 8 | **Platform errors (504 time-out pages) weren't readable**, and nothing tied a browser error to its server request. | Confirmed | Unhelpful messages; failures impossible to trace. |

The screenshot showing *Preparing your final concept / Drawing your architecture / Preparing your gallery* in Demo Mode came from an older deployment (those Demo labels were replaced in `539c8bf`). In that version Demo produced a placeholder image through the same request path, so it was exposed to causes 1, 6 and 7; Demo now makes no image request at all when no journey is captured.

## C. Demo Mode

Cached content is retrieved without any AI request (verified: 0 OpenAI requests across a full journey); missing assets return 404 quickly and never block the gallery; a whole Demo journey runs in about 0.2 s locally. Demo never calls Live functions (provider fixed per build).

## D. Live AI Mode

Request construction, brief data flow, response validation, storage and state persistence are connected correctly (60-check brief audit). Text and image calls are now logged separately with timings. Successful earlier steps are kept when a later step fails; images are never regenerated automatically.

## E. Fixes made

- **Locks:** expiry 6 min (> 300 s limit); expired locks (requests, images, sketches) are never sent to the browser as "in progress".
- **OpenAI client:** no automatic retries; 240 s timeout so the route can still release its lock and answer.
- **Claims:** decided afresh on every retry; sketches return the finished result instead of redrawing.
- **Browser:** request timeouts 45 s for Demo / quick steps, 295 s for Live AI; readable messages for time-outs, network errors and platform 504s; every request sends a reference ID and errors show it ("reference abc123…").
- **Recovery:** if the page stops waiting but the server is still finishing, Studio shows "BOT is still finishing your last request…" and checks back every 6 s until it settles; gallery reloads the project after an image error; preload capped at 15 s; "Sketch not drawn yet" + **Draw** instead of an endless sketching animation.
- **Long steps:** after 60 s on one step the loading screen says it is taking longer than usual (no fake progress).
- **Monitoring:** one JSON log line per request (`event: request`: reference, route, project, mode, status, duration, error code) and per operation (`event: op`: `ai.text`, `ai.image`, `storage.put` with kind, model, duration, ok / error). No keys, prompts or brief text are logged. Search Vercel runtime logs for a reference to see every step of that request.

## F. Vercel

- The preview serves the latest pushed commit; no console errors; cloud storage connected; `/api/status` ≈ 0.3 s.
- **Configuration:** the Preview environment has the OpenAI key but **no `BOT_OWNER_CODE`**, so Live AI cannot be unlocked on the preview. Add it under Vercel → Settings → Environment Variables (Preview), then redeploy.
- Vercel runtime/deployment logs were not inspected (no Vercel CLI access here); the new structured logs are designed to be read there.

## G. Tests

| Suite | Result |
|---|---|
| Reliability / failure simulation (`scripts/reliability-test.mjs`) | 28 / 28 |
| Live smoke (fake API) | 87 / 87 |
| Demo journeys | 23 / 23 |
| Brief audit (two briefs, mirror) | 60 / 60 |
| Demo smoke (zero AI calls) | 57 / 57 |
| Unit tests | 49 / 49 |

Failure cases covered: invalid AI reply, upstream AI error, delayed reply, lock left by a killed request (request, image, sketch), genuinely running request, duplicate submission, simultaneous image and sketch requests, image service failure, missing image file, refresh / reopen, expired session, alternate sample brief in Demo (isolation, speed, zero calls).

Not simulated: a real Vercel function kill, storage-service outage, and real network drops (covered by the timeout / recovery code paths, not by a live test).
