import { NextResponse } from "next/server";
import { tagTrace, takeUsage, timed } from "@/lib/server/trace";
import { siteRefs } from "@/lib/site-refs";
import { z } from "zod";
import { requireSession } from "@/lib/server/auth";
import { handle, HttpError, readJson } from "@/lib/server/http";
import { resolveProvider } from "@/lib/server/ai";
import { aiModeFor } from "@/lib/server/env";
import { composeImagePrompt, SHOWCASE } from "@/lib/image-prompts";
import { IMAGE_KINDS } from "@/lib/schemas";
import type { ReferenceImage } from "@/lib/server/ai/studio";
import { stores } from "@/lib/server/projects/store";
import { appendUsage, copyAsset, isLocked, keepingSaved, loadOwned, mutateWithRetry, putAsset, toClient } from "@/lib/server/projects/service";
import { imageReceipt, loadRecovered, newGenerationId, persistResult, savedForLater } from "@/lib/server/projects/recovery";

export const maxDuration = 300;

const bodySchema = z.object({
  projectId: z.string().uuid(),
  kind: z.enum(IMAGE_KINDS),
  conceptVersion: z.number().int(),
  /** Approved showcase regeneration of an existing Day/Night/Rain view (Live builds, Live AI unlocked). */
  regenerate: z.literal(true).optional(),
  size: z.enum(["1536x1024", "2160x1440"]).optional(),
  quality: z.enum(["medium", "high"]).optional(),
  /** The file this regeneration replaces: if it is already gone, nothing is generated (no double charge). */
  replaces: z.string().max(120).optional(),
  /** Owner correction for a regeneration, e.g. what the previous image got wrong. */
  fix: z.string().trim().max(600).optional(),
});
const REGEN_KINDS = ["concept_sheet", "day", "night", "rain"] as const;
const fileOf = (key: string) => key.split("/").pop() ?? "";

/**
 * Generates (or edits) ONE image for the confirmed concept, only on request.
 * Existing images are never regenerated. Demo builds use pre-made illustrations.
 */
