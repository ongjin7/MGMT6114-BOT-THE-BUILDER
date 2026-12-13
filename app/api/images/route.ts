import { NextResponse } from "next/server";
import { tagTrace, takeUsage, timed } from "@/lib/server/trace";
import { siteRefs } from "@/lib/site-refs";
import { z } from "zod";
import { requireSession } from "@/lib/server/auth";
import { handle, HttpError, readJson } from "@/lib/server/http";
import { resolveProvider } from "@/lib/server/ai";
import { aiModeFor } from "@/lib/server/env";
import { composeImagePrompt } from "@/lib/image-prompts";
import { IMAGE_KINDS } from "@/lib/schemas";
import type { ReferenceImage } from "@/lib/server/ai/studio";
import { stores } from "@/lib/server/projects/store";
import { appendUsage, isLocked, loadOwned, mutateWithRetry, putAsset, toClient } from "@/lib/server/projects/service";

export const maxDuration = 300;

const bodySchema = z.object({
  projectId: z.string().uuid(),
  kind: z.enum(IMAGE_KINDS),
  conceptVersion: z.number().int(),
});

/**
 * Generates (or edits) ONE image for the confirmed concept, only on request.
 * Existing images are never regenerated. Demo builds use pre-made illustrations.
 */
export const POST = handle(async (req: Request) => {
  const session = await requireSession();
  const body = bodySchema.parse(await readJson(req, 2_000));
  const rec = await loadOwned(session, body.projectId);
  const concept = rec.data.concept;
  if (!concept) throw new HttpError(409, "Confirm the concept before generating images.", "not_confirmed");
  if (concept.conceptVersion !== body.conceptVersion) {
    throw new HttpError(409, "These images belong to an older version of the concept.", "stale");
  }
  if (rec.data.images[body.kind]) return NextResponse.json({ project: toClient(rec, session), cached: true });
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
  await mutateWithRetry(session, rec.id, (d) => {
    // Decided afresh on every attempt: a retry after a lost race must see the winner's lock.
    claimed = false;
    if (d.images[body.kind] || isLocked(d.pendingImages[body.kind])) return null;
    claimed = true;
    return { ...d, pendingImages: { ...d.pendingImages, [body.kind]: new Date().toISOString() } };
  });
  if (!claimed) {
    const fresh = await loadOwned(session, rec.id);
    if (fresh.data.images[body.kind]) return NextResponse.json({ project: toClient(fresh, session) });
    throw new HttpError(409, "This image is already being generated.", "busy");
  }

  const release = () =>
    mutateWithRetry(session, rec.id, (d) => {
      const p = { ...d.pendingImages };
      delete p[body.kind];
      return { ...d, pendingImages: p };
    }).catch(() => {});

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
    const prompt = composeImagePrompt(body.kind, pkg, rec.data.siteAnalysis, references.map((r) => r.label), { visual: concept.v2?.visual, features });
    const provider = await resolveProvider(mode, rec.data.v2?.demoJourney);
    const out = await provider.image({
      kind: body.kind,
      prompt,
      references,
      conceptName: concept.pkg.conceptName,
      spec: concept.v2?.diagram,
      proposition: concept.v2?.proposition,
      scale: concept.v2?.scale,
    });
    const asset = await timed("storage.put", { kind: body.kind, bytes: out.bytes.length }, () => putAsset(rec.id, body.kind, out.bytes, out.contentType));

    const usage = takeUsage();
    const next = await mutateWithRetry(session, rec.id, (d) => {
      const p = { ...d.pendingImages };
      delete p[body.kind];
      const aiUsage = [...(d.aiUsage ?? []), ...usage];
      // Discard if the concept changed while generating.
      if (!d.concept || d.concept.conceptVersion !== body.conceptVersion) return { ...d, pendingImages: p, aiUsage };
      return {
        ...d,
        aiUsage,
        pendingImages: p,
        images: { ...d.images, [body.kind]: { ...asset, kind: body.kind, conceptVersion: body.conceptVersion, mock: provider.mode === "demo", width: 1536, height: 1024 } },
      };
    });
    return NextResponse.json({ project: toClient(next, session) });
  } catch (e) {
    await release();
    await appendUsage(session, rec.id, takeUsage());
    throw e;
  }
});
