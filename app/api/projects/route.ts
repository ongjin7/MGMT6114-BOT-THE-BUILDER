import { NextResponse } from "next/server";
import { aiModeFor } from "@/lib/server/env";
import { requireSession } from "@/lib/server/auth";
import { handle, readJson } from "@/lib/server/http";
import { briefSchema } from "@/lib/schemas";
import { stores } from "@/lib/server/projects/store";
import { commit, createProject, newAssetKey, toClient, toSummary } from "@/lib/server/projects/service";
import { journeyRecord, SLOTS, type Slot } from "@/lib/server/demo-journeys";
import { HttpError } from "@/lib/server/http";

/** Lists the signed-in owner's saved project builds. */
export const GET = handle(async () => {
  const session = await requireSession();
  const recs = await stores().projects.listSaved(session.owner);
  // Your Projects is a shared gallery of Live AI work: Demo builds never appear there.
  return NextResponse.json({ projects: recs.filter((r) => r.data.v2?.mode !== "demo").map(toSummary) });
});

/** Creates a draft project from a validated brief. */
export const POST = handle(async (req: Request) => {
  const session = await requireSession();
  const body = (await readJson(req, 32_000)) as { brief?: unknown; demo?: unknown; journey?: unknown; mode?: unknown };
  // A demo journey: a Demo build with that journey's own brief and site files (never Live, no AI cost).
  if (typeof body.journey === "string" && (SLOTS as readonly string[]).includes(body.journey)) {
    const slot = body.journey as Slot;
    const j = await journeyRecord(slot);
    // Drafts can be previewed only by reviewers (Live AI unlocked); everyone else sees published journeys.
    if (!j || (j.status !== "saved" && aiModeFor(session) !== "live")) throw new HttpError(404, "That demo journey isn't available.");
    let rec = await createProject(session, j.data.brief, undefined, "demo");
    const uploads = { ...rec.data.uploads };
    for (const [k, a] of Object.entries(j.data.uploads)) {
      if (!a) continue;
      const key = newAssetKey(rec.id, k, a.contentType);
      await stores().assets.copy(a.key, key);
      uploads[k as keyof typeof uploads] = { ...a, key };
    }
    rec = await commit(rec, rec.revision, { data: { ...rec.data, uploads, v2: { ...rec.data.v2!, demoJourney: slot, ...(j.data.v2?.operator ? { journeyOperator: j.data.v2.operator.by } : {}) } } });
    return NextResponse.json({ project: toClient(rec, session) }, { status: 201 });
  }
  const brief = briefSchema.parse(body.brief);
  // Demo needs nothing. Live needs this browser to have unlocked Live AI with the shared access code.
  if (body.mode === "live" && aiModeFor(session) !== "live") {
    throw new HttpError(403, "Enter the Live AI access code to start a Live build.", "live_locked");
  }
  const rec = await createProject(session, brief, undefined, body.demo === true || body.mode === "demo" ? "demo" : undefined);
  return NextResponse.json({ project: toClient(rec, session) }, { status: 201 });
});
