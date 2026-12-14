import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSession } from "@/lib/server/auth";
import { handle, HttpError, readJson } from "@/lib/server/http";
import { aiModeFor } from "@/lib/server/env";
import { captureJourney, correctJourney, listJourneys, removeJourney, restoreJourneyProject, SLOTS, syncJourneyImages, updateJourney } from "@/lib/server/demo-journeys";
import { loadOwned } from "@/lib/server/projects/service";

/** Published demo journeys for everyone; drafts too for browsers with Live AI unlocked (reviewers). */
export const GET = handle(async () => {
  const session = await requireSession();
  const reviewer = aiModeFor(session) === "live";
  return NextResponse.json({ journeys: await listJourneys(), ...(reviewer ? { all: await listJourneys(true) } : {}) });
});

/** Publish, unpublish or rename a captured journey (Live AI unlocked). No AI call. */
export const PATCH = handle(async (req: Request) => {
  const session = await requireSession();
  if (aiModeFor(session) !== "live") throw new HttpError(403, "Enter the Live AI access code to manage demo journeys.", "live_locked");
  const body = z.object({ slot: z.enum(SLOTS), publish: z.boolean().optional(), name: z.string().trim().min(1).max(80).optional(), subtitle: z.string().trim().max(200).optional(), correct: z.literal(true).optional(), syncImagesFrom: z.string().uuid().optional(), restoreProjectAs: z.string().uuid().optional(), restoreName: z.string().trim().max(80).optional() }).parse(await readJson(req, 1_000));
  // Put the journey's Live run back into Your Projects (the original was deleted). No AI call.
  if (body.restoreProjectAs) {
    const result = await restoreJourneyProject(session, body.slot, body.restoreProjectAs, body.restoreName);
    return NextResponse.json({ ok: true, result });
  }
  if (body.syncImagesFrom) {
    const result = await syncJourneyImages(session, body.slot, body.syncImagesFrom);
    return NextResponse.json({ ok: true, result, journeys: await listJourneys(), all: await listJourneys(true) });
  }
  // Reviewed data corrections (attribution, site text): never publishes, never calls the AI.
  if (body.correct) {
    const result = await correctJourney(session, body.slot);
    return NextResponse.json({ ok: true, result, journeys: await listJourneys(), all: await listJourneys(true) });
  }
  await updateJourney(body.slot, body);
  return NextResponse.json({ ok: true, journeys: await listJourneys(), all: await listJourneys(true) });
});

const bodySchema = z.object({ projectId: z.string().uuid(), slot: z.enum(SLOTS) });

/**
 * Owner-only: turn a finished Live build into a demo journey (copies its text and
 * images; no AI call). Requires the Live AI owner unlock.
 */
export const POST = handle(async (req: Request) => {
  const session = await requireSession();
  if (aiModeFor(session) !== "live") throw new HttpError(403, "Only the owner (Live AI unlocked) can capture demo journeys.", "live_locked");
  const body = bodySchema.parse(await readJson(req, 1_000));
  const rec = await loadOwned(session, body.projectId);
  const out = await captureJourney(session, rec, body.slot);
  return NextResponse.json({ ok: true, ...out, journeys: await listJourneys(), all: await listJourneys(true) });
});

/** Owner-only: unpublish a demo journey (removes its copied text and images). */
export const DELETE = handle(async (req: Request) => {
  const session = await requireSession();
  if (aiModeFor(session) !== "live") throw new HttpError(403, "Only the owner (Live AI unlocked) can remove demo journeys.", "live_locked");
  const slot = z.enum(SLOTS).parse(new URL(req.url).searchParams.get("slot"));
  await removeJourney(slot);
  return NextResponse.json({ ok: true, journeys: await listJourneys(), all: await listJourneys(true) });
});
