import { NextResponse } from "next/server";
import { tagTrace, timed } from "@/lib/server/trace";
import sharp from "sharp";
import { z } from "zod";
import { requireSession } from "@/lib/server/auth";
import { handle, HttpError, readJson } from "@/lib/server/http";
import { aiModeFor, config } from "@/lib/server/env";
import { openAIProvider } from "@/lib/server/ai/openai-provider";
import type { ReferenceImage } from "@/lib/server/ai/studio";
import { usedIngredients } from "@/lib/v2/logic";
import { editPrompt, sheetPrompt, singlePrompt, type SketchSubject } from "@/lib/server/ai/sketch-prompts";
import { journeySketch, loadJourneys } from "@/lib/server/demo-journeys";
import { stores } from "@/lib/server/projects/store";
import { consumeQuota, isLocked, loadOwned, mutateWithRetry, newAssetKey, putAsset, toClient } from "@/lib/server/projects/service";
import type { SketchRecord, V2State } from "@/lib/v2/types";

export const maxDuration = 300;

const bodySchema = z.object({
  projectId: z.string().uuid(),
  target: z.enum(["set", "concept", "dev"]),
  id: z.string().max(80),
  /** Explicit "redraw" for a refinement or a retry of a failed sketch. */
  redraw: z.boolean().default(false),
});

const now = () => new Date().toISOString();

/**
 * REMIX concept sketches. One explicit request draws:
 *  - set:     the three concept directions as ONE landscape sheet, cropped into three panels;
 *  - concept: one concept on its own (retry / regenerate);
 *  - dev:     a developed version, edited from the previous sketch for continuity.
 * Demo builds copy captured journey sketches (no AI). Results are stored per
 * concept/version, so viewing or restoring never regenerates.
 */
export const POST = handle(async (req: Request) => {
  const session = await requireSession();
  const body = bodySchema.parse(await readJson(req, 2_000));
  const rec = await loadOwned(session, body.projectId);
  tagTrace({ projectId: rec.id, mode: rec.data.v2?.mode });
  const v2 = rec.data.v2;
  if (!v2) throw new HttpError(400, "This build has no creative studio state.");
  if (v2.mode === "live" && aiModeFor(session) !== "live") {
    throw new HttpError(403, "This build uses Live AI. Unlock Live AI Mode (owner) to draw sketches for it.", "live_locked");
  }

  const set = body.target === "set" ? v2.conceptSets.find((s) => s.id === body.id) : null;
  const concept = body.target === "concept" ? v2.conceptSets.flatMap((s) => s.concepts).find((c) => c.id === body.id) : null;
  const dev = body.target === "dev" ? v2.developments.find((d) => d.id === body.id) : null;
  if (!set && !concept && !dev) throw new HttpError(404, "Nothing to sketch.");
  // Only missing sketches are drawn automatically; a failed one is redrawn only on an explicit retry.
  const want = (id: string) => body.redraw || !v2.sketches?.[id];
  const targets = (set ? set.concepts.map((c) => c.id) : [body.id]).filter(want);
  if (!targets.length) return NextResponse.json({ project: toClient(rec, session), cached: true });

  // Claim every target first (duplicate protection) before any spending.
  let claimed = false;
  let alreadyDone = false;
  await mutateWithRetry(session, rec.id, (d) => {
    // Decided afresh on every attempt: a retry after a lost race must see the winner's lock — or its result.
    claimed = false;
    const v = d.v2!;
    alreadyDone = !body.redraw && targets.every((t) => v.sketches?.[t]?.status === "ready");
    if (alreadyDone || targets.some((t) => isLocked(v.sketchPending?.[t]))) return null;
    claimed = true;
    return { ...d, v2: { ...v, sketchPending: { ...(v.sketchPending ?? {}), ...Object.fromEntries(targets.map((t) => [t, now()])) } } };
  });
  if (alreadyDone) return NextResponse.json({ project: toClient(await loadOwned(session, rec.id), session), cached: true });
  if (!claimed) throw new HttpError(409, "BOT is already sketching this.", "busy");

  const results: Record<string, SketchRecord> = {};
  try {
    if (v2.mode === "demo") await demoSketches(rec.id, v2, targets, results);
    else await liveSketches(rec.id, rec.data.brief, rec.data.siteAnalysis, v2, { set, concept, dev, targets, redraw: body.redraw }, session, results);
  } catch (e) {
    const msg = e instanceof HttpError ? e.message : "The sketch could not be drawn. Your concept is safe — retry when ready.";
    for (const t of targets) if (!results[t]) results[t] = { status: "failed", source: "single", error: msg, mock: v2.mode === "demo", at: now() };
  }

  const next = await mutateWithRetry(session, rec.id, (d) => {
    const v = d.v2!;
    const pending = { ...(v.sketchPending ?? {}) };
    for (const t of targets) delete pending[t];
    return { ...d, v2: { ...v, sketchPending: pending, sketches: { ...(v.sketches ?? {}), ...results } } };
  });
  return NextResponse.json({ project: toClient(next, session) });
});

async function demoSketches(projectId: string, v2: V2State, targets: string[], out: Record<string, SketchRecord>) {
  const js = (await loadJourneys()).filter((j) => !v2.demoJourney || j.slot === v2.demoJourney);
  for (const t of targets) {
    const found = js.length ? journeySketch(js, v2, t) : null;
    if (!found?.asset) {
      out[t] = {
        status: "failed",
        source: "demo",
        error: js.length ? "No captured demo sketch for this path." : "Demo preview — sketches appear once demo journeys are captured.",
        mock: true,
        at: now(),
      };
      continue;
    }
    const key = newAssetKey(projectId, `sketch-${t}`, found.asset.contentType);
    await stores().assets.copy(found.asset.key, key);
    out[t] = { status: "ready", source: "demo", asset: { ...found.asset, key, createdAt: now() }, mock: true, at: now() };
  }
}

