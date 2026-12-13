import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSession } from "@/lib/server/auth";
import { handle, HttpError, readJson } from "@/lib/server/http";
import { aiModeFor, config } from "@/lib/server/env";
import { IMAGE_KINDS } from "@/lib/schemas";
import { openAIProvider } from "@/lib/server/ai/openai-provider";
import { stores } from "@/lib/server/projects/store";
import { appendUsage, loadOwned, mutateWithRetry, putAsset, toClient } from "@/lib/server/projects/service";
import { tagTrace, takeUsage, timed } from "@/lib/server/trace";

export const maxDuration = 300;

const LOCK_MS = 6 * 60_000;
const bodySchema = z.object({
  projectId: z.string().uuid(),
  kind: z.enum(IMAGE_KINDS),
  /** The single, specific correction to make — everything else must stay as it is. */
  instruction: z.string().trim().min(20).max(900),
  reason: z.string().trim().min(5).max(300),
});

/**
 * One explicitly requested revision of an existing Live image (a paid image edit).
 * The current image is the edit's only reference; the previous file is kept in
 * data.imageHistory at full quality, and the change is logged in data.corrections.
 */
export const POST = handle(async (req: Request) => {
  const session = await requireSession();
  const body = bodySchema.parse(await readJson(req, 4_000));
  const rec = await loadOwned(session, body.projectId);
  tagTrace({ projectId: rec.id, mode: "live" });
  if (rec.data.v2?.mode !== "live" || aiModeFor(session) !== "live") throw new HttpError(403, "Image revisions are for Live AI builds with Live AI unlocked.", "live_locked");
  const current = rec.data.images[body.kind];
  if (!current || current.mock) throw new HttpError(409, "There is no Live image of that kind to revise.");

  // Claim (duplicate protection: never two paid edits at once).
  let claimed = false;
  await mutateWithRetry(session, rec.id, (d) => {
    claimed = false;
    const p = d.pendingImages[body.kind];
    if (p && Date.now() - Date.parse(p) < LOCK_MS) return d;
    claimed = true;
    return { ...d, pendingImages: { ...d.pendingImages, [body.kind]: new Date().toISOString() } };
  });
  if (!claimed) throw new HttpError(409, "That image is already being worked on.", "busy");
  const release = () => mutateWithRetry(session, rec.id, (d) => { const p = { ...d.pendingImages }; delete p[body.kind]; return { ...d, pendingImages: p }; }).catch(() => {});

  try {
    const bytes = await stores().assets.getBytes(current.key);
    if (!bytes) throw new HttpError(500, "The current image could not be read.");
    const prompt = [
      `Edit the attached image. Make ONLY this change: ${body.instruction}`,
      "Keep everything else exactly as it is: the building, its massing, floors, wings, terraces, pools, materials, linework and rendering style, colours, composition, framing, every other panel or diagram and all surroundings not named above. Do not add any text, labels or logos.",
    ].join("\n\n");
    const out = await openAIProvider.sketch({ prompt, references: [{ label: "current image", bytes, contentType: current.contentType }], size: "1536x1024", quality: body.kind === "concept_sheet" ? (config.sheetQuality === "auto" ? "high" : config.sheetQuality) : "medium", purpose: "revise" });
    const asset = await timed("storage.put", { kind: `${body.kind}-revised`, bytes: out.bytes.length }, () => putAsset(rec.id, `${body.kind}-revised`, out.bytes, out.contentType));
    const usage = takeUsage();
    const now = new Date().toISOString();
    const next = await mutateWithRetry(session, rec.id, (d) => {
      const p = { ...d.pendingImages };
      delete p[body.kind];
      const prev = d.images[body.kind]!;
      return {
        ...d,
        pendingImages: p,
        aiUsage: [...(d.aiUsage ?? []), ...usage],
        imageHistory: [...(d.imageHistory ?? []), { kind: body.kind, asset: prev, replacedAt: now, reason: body.reason }],
        images: { ...d.images, [body.kind]: { ...prev, ...asset, kind: body.kind, mock: false } },
        corrections: [
          ...(d.corrections ?? []),
          { at: now, by: "Architect-approved image revision (one paid edit)", reason: body.reason, original: `Previous ${body.kind.replace("_", " ")} (kept: ${prev.key.split("/").pop()})`, corrected: `Revised ${body.kind.replace("_", " ")}: ${body.instruction}`, occurrences: 1 },
        ],
      };
    });
    return NextResponse.json({ project: toClient(next, session) });
  } catch (e) {
    await release();
    await appendUsage(session, rec.id, takeUsage());
    throw e;
  }
});
