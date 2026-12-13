import { requireSession } from "@/lib/server/auth";
import { handle, HttpError } from "@/lib/server/http";
import { stores } from "@/lib/server/projects/store";
import { loadOwned, referencedKeys } from "@/lib/server/projects/service";
import { DEMO_OWNER, isJourneyId } from "@/lib/server/demo-journeys";

/** Streams a private asset only to the owner of a project that references it. */
export const GET = handle(async (req: Request, ctx: RouteContext<"/api/assets/[id]/[file]">) => {
  const session = await requireSession();
  const { id, file } = await ctx.params;
  if (!/^[a-z0-9_.-]{1,80}$/i.test(file)) throw new HttpError(404, "Not found.");
  // Published demo journeys are shown to every signed-in visitor; everything else is owner-only.
  const rec = isJourneyId(id) ? ((await stores().projects.get(id, DEMO_OWNER)) ?? (await loadOwned(session, id))) : await loadOwned(session, id);
  const key = `projects/${id}/${file}`;
  if (!referencedKeys(rec.data).has(key)) throw new HttpError(404, "Not found.");
  const asset = await stores().assets.get(key);
  if (!asset) throw new HttpError(404, "Not found.");
  const download = new URL(req.url).searchParams.get("download") === "1";
  const body = asset.body instanceof Uint8Array ? new Blob([asset.body as BlobPart]) : asset.body;
  return new Response(body, {
    headers: {
      "Content-Type": asset.contentType,
      "Cache-Control": "private, max-age=86400, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${file}"`,
    },
  });
});
