import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSession } from "@/lib/server/auth";
import { handle, HttpError, readJson } from "@/lib/server/http";
import { assertRevision, commit, duplicateProject, loadOwned, toClient } from "@/lib/server/projects/service";

export const GET = handle(async (_req: Request, ctx: RouteContext<"/api/projects/[id]">) => {
  const session = await requireSession();
  const rec = await loadOwned(session, (await ctx.params).id);
  return NextResponse.json({ project: toClient(rec) });
});

const name = z.string().trim().min(1, "Give the project a name").max(80);
const patchSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("save"), revision: z.number().int(), name }),
  z.object({ action: z.literal("rename"), revision: z.number().int(), name }),
  z.object({ action: z.literal("fork"), revision: z.number().int() }),
]);

export const PATCH = handle(async (req: Request, ctx: RouteContext<"/api/projects/[id]">) => {
  const session = await requireSession();
  const rec = await loadOwned(session, (await ctx.params).id);
  const body = patchSchema.parse(await readJson(req, 4_000));
  assertRevision(rec, body.revision);

  if (body.action === "save") {
    if (!rec.data.concept) throw new HttpError(400, "Confirm a concept before saving the build.");
    const next = await commit(rec, body.revision, {
      name: body.name,
      status: "saved",
      data: { ...rec.data, savedRevision: body.revision + 1 },
    });
    return NextResponse.json({ project: toClient(next) });
  }
  if (body.action === "rename") {
    const wasClean = rec.data.savedRevision === rec.revision;
    const next = await commit(rec, body.revision, {
      name: body.name,
      data: { ...rec.data, savedRevision: wasClean ? body.revision + 1 : rec.data.savedRevision },
    });
    return NextResponse.json({ project: toClient(next) });
  }
  // fork: continue refining in an independent draft copy; the saved build stays untouched.
  const copy = await duplicateProject(session, rec, `${rec.name ?? "Untitled build"} (refinement)`);
  const draft = await commit(copy, copy.revision, {
    status: "draft",
    data: { ...copy.data, savedRevision: null },
  });
  return NextResponse.json({ project: toClient(draft) }, { status: 201 });
});