export const POST = handle(async (req: Request) => {
  const session = await requireSession();
  const body = bodySchema.parse(await readJson(req, 4_000));
  // Attach anything an earlier request generated but couldn't save (never generate it twice).
  const rec = await loadRecovered(session, body.projectId);
  const concept = rec.data.concept;
  if (!concept) throw new HttpError(409, "Confirm the concept before generating images.", "not_confirmed");
  if (concept.conceptVersion !== body.conceptVersion) {
    throw new HttpError(409, "These images belong to an older version of the concept.", "stale");
  }
  const regen = !!body.regenerate;
  if (regen) {
    if (!(REGEN_KINDS as readonly string[]).includes(body.kind)) throw new HttpError(400, "Only the concept sheet, Day, Night and Rain can be regenerated.");
    if (rec.data.v2?.mode !== "live" || aiModeFor(session) !== "live") throw new HttpError(403, "Regeneration is for Live AI builds with Live AI unlocked.", "live_locked");
    if (!rec.data.images[body.kind]) throw new HttpError(409, "There is no existing view to regenerate — generate it normally.");
    if (!body.replaces) throw new HttpError(400, "Say which image this regeneration replaces.");
    if (fileOf(rec.data.images[body.kind]!.key) !== body.replaces) return NextResponse.json({ project: toClient(rec, session), cached: true });
  } else if (rec.data.images[body.kind]) return NextResponse.json({ project: toClient(rec, session), cached: true });
  const mode = rec.data.v2?.mode ?? aiModeFor(session); // legacy builds follow the session mode
  tagTrace({ projectId: rec.id, mode });
  if (mode === "live" && aiModeFor(session) !== "live") {
    throw new HttpError(403, "This build uses Live AI — enter the Live AI access code (Demo Mode badge, top right) to generate images for it. Your project is safe.", "live_locked");
  }

  const day = rec.data.images.day;
  if ((body.kind === "night" || body.kind === "rain") && !day) {
    throw new HttpError(409, "Generate the day render first; it is the reference for night and rain.", "needs_day");
  }

  // Claim the slot (duplicate protection) before spending on generation.
  let claimed = false;
  const lockedAt = new Date().toISOString();
  await mutateWithRetry(session, rec.id, keepingSaved((d) => {
    // Decided afresh on every attempt: a retry after a lost race must see the winner's lock.
    claimed = false;
    if ((d.images[body.kind] && !regen) || isLocked(d.pendingImages[body.kind])) return null;
    if (regen && fileOf(d.images[body.kind]?.key ?? "") !== body.replaces) return null;
    claimed = true;
    return { ...d, pendingImages: { ...d.pendingImages, [body.kind]: lockedAt } };
  }));
  if (!claimed) {
    const fresh = await loadOwned(session, rec.id);
    if (fresh.data.images[body.kind] && (!regen || fileOf(fresh.data.images[body.kind]!.key) !== body.replaces)) return NextResponse.json({ project: toClient(fresh, session), cached: true });
    throw new HttpError(409, "This image is already being generated.", "busy");
  }

  const release = () =>
    mutateWithRetry(session, rec.id, keepingSaved((d) => {
      const p = { ...d.pendingImages };
      delete p[body.kind];
      return { ...d, pendingImages: p };
    })).catch(() => {});

  let generated = false;
  try {
    const references: ReferenceImage[] = [];
    if (body.kind === "night" || body.kind === "rain") {
      const bytes = await stores().assets.getBytes(day!.key);
      if (!bytes) throw new HttpError(500, "The day render could not be read.");
      references.push({ label: "day render", bytes, contentType: day!.contentType });
    } else {
      // The approved REMIX sketch keeps the final visuals true to the design the architect chose.
      const devId = rec.data.v2?.activeDevelopmentId;
      const sk = devId ? rec.data.v2?.sketches?.[devId]?.asset : undefined;
      if (sk && mode === "live") {
        const bytes = await stores().assets.getBytes(sk.key);
        if (bytes) references.push({ label: "approved concept sketch", bytes, contentType: sk.contentType });
      }
      const sheet = rec.data.images.concept_sheet;
      if (body.kind === "day" && sheet && mode === "live") {
        const bytes = await stores().assets.getBytes(sheet.key);
        if (bytes) references.push({ label: "approved concept sheet", bytes, contentType: sheet.contentType });
      }
      for (const a of siteRefs(rec.data.uploads).slice(0, 3)) {
        const bytes = await stores().assets.getBytes(a.key);
        if (bytes) references.push({ label: a.label.toLowerCase(), bytes, contentType: a.contentType });
      }
    }
    const scale = concept.v2?.scale;
    const pkg = scale
      ? { ...concept.pkg, designSpecification: `${concept.pkg.designSpecification} Scale-up — micro: ${scale.micro} Meso: ${scale.meso} Macro: ${scale.macro}` }
      : concept.pkg;
    const features = (concept.v2?.dna ?? []).filter((d) => d.kind === "feature" || (!d.kind && d.origin === "joint")).map((d) => d.label);
    const base = composeImagePrompt(body.kind, pkg, rec.data.siteAnalysis, references.map((r) => r.label), { visual: concept.v2?.visual, features });
    const prompt = regen
      ? [base, SHOWCASE[body.kind as keyof typeof SHOWCASE], body.fix ? `CORRECTION (from the architect's review of the previous image): ${body.fix}` : ""].filter(Boolean).join("\n\n")
      : base;
    const size = (regen && body.size) || "1536x1024";
    const [w, h] = size.split("x").map(Number);
    const provider = await resolveProvider(mode, rec.data.v2?.demoJourney);
    const out = await provider.image({
      kind: body.kind,
      prompt,
      references,
      conceptName: concept.pkg.conceptName,
      spec: concept.v2?.diagram,
      proposition: concept.v2?.proposition,
      scale: concept.v2?.scale,
      ...(regen ? { size, quality: body.quality ?? "high" } : {}),
    });
    const from = out.copyFrom;
    const asset = from
      ? await timed("storage.copy", { kind: body.kind, bytes: from.bytes }, () => copyAsset(rec.id, body.kind, from.key, out.contentType, from.bytes))
      : await timed("storage.put", { kind: body.kind, bytes: out.bytes.length }, () => putAsset(rec.id, body.kind, out.bytes, out.contentType));

    const usage = takeUsage();
    const generationId = newGenerationId();
    const record = { ...asset, kind: body.kind, conceptVersion: body.conceptVersion, mock: provider.mode === "demo", width: from?.width ?? w, height: from?.height ?? h, generationId };
    // From here the image exists and is paid for: a receipt lets a failed save be recovered, never regenerated.
    if (!regen) await imageReceipt({ generationId, projectId: rec.id, slot: body.kind, lockedAt, record, usage }).catch(() => {});
    generated = !regen;
    const next = await persistResult(session, rec.id, keepingSaved((d) => {
      const p = { ...d.pendingImages };
      delete p[body.kind];
      const aiUsage = [...(d.aiUsage ?? []), ...usage];
      // Discard if the concept changed while generating.
      if (!d.concept || d.concept.conceptVersion !== body.conceptVersion) return { ...d, pendingImages: p, aiUsage };
      const prev = d.images[body.kind];
      return {
        ...d,
        aiUsage,
        pendingImages: p,
        // A regeneration keeps the previous view at full quality as a backup.
        ...(regen && prev ? { imageHistory: [...(d.imageHistory ?? []), { kind: body.kind, asset: prev, replacedAt: new Date().toISOString(), reason: `Showcase regeneration (${size}, ${body.quality ?? "high"} quality)` }] } : {}),
        images: { ...d.images, [body.kind]: record },
      };
    }));
    return NextResponse.json({ project: toClient(next, session) });
  } catch (e) {
    // Generated and stored, but the project couldn't be updated: keep the lock as the pointer to the receipt.
    if (generated && !(e instanceof HttpError && e.status === 409)) throw savedForLater();
    await release();
    await appendUsage(session, rec.id, takeUsage());
    throw e;
  }
});
