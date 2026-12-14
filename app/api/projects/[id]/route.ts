import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSession } from "@/lib/server/auth";
import { handle, HttpError, readJson } from "@/lib/server/http";
import { assertRevision, commit, duplicateProject, emptyData, isLocked, loadOwned, toClient } from "@/lib/server/projects/service";
import { stores } from "@/lib/server/projects/store";
import { loadRecovered } from "@/lib/server/projects/recovery";
import { aiModeFor } from "@/lib/server/env";
import { emptyV2 } from "@/lib/v2/logic";

export const GET = handle(async (_req: Request, ctx: RouteContext<"/api/projects/[id]">) => {
  const session = await requireSession();
  // Reading a project also attaches any finished image whose save failed earlier (page polling recovers it).
  const rec = await loadRecovered(session, (await ctx.params).id);
  return NextResponse.json({ project: toClient(rec, session) });
});

const name = z.string().trim().min(1, "Give the project a name").max(80);
const patchSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("save"), revision: z.number().int(), name }),
  z.object({ action: z.literal("rename"), revision: z.number().int(), name }),
  z.object({ action: z.literal("fork"), revision: z.number().int() }),
  z.object({ action: z.literal("restart"), revision: z.number().int() }),
]);

export const PATCH = handle(async (req: Request, ctx: RouteContext<"/api/projects/[id]">) => {
  const session = await requireSession();
  const rec = await loadOwned(session, (await ctx.params).id);
  const body = patchSchema.parse(await readJson(req, 4_000));
  assertRevision(rec, body.revision);

  if (body.action === "save") {
    if (rec.data.v2?.mode === "demo") throw new HttpError(403, "Demo builds use pre-made content and aren't saved to Your Projects. Unlock Live AI to create and save your own build.", "demo_not_saved");
    if (!rec.data.concept) throw new HttpError(400, "Confirm a concept before saving the build.");
    const next = await commit(rec, body.revision, {
      name: body.name,
      status: "saved",
      data: { ...rec.data, savedRevision: body.revision + 1 },
    });
    return NextResponse.json({ project: toClient(next, session) });
  }
  if (body.action === "rename") {
    const wasClean = rec.data.savedRevision === rec.revision;
    const next = await commit(rec, body.revision, {
      name: body.name,
      data: { ...rec.data, savedRevision: wasClean ? body.revision + 1 : rec.data.savedRevision },
    });
    return NextResponse.json({ project: toClient(next, session) });
  }
  if (body.action === "restart") {
    // New V2 build from the same brief and site references (works for legacy six-stage builds too).
    const copy = await duplicateProject(session, rec, `${rec.name ?? "Untitled build"} (new build)`);
    const fresh = { ...emptyData(copy.data.brief), uploads: copy.data.uploads, v2: emptyV2(aiModeFor(session)) };
    const draft = await commit(copy, copy.revision, { status: "draft", name: null, data: fresh });
    return NextResponse.json({ project: toClient(draft, session) }, { status: 201 });
  }
  // fork: continue refining in an independent draft copy; the saved build stays untouched.
  const copy = await duplicateProject(session, rec, `${rec.name ?? "Untitled build"} (refinement)`);
  const draft = await commit(copy, copy.revision, {
    status: "draft",
    data: { ...copy.data, savedRevision: null },
  });
  return NextResponse.json({ project: toClient(draft, session) }, { status: 201 });
});

/**
 * Permanent delete: the project record and every image stored under it.
 * Owner-scoped; refused while an AI request is running on the build.
 */
export const DELETE = handle(async (_req: Request, ctx: RouteContext<"/api/projects/[id]">) => {
  const session = await requireSession();
  const rec = await loadOwned(session, (await ctx.params).id);
  // Your Projects is one shared library: only someone with the Live AI access code can delete from it.
  // (A Demo build is never listed there, so its own visitor may discard it.)
  if (rec.data.v2?.mode !== "demo" && aiModeFor(session) !== "live") throw new HttpError(403, "Deleting a project needs the Live AI access code.", "live_locked");
  if (isLocked(rec.data.pendingRequest)) throw new HttpError(409, "BOT is still working on this build — try again in a moment.");
  const { projects, assets } = stores();
  if (!(await projects.remove(rec.id, session.owner))) throw new HttpError(404, "Build not found.");
  const images = await assets.removeProject(rec.id);
  return NextResponse.json({ deleted: rec.id, images });
});