const subj = (
  x: { name: string; principle?: string; idea?: string; proposition?: string; visual?: SketchSubject["visual"]; tags?: string[] },
  inspirations: string[] = x.tags ?? [],
): SketchSubject | null =>
  x.visual ? { name: x.name, principle: x.principle ?? "", idea: x.idea ?? x.proposition ?? "", visual: x.visual, inspirations: inspirations.slice(0, 4) } : null;

async function sketchRef(v2: V2State, id: string, label: string): Promise<ReferenceImage | null> {
  const a = v2.sketches?.[id]?.asset;
  if (!a) return null;
  const bytes = await stores().assets.getBytes(a.key);
  return bytes ? { label, bytes, contentType: a.contentType } : null;
}

async function liveSketches(
  projectId: string,
  brief: Parameters<typeof sheetPrompt>[0],
  reading: Parameters<typeof sheetPrompt>[2],
  v2: V2State,
  t: { set: V2State["conceptSets"][number] | null | undefined; concept: V2State["conceptSets"][number]["concepts"][number] | null | undefined; dev: V2State["developments"][number] | null | undefined; targets: string[]; redraw: boolean },
  session: Awaited<ReturnType<typeof requireSession>>,
  out: Record<string, SketchRecord>,
) {
  const q = config.sketchQuality;
  const store = async (id: string, bytes: Uint8Array, source: SketchRecord["source"], w: number, h: number) => {
    const asset = await timed("storage.put", { kind: "sketch", bytes: bytes.length }, () => putAsset(projectId, `sketch-${id}`, bytes, "image/png"));
    out[id] = { status: "ready", source, asset: { ...asset, width: w, height: h }, mock: false, at: now() };
  };

  if (t.set) {
    const concepts = t.set.concepts.map((c) => subj(c));
    if (concepts.some((c) => !c)) throw new HttpError(400, "These concepts predate sketches; develop one to draw it.");
    if (t.targets.length === t.set.concepts.length) {
      // One sheet, three equal panels → three stored crops.
      await consumeQuota(session, "sketches");
      const img = await openAIProvider.sketch({ prompt: sheetPrompt(brief, concepts as SketchSubject[], reading), references: [], size: "1536x1024", quality: q, purpose: "sheet" });
      const meta = await sharp(Buffer.from(img.bytes)).metadata();
      const W = meta.width ?? 1536;
      const H = meta.height ?? 1024;
      const pw = Math.floor(W / 3);
      const inset = Math.round(pw * 0.03);
      for (let i = 0; i < 3; i++) {
        const crop = await sharp(Buffer.from(img.bytes)).extract({ left: i * pw + inset, top: 0, width: pw - inset * 2, height: H }).png().toBuffer();
        await store(t.set.concepts[i].id, new Uint8Array(crop), "sheet", pw - inset * 2, H);
      }
      return;
    }
    // Only some panels missing (e.g. one failed): draw those one by one.
    for (const id of t.targets) {
      const c = t.set.concepts.find((x) => x.id === id)!;
      await consumeQuota(session, "sketches");
      const img = await openAIProvider.sketch({ prompt: singlePrompt(brief, subj(c)!, reading), references: [], size: "1024x1024", quality: q, purpose: "single" });
      await store(id, img.bytes, "single", 1024, 1024);
    }
    return;
  }

  if (t.concept) {
    const s = subj(t.concept);
    if (!s) throw new HttpError(400, "This concept predates sketches.");
    await consumeQuota(session, "sketches");
    const img = await openAIProvider.sketch({ prompt: singlePrompt(brief, s, reading), references: [], size: "1024x1024", quality: q, purpose: "single" });
    await store(t.concept.id, img.bytes, "single", 1024, 1024);
    return;
  }

  const d = t.dev!;
  const parentId = d.refinedFrom?.developmentId ?? d.inputs.baseDevelopmentId;
  // A refinement that doesn't change the architecture reuses its parent's sketch (no cost) unless redraw is asked.
  if (d.refinedFrom && !d.materialChange && !t.redraw && parentId && v2.sketches?.[parentId]?.asset) {
    out[d.id] = { ...v2.sketches[parentId], source: "inherited", at: now() };
    return;
  }
  const s = subj(d, usedIngredients(v2, d.id).map((i) => i.name));
  if (!s) throw new HttpError(400, "This version predates sketches.");
  const refs: ReferenceImage[] = [];
  if (parentId) {
    const r = await sketchRef(v2, parentId, "the previous version's concept sketch");
    if (r) refs.push(r);
  } else {
    const set = v2.conceptSets.find((x) => x.id === d.inputs.conceptSetId);
    const picked = set?.concepts.filter((c) => d.inputs.conceptIds.includes(c.id)) ?? [];
    for (const [i, c] of picked.slice(0, 2).entries()) {
      const r = await sketchRef(v2, c.id, i === 0 ? `the sketch of “${c.name}”` : `the sketch of “${c.name}” (being fused in)`);
      if (r) refs.push(r);
    }
  }
  await consumeQuota(session, "sketches");
  const img = await openAIProvider.sketch({
    prompt: refs.length ? editPrompt(brief, s, d.transformation ?? { retained: [], transformed: [d.change], introduced: [], visibleDifferences: [d.change] }, refs.map((r) => r.label), reading) : singlePrompt(brief, s, reading),
    references: refs,
    size: "1024x1024",
    quality: q,
    purpose: refs.length ? "edit" : "single",
  });
  await store(d.id, img.bytes, refs.length ? "edit" : "single", 1024, 1024);
}
