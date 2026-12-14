import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSession } from "@/lib/server/auth";
import { handle, HttpError, readJson } from "@/lib/server/http";
import { loadOwned, mutateWithRetry, toClient } from "@/lib/server/projects/service";
import { confirmedPackage, StudioError } from "@/lib/v2/logic";

const bodySchema = z.object({
  projectId: z.string().uuid(),
  revision: z.number().int(),
  developmentId: z.string().max(40),
});

/**
 * Final Confirmation ("Hard hats on — let's build"). The architect's click on
 * the reviewed, current concept version IS the explicit approval (ARCHITECT
 * stage 6). Builds the package from the stored BUILD review — NO AI call.
 * Image generation follows separately (concept sheet only).
 */
export const POST = handle(async (req: Request) => {
  const session = await requireSession();
  const body = bodySchema.parse(await readJson(req, 2_000));
  const rec = await loadOwned(session, body.projectId);
  if (!rec.data.v2) throw new HttpError(409, "This build was made with the previous studio.", "legacy");

  // The approval is about ONE design version, not about the exact project revision: a background save
  // (e.g. a sketch finishing) may bump the revision at the same moment. So it is applied to the latest
  // project, on the condition that the approved version is still the current one.
  const saved = await mutateWithRetry(session, rec.id, (d) => {
    const v2 = d.v2!;
    // Idempotent: confirming the same version twice changes nothing.
    if (d.concept?.v2 && d.concept.v2.evaluation.developmentId === body.developmentId) return null;
    if (v2.activeDevelopmentId !== body.developmentId) {
      throw new HttpError(409, "This isn't the current concept version any more. Review it in BUILD before confirming.", "stale");
    }
    let built;
    try {
      built = confirmedPackage(v2, body.developmentId);
    } catch (e) {
      if (e instanceof StudioError) throw new HttpError(409, e.message);
      throw e;
    }
    const data = d;
    const nowIso = new Date().toISOString();
    if (data.concept) data.archive.push({ ...data.concept, archivedAt: nowIso, images: data.images });
    data.conceptVersion += 1;
    data.concept = {
      conceptVersion: data.conceptVersion,
      confirmedAt: nowIso,
      pkg: built.pkg,
      evaluation: null,
      humanIdeas: built.extras.contributions.humanIdeas.map((h) => h.text),
      decisions: [],
      mock: v2.mode === "demo",
      v2: built.extras,
    };
    data.images = {};
    data.pendingImages = {};
    data.v2 = { ...v2, journey: [...v2.journey, { at: nowIso, kind: "confirm", label: `Confirmed “${built.pkg.conceptName}” — hard hats on`, actor: "human" }] };
    return data;
  });
  return NextResponse.json({ project: toClient(saved, session) });
});
