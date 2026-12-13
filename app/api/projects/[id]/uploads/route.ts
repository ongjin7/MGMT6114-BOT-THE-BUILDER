import { NextResponse } from "next/server";
import { requireSession } from "@/lib/server/auth";
import { handle, HttpError } from "@/lib/server/http";
import { REF_TYPES } from "@/lib/brief-guide";
import { ACCEPTED_IMAGE_TYPES, MAX_UPLOAD_BYTES, UPLOAD_KINDS, type UploadKind } from "@/lib/schemas";
import { loadOwned, mutateWithRetry, putAsset, toClient } from "@/lib/server/projects/service";

function sniff(b: Uint8Array): string | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45) return "image/webp";
  return null;
}

/** Uploads one site reference image (site plan or location map) before ideation starts. */
export const POST = handle(async (req: Request, ctx: RouteContext<"/api/projects/[id]/uploads">) => {
  const session = await requireSession();
  const id = (await ctx.params).id;
  if (Number(req.headers.get("content-length") || 0) > MAX_UPLOAD_BYTES + 50_000) {
    throw new HttpError(413, "Image is too large. Please use a smaller image.");
  }
  const rec = await loadOwned(session, id);
  if (rec.data.turns.length > 0) throw new HttpError(400, "Site references are fixed once ideation begins.");

  const form = await req.formData();
  const kind = String(form.get("kind")) as UploadKind;
  const file = form.get("file");
  if (!UPLOAD_KINDS.includes(kind)) throw new HttpError(400, "Unknown upload type.");
  if (!(file instanceof File)) throw new HttpError(400, "No image received.");
  if (file.size > MAX_UPLOAD_BYTES) throw new HttpError(413, "Image is too large after compression.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniff(bytes);
  if (!type || !(ACCEPTED_IMAGE_TYPES as readonly string[]).includes(type)) {
    throw new HttpError(415, "Use a JPEG, PNG or WebP image.");
  }
  const refTypeRaw = String(form.get("refType") ?? "");
  const refType = (REF_TYPES as readonly { key: string }[]).some((r) => r.key === refTypeRaw) ? refTypeRaw : undefined;
  const width = Number(form.get("width")) || undefined;
  const height = Number(form.get("height")) || undefined;
  const asset = await putAsset(id, kind, bytes, type);
  const next = await mutateWithRetry(session, id, (d) => ({
    ...d,
    uploads: { ...d.uploads, [kind]: { ...asset, width, height, ...(refType ? { refType } : {}) } },
    siteAnalysis: null,
  }));
  return NextResponse.json({ project: toClient(next, session) });
});
