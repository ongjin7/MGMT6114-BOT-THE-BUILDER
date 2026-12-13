import { NextResponse } from "next/server";
import { requireSession } from "@/lib/server/auth";
import { handle, readJson } from "@/lib/server/http";
import { briefSchema } from "@/lib/schemas";
import { stores } from "@/lib/server/projects/store";
import { createProject, toClient, toSummary } from "@/lib/server/projects/service";

/** Lists the signed-in owner's saved project builds. */
export const GET = handle(async () => {
  const session = await requireSession();
  const recs = await stores().projects.listSaved(session.owner);
  return NextResponse.json({ projects: recs.map(toSummary) });
});

/** Creates a draft project from a validated brief. */
export const POST = handle(async (req: Request) => {
  const session = await requireSession();
  const body = (await readJson(req, 32_000)) as { brief?: unknown; demo?: unknown };
  const brief = briefSchema.parse(body.brief);
  // "Try a Demo" can only force Demo Mode (zero cost); it can never force Live.
  const rec = await createProject(session, brief, undefined, body.demo === true ? "demo" : undefined);
  return NextResponse.json({ project: toClient(rec, session) }, { status: 201 });
});
