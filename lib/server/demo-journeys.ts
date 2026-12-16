import "server-only";
import { siteRefs } from "@/lib/site-refs";
import type { Session } from "@/lib/server/auth";
import type { ProjectData, ProjectRecord } from "@/lib/project-types";
import { loadOwned, mutateWithRetry, referencedKeys } from "@/lib/server/projects/service";
import { applyCorrectionSet, correctionSetFor } from "@/lib/server/demo-corrections";
import { ingredientCopy } from "@/lib/ingredient-copy";
import { stores } from "@/lib/server/projects/store";
import { HttpError } from "@/lib/server/http";
import type { ConceptSet, Development, EvaluationOut, Ingredient, SketchRecord, StudioRequest, V2State } from "@/lib/v2/types";
import { composePreview, type DevelopTask, type StudioProvider } from "./ai/studio";
import { assetUrl } from "@/lib/server/projects/service";

/**
 * Demo journeys: a few complete Live builds, captured by the owner and replayed
 * in Demo Mode at zero cost. Every concept, sketch, version, review and image
 * comes from ONE real build, so a journey is coherent by construction.
 * Combinations that were not captured are refused honestly — never filled with
 * unrelated content and never sent to Live AI.
 */

export const DEMO_OWNER = "__demo_library__";
export const SLOTS = ["A", "B", "C", "D"] as const;
export type Slot = (typeof SLOTS)[number];
export const SLOT_ID: Record<Slot, string> = {
  A: "00000000-0000-4000-8000-00000000000a",
  B: "00000000-0000-4000-8000-00000000000b",
  C: "00000000-0000-4000-8000-00000000000c",
  D: "00000000-0000-4000-8000-00000000000d",
};

export type Journey = { slot: Slot; record: ProjectRecord; v2: V2State; set: ConceptSet; key: string };

const norm = (s: string) => s.trim().toLowerCase();
export const ingredientKey = (ings: { name: string }[]) => ings.map((i) => norm(i.name)).sort().join(" + ");

/** Published journeys are records with status "saved"; captures start as "draft" until reviewed. */
let cache: { at: number; journeys: Journey[]; drafts: boolean } | null = null;

export async function loadJourneys(includeDrafts = false): Promise<Journey[]> {
  if (cache && cache.drafts === includeDrafts && Date.now() - cache.at < 60_000) return cache.journeys;
  const { projects } = stores();
  const out: Journey[] = [];
  for (const slot of SLOTS) {
    const rec = await projects.get(SLOT_ID[slot], DEMO_OWNER);
    const v2 = rec?.data.v2;
    if (!rec || !v2) continue;
    if (rec.status !== "saved" && !includeDrafts) continue;
    // The journey's ingredients are those of the concept set its confirmed design came from.
    const dev = v2.developments.find((d) => d.id === v2.activeDevelopmentId);
    const set = v2.conceptSets.find((c) => c.id === (dev?.inputs.conceptSetId ?? v2.activeConceptSetId));
    if (!set) continue;
    out.push({ slot, record: rec, v2, set, key: ingredientKey(set.ingredients) });
  }
  cache = { at: Date.now(), journeys: out, drafts: includeDrafts };
  return out;
}

export function describeJourneys(js: Journey[]) {
  return js.map((j) => `${j.set.ingredients.map((i) => i.name).join(" + ")}`).join(", or ");
}

export function unsupported(js: Journey[], what = "This combination"): never {
  throw new HttpError(
    422,
    `${what} isn't in the demo. Try ${describeJourneys(js)} — or use Live AI for bespoke results.`,
    "demo_unsupported",
  );
}

export function journeyFor(js: Journey[], ingredients: { name: string }[]) {
  const k = ingredientKey(ingredients);
  return js.find((j) => j.key === k) ?? null;
}

/* ----------------------- free play ("Start from a brief" in Demo Mode) -----------------------
 * Any ingredients, concepts, tools and refinements are answered from the captured journeys — never the AI.
 * One journey is chosen per build and every later step stays with it, so its concepts, sketches, review and
 * images always belong together. Exact captured choices still replay exactly.
 */
const family = (t?: string) =>
  !t
    ? null
    : /mixed/i.test(t)
      ? "mixed"
      : /health|hospital(?!ity)|clinic|medical|care home|polyclinic/i.test(t)
        ? "health"
        : /hotel|resort|hospitality/i.test(t)
          ? "hotel"
          : /resid|condo|apartment|housing|home|hdb/i.test(t)
            ? "residential"
            : null;
const stableHash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

export function playJourney(js: Journey[], ingredients: { name: string }[], buildingType?: string): Journey | null {
  if (!js.length) return null;
  const exact = journeyFor(js, ingredients);
  if (exact) return exact;
  const fam = family(buildingType);
  const same = fam ? js.filter((j) => family(j.record.data.brief.buildingType) === fam) : [];
  const pool = same.length ? same : js;
  return pool[stableHash(ingredientKey(ingredients)) % pool.length];
}

/** A captured ingredient with plain-English copy: its own if the Live run produced it, else reviewed demo copy. */
const withCopy = (i: Ingredient) => {
  const c = ingredientCopy(i.name);
  return { name: i.name, principle: i.principle, icon: i.icon, distance: i.distance, source: i.source ?? i.name, means: i.means ?? c?.means ?? i.principle, adds: i.adds ?? c?.adds ?? "" };
};

const shuffle = <T,>(xs: T[]) => xs.map((x) => [Math.random(), x] as const).sort((a, b) => a[0] - b[0]).map(([, x]) => x);

const parentOf = (v2: V2State, d: Development) => {
  const pid = d.refinedFrom?.developmentId ?? d.inputs.baseDevelopmentId;
  return pid ? v2.developments.find((x) => x.id === pid) ?? null : null;
};
const sameSet = (a: string[], b: string[]) => a.length === b.length && [...a].map(norm).sort().join("|") === [...b].map(norm).sort().join("|");

/** The captured version that answers this develop request, if any. */
function findDevelopment(j: Journey, t: DevelopTask): Development | null {
  return (
    j.v2.developments.find((d) => {
      if (d.refinedFrom) return false;
      if (!sameSet(d.inputs.powerUps, t.powerUps)) return false;
      const parent = parentOf(j.v2, d);
      if (t.base) return !!parent && norm(parent.name) === norm(t.base.name);
      if (parent) return false;
      const names = j.set.concepts.filter((c) => d.inputs.conceptIds.includes(c.id)).map((c) => c.name);
      return sameSet(names, t.selected.map((c) => c.name));
    }) ?? null
  );
}

/** Free play: the captured version that best answers any develop request. */
function anyDevelopment(j: Journey, t: DevelopTask): Development | null {
  const top = j.v2.developments.filter((d) => !d.refinedFrom);
  if (t.base) return top.find((d) => norm(parentOf(j.v2, d)?.name ?? "") === norm(t.base!.name)) ?? top.find((d) => norm(d.name) === norm(t.base!.name)) ?? top[0] ?? null;
  return top.find((d) => !parentOf(j.v2, d)) ?? top[0] ?? null;
}

function supportedMoves(j: Journey, t: DevelopTask) {
  const moves = j.v2.developments
    .filter((d) => !d.refinedFrom)
    .filter((d) => {
      const parent = parentOf(j.v2, d);
      return t.base ? !!parent && norm(parent.name) === norm(t.base.name) : !parent;
    })
    .map((d) => {
      const names = j.set.concepts.filter((c) => d.inputs.conceptIds.includes(c.id)).map((c) => c.name);
      const from = t.base ? t.base.name : names.join(" + ");
      return `${from}${d.inputs.powerUps.length ? ` with ${d.inputs.powerUps.join(" + ")}` : " as it is"}`;
    });
  return moves.length ? `In this demo journey you can develop: ${moves.join("; ")}.` : "This demo journey has no further captured moves from here.";
}

const strip = <T extends Record<string, unknown>>(o: T, keys: string[]) => Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k))) as T;

function evaluationOut(j: Journey, devId: string): EvaluationOut | null {
  const e = j.v2.evaluations.find((x) => x.developmentId === devId);
  if (!e) return null;
  const { retrieval: _r, reusedFrom: _u, precedents, ...nov } = e.novelty;
  void _r;
  void _u;
  return {
    ...strip(e as unknown as Record<string, unknown>, ["developmentId", "mock", "at", "refinements", "novelty"]),
    refinements: e.refinements.map(({ title, description }) => ({ title, description })),
    novelty: {
      ...nov,
      precedents: precedents.map((p) => ({ name: p.name, location: p.location, resemblance: p.resemblance, difference: p.difference, sourceUrl: p.sourceUrl, sourceTitle: p.sourceTitle ?? null, confidence: p.status === "verified" ? "checked" : "uncertain" })),
    },
  } as EvaluationOut;
}

const devOut = (d: Development) => strip(d as unknown as Record<string, unknown>, ["id", "signature", "inputs", "scaleEdits", "refinedFrom", "mock", "at"]) as never;

/** Replays captured journeys through the normal provider interface (no AI, no cost). */
export function journeyProvider(all: Journey[], slot?: Slot): StudioProvider & { replay: true } {
  // A build started from a journey replays only that journey (its exact deck, brief and moves).
  const js = slot ? all.filter((j) => j.slot === slot) : all;
  const free = !slot;
  const pick = (t: { ingredients: { name: string }[]; brief?: { buildingType?: string } }) =>
    (free ? playJourney(js, t.ingredients, t.brief?.buildingType) : journeyFor(js, t.ingredients)) ?? unsupported(js);
  return {
    mode: "demo",
    replay: true,
    async spark(t) {
      const one = slot ? js[0] : null;
      if (one?.v2.spark) {
        const strip = withCopy;
        return {
          botLine: one.v2.spark.botLine,
          inspirations: one.v2.spark.inspirations.map(strip),
          alternates: one.v2.spark.alternates.map(strip),
          wildcards: (one.v2.spark.wildcards ?? []).map(strip),
          siteReading: one.record.data.siteAnalysis ?? null,
        };
      }
      // Free play: a fresh deck drawn from everything BOT suggested in the captured Live runs. The run that
      // matches this brief's building type comes first (later steps replay that run), so a condo brief opens
      // with residential ideas, not hotel or retail ones; the other runs' ideas follow through Shuffle.
      const fam = family(t?.brief?.buildingType);
      const ordered = fam ? [...js.filter((j) => family(j.record.data.brief.buildingType) === fam), ...js.filter((j) => family(j.record.data.brief.buildingType) !== fam)] : js;
      const home = fam ? ordered.filter((j) => family(j.record.data.brief.buildingType) === fam) : [];
      const seen = new Set<string>();
      const pool: Ingredient[] = [];
      for (const j of ordered)
        for (const i of [...(j.v2.spark?.inspirations ?? []), ...(j.v2.spark?.alternates ?? []), ...j.set.ingredients])
          if (!seen.has(norm(i.name)) && i.origin !== "human") {
            seen.add(norm(i.name));
            pool.push(i);
          }
      const wild = js.flatMap((j) => j.v2.spark?.wildcards ?? []).filter((w) => !seen.has(norm(w.name)));
      const out = withCopy;
      // One of each distance first, so every deck spans near, middle and far.
      const homeNames = new Set(home.flatMap((j) => [...(j.v2.spark?.inspirations ?? []), ...(j.v2.spark?.alternates ?? []), ...j.set.ingredients]).map((i) => norm(i.name)));
      const mine = shuffle(pool.filter((i) => homeNames.has(norm(i.name))));
      const mixed = [...mine, ...shuffle(pool.filter((i) => !homeNames.has(norm(i.name))))];
      const first: Ingredient[] = [];
      for (const d of ["near", "middle", "far", "near", "middle", "far"] as const) {
        const x = mixed.find((i) => i.distance === d && !first.includes(i));
        if (x) first.push(x);
      }
      const rest = mixed.filter((i) => !first.includes(i));
      return {
        botLine: "Fresh ingredients on the table. Pick anything — let's see what it builds.",
        inspirations: first.map(out),
        alternates: rest.map(out),
        wildcards: shuffle(wild).map(out),
        siteReading: null,
      };
    },
    async preview(t) {
      // A captured proposition from the real Live run this blend replays — no AI, no invented content.
      const names = new Set(t.ingredients.map((i) => norm(i.name)));
      const hits = (c: { tags: string[] }) => c.tags.filter((x) => names.has(norm(x))).length;
      let j: Journey | null = null;
      try {
        j = pick(t);
      } catch {
        j = slot ? js[0] : null; // guided journey, partial pick: still its captured concepts
      }
      const best = j ? [...j.set.concepts].sort((a, b) => hits(b) - hits(a))[0] : null;
      if (best?.idea && hits(best) > 0) return { preview: `Together, these ideas could point towards ${best.name}: ${best.idea.replace(/^./, (c) => c.toLowerCase()).replace(/\.?$/, ".")}`, ai: false };
      return { preview: composePreview(t.ingredients), ai: false };
    },
    async concepts(t) {
      const j = pick(t);
      return { botLine: j.set.botLine, concepts: j.set.concepts.map((c) => strip(c as unknown as Record<string, unknown>, ["id"]) as never) };
    },
    async develop(t) {
      const j = pick(t);
      // Free play: any selection or tool resolves to the journey's captured transformation.
      const d = findDevelopment(j, t) ?? (free ? anyDevelopment(j, t) : null);
      if (!d) throw new HttpError(422, `That move isn't captured in the demo. ${supportedMoves(j, t)} Live AI can do any move.`, "demo_unsupported");
      // The architect's original words travel with the replayed version, so contribution records stay true.
      return { ...(devOut(d) as Record<string, unknown>), replayInputs: { twist: d.inputs.twist, borrowDomain: d.inputs.borrowDomain, ownDirection: d.inputs.ownDirection } } as never;
    },
    async evaluate(t) {
      const j = pick(t);
      const d = j.v2.developments.find((x) => norm(x.name) === norm(t.concept.name) && !x.refinedFrom) ?? j.v2.developments.find((x) => norm(x.name) === norm(t.concept.name));
      const out = d ? evaluationOut(j, d.id) : null;
      if (!out) unsupported(js, "A review for this version");
      const retrieved = out.novelty.precedents.filter((p) => p.sourceUrl && p.confidence === "checked").map((p) => ({ url: p.sourceUrl!, title: p.sourceTitle }));
      return { out, retrieved, searched: retrieved.length > 0 };
    },
    async refine(t) {
      const j = pick(t);
      const d = j.v2.developments.find((x) => x.refinedFrom && x.refinedFrom.refinement === t.refinement.text && norm(parentOf(j.v2, x)?.name ?? "") === norm(t.concept.name));
      if (!d && free) {
        // Free play: a refinement the run didn't capture. If the run refined this design, any refinement leads
        // to that saved refined version (its sketch and gallery images exist); otherwise keep the captured design.
        const captured = j.v2.developments.find((x) => x.refinedFrom && norm(parentOf(j.v2, x)?.name ?? "") === norm(t.concept.name));
        const cev = captured ? evaluationOut(j, captured.id) : null;
        if (captured && cev) {
          const { novelty: _n, ...evaluation } = cev;
          void _n;
          return { development: devOut(captured), evaluation };
        }
        const cur = j.v2.developments.find((x) => norm(x.name) === norm(t.concept.name));
        const ev = cur ? evaluationOut(j, cur.id) : null;
        if (cur && ev) {
          const { novelty: _n, ...evaluation } = ev;
          void _n;
          return { development: { ...(devOut(cur) as Record<string, unknown>), materialChange: false } as never, evaluation };
        }
      }
      const ev = d ? evaluationOut(j, d.id) : null;
      if (!d || !ev) {
        const options = j.v2.developments.filter((x) => x.refinedFrom).map((x) => `“${x.refinedFrom!.refinement.split(" — ")[0]}”`);
        throw new HttpError(422, `That refinement isn't captured in the demo.${options.length ? ` Try ${options.join(" or ")}.` : ""} Live AI handles any refinement.`, "demo_unsupported");
      }
      const { novelty: _n, ...evaluation } = ev;
      void _n;
      return { development: devOut(d), evaluation };
    },
    async image(req) {
      const j = js.find((x) => x.record.data.concept && norm(x.record.data.concept.pkg.conceptName) === norm(req.conceptName));
      const img = j?.record.data.images[req.kind];
      if (!j || !img) unsupported(js, `The ${req.kind.replace("_", " ")} for this design`);
      return { bytes: new Uint8Array(0), contentType: img.contentType, copyFrom: { key: img.key, bytes: img.bytes, width: img.width, height: img.height } };
    },
    async sketch() {
      throw new HttpError(422, "Demo sketches come from captured journeys.", "demo_unsupported");
    },
  };
}

/** The captured sketch for a concept / version of the current Demo build, if any. */
export function journeySketch(js: Journey[], v2: V2State, targetId: string, buildingType?: string): SketchRecord | null {
  const free = !v2.demoJourney;
  const forSet = (ings: { name: string }[]) => (free ? playJourney(js, ings, buildingType) : journeyFor(js, ings));
  for (const set of v2.conceptSets) {
    const j = forSet(set.ingredients);
    if (!j) continue;
    const c = set.concepts.find((x) => x.id === targetId);
    if (c) {
      const jc = j.set.concepts.find((x) => norm(x.name) === norm(c.name));
      return (jc && j.v2.sketches?.[jc.id]) || null;
    }
  }
  const d = v2.developments.find((x) => x.id === targetId);
  if (!d) return null;
  const set = v2.conceptSets.find((s) => s.id === d.inputs.conceptSetId);
  const j = set ? forSet(set.ingredients) : null;
  if (!j) return null;
  const parent = parentOf(v2, d);
  const jd =
    j.v2.developments.find((x) => norm(x.name) === norm(d.name) && norm(parentOf(j.v2, x)?.name ?? "") === norm(parent?.name ?? "")) ??
    (free ? j.v2.developments.find((x) => norm(x.name) === norm(d.name)) : undefined);
  return (jd && j.v2.sketches?.[jd.id]) || null;
}

/** Owner-only: copy a complete Live build (text + every image) into a demo slot. */
export async function captureJourney(session: Session, rec: ProjectRecord, slot: Slot) {
  const v2 = rec.data.v2;
  if (!v2 || v2.mode !== "live") throw new HttpError(400, "Only Live AI builds can become demo journeys.");
  if (!rec.data.concept) throw new HttpError(400, "Confirm the design (Bring it to life) before capturing it.");
  const { projects, assets } = stores();
  const id = SLOT_ID[slot];
  await projects.remove(id, DEMO_OWNER).catch(() => false);
  await assets.removeProject(id).catch(() => 0);
  const keys = Array.from(referencedKeys(rec.data));
  for (const k of keys) await assets.copy(k, k.replace(`projects/${rec.id}/`, `projects/${id}/`));
  const data = JSON.parse(JSON.stringify(rec.data).split(`projects/${rec.id}/`).join(`projects/${id}/`)) as ProjectData;
  const now = new Date().toISOString();
  // A draft: not offered in Demo Mode until it is reviewed and published.
  await projects.insert({ id, owner: DEMO_OWNER, name: rec.name ?? data.concept?.pkg.conceptName ?? `Journey ${slot}`, status: "draft", revision: 1, createdAt: now, updatedAt: now, data });
  cache = null;
  void session;
  return { slot, images: keys.length };
}

/**
 * Put a journey's Live run back into Your Projects (e.g. after the original was deleted): copies its
 * text and every image under the original project id, saved, with no AI call. Never overwrites an
 * existing project.
 */
export async function restoreJourneyProject(session: Session, slot: Slot, projectId: string, name?: string) {
  const { projects, assets } = stores();
  const rec = await projects.get(SLOT_ID[slot], DEMO_OWNER);
  if (!rec) throw new HttpError(404, "That demo journey doesn't exist.");
  if (rec.data.v2?.mode !== "live") throw new HttpError(400, "Only a journey captured from a Live AI build can be restored.");
  if (await projects.get(projectId, session.owner)) throw new HttpError(409, "A project with that id already exists — nothing was changed.");
  const from = `projects/${rec.id}/`;
  const to = `projects/${projectId}/`;
  const keys = Array.from(referencedKeys(rec.data)).filter((k) => k.startsWith(from));
  for (const k of keys) await assets.copy(k, to + k.slice(from.length));
  const data = JSON.parse(JSON.stringify(rec.data).split(from).join(to)) as ProjectData;
  delete data.demoSubtitle;
  data.savedRevision = 1;
  const now = new Date().toISOString();
  await projects.insert({ id: projectId, owner: session.owner, name: name?.trim() || rec.name, status: "saved", revision: 1, createdAt: rec.createdAt, updatedAt: now, data });
  return { id: projectId, images: keys.length };
}

/** Publish (or rename) a captured journey — no AI call; only the record's status/name change. */
export async function updateJourney(slot: Slot, change: { publish?: boolean; name?: string; subtitle?: string }) {
  const { projects } = stores();
  const rec = await projects.get(SLOT_ID[slot], DEMO_OWNER);
  if (!rec) throw new HttpError(404, "That demo journey doesn't exist.");
  const next = {
    ...rec,
    status: change.publish === undefined ? rec.status : change.publish ? ("saved" as const) : ("draft" as const),
    name: change.name?.trim() || rec.name,
    data: change.subtitle === undefined ? rec.data : { ...rec.data, demoSubtitle: change.subtitle.trim() || undefined },
    revision: rec.revision + 1,
    updatedAt: new Date().toISOString(),
  };
  if (!(await projects.update(next, rec.revision))) throw new HttpError(409, "The journey changed meanwhile — refresh and try again.");
  cache = null;
}

/**
 * Apply the reviewed correction set for a slot to the draft journey AND its source Live project.
 * Data only: no AI call, no image change, status unchanged (a draft stays a draft).
 */
export async function correctJourney(session: Session, slot: Slot) {
  const set = correctionSetFor(slot);
  if (!set) throw new HttpError(404, "There are no reviewed corrections for that journey.");
  const { projects } = stores();
  const rec = await projects.get(SLOT_ID[slot], DEMO_OWNER);
  if (!rec) throw new HttpError(404, "That demo journey doesn't exist.");
  const j = applyCorrectionSet(rec.data, set);
  if (!(await projects.update({ ...rec, data: j.data, revision: rec.revision + 1, updatedAt: new Date().toISOString() }, rec.revision))) {
    throw new HttpError(409, "The journey changed meanwhile — refresh and try again.");
  }
  cache = null;
  const sources: { id: string; applied: number; notFound: string[] }[] = [];
  for (const id of set.projectIds) {
    try {
      await loadOwned(session, id);
    } catch {
      continue; // not this account's project
    }
    let out: ReturnType<typeof applyCorrectionSet> | null = null;
    await mutateWithRetry(session, id, (d) => {
      out = applyCorrectionSet(d, set);
      return out.data;
    });
    const r = out as ReturnType<typeof applyCorrectionSet> | null;
    sources.push({ id, applied: r?.applied.length ?? 0, notFound: r?.notFound ?? [] });
  }
  return { slot, status: rec.status, journey: { applied: j.applied.length, notFound: j.notFound, operatorSet: j.operatorSet, siteNoteSet: j.siteNoteSet }, sources };
}

/**
 * Copy the Day/Night/Rain views of the journey's source Live project into the journey (after an
 * approved regeneration). The journey keeps its title, subtitle, status and everything else; its
 * previous views stay in its image history. No AI call.
 */
export async function syncJourneyImages(session: Session, slot: Slot, sourceId: string) {
  const src = await loadOwned(session, sourceId);
  const { projects, assets } = stores();
  const rec = await projects.get(SLOT_ID[slot], DEMO_OWNER);
  if (!rec) throw new HttpError(404, "That demo journey doesn't exist.");
  if (src.data.concept?.pkg.conceptName !== rec.data.concept?.pkg.conceptName) throw new HttpError(409, "That project is not this journey's source.");
  const id = SLOT_ID[slot];
  const images = { ...rec.data.images };
  const history = [...(rec.data.imageHistory ?? [])];
  const now = new Date().toISOString();
  const copied: string[] = [];
  for (const kind of ["concept_sheet", "day", "night", "rain"] as const) {
    const s = src.data.images[kind];
    const cur = images[kind];
    if (!s || (cur && cur.key.split("/").pop() === s.key.split("/").pop())) continue;
    const key = `projects/${id}/${s.key.split("/").pop()}`;
    await assets.copy(s.key, key);
    if (cur) history.push({ kind, asset: cur, replacedAt: now, reason: "Replaced by the source project's regenerated view" });
    images[kind] = { ...s, key };
    copied.push(kind);
  }
  if (!copied.length) return { slot, copied };
  const next = { ...rec, data: { ...rec.data, images, imageHistory: history }, revision: rec.revision + 1, updatedAt: now };
  if (!(await projects.update(next, rec.revision))) throw new HttpError(409, "The journey changed meanwhile — refresh and try again.");
  cache = null;
  return { slot, copied };
}

export async function listJourneys(includeDrafts = false) {
  return (await loadJourneys(includeDrafts)).map((j) => {
    const img = j.record.data.images.concept_sheet ?? j.record.data.images.day;
    const moves = j.v2.developments.filter((d) => !d.refinedFrom).map((d) => d.inputs.powerUps).filter((p) => p.length);
    return {
      slot: j.slot,
      ingredients: j.set.ingredients.map((i) => i.name),
      concept: j.record.data.concept?.pkg.conceptName ?? null,
      buildingType: j.record.data.brief.buildingType,
      moves: Array.from(new Set(moves.flat())),
      views: (["concept_sheet", "day", "night", "rain"] as const).filter((k) => !!j.record.data.images[k]),
      cover: img ? assetUrl(img.key) : null,
      capturedAt: j.record.createdAt,
      name: j.record.name,
      published: j.record.status === "saved",
      operator: j.v2.operator?.by ?? null,
      subtitle: j.record.data.demoSubtitle ?? null,
      // The original Live run's brief, shown on Project Setup before the journey starts (text only).
      brief: j.record.data.brief,
      siteReferences: Object.keys(j.record.data.uploads ?? {}).length,
      // The run's site references (images only), shown pre-loaded on the journey's Project Setup.
      siteRefs: siteRefs(j.record.data.uploads ?? {}).map((r) => ({ url: assetUrl(r.key), label: r.label })),
      // The captured path, so Demo Mode can guide visitors step by step (names only).
      path: (() => {
        const first = j.v2.developments.find((d) => !d.refinedFrom && !d.inputs.baseDevelopmentId);
        return {
          ingredients: j.set.ingredients.map((i) => i.name),
          // Each ingredient's full card, so a replay keeps who it came from (BOT card, BOT wildcard, or the architect).
          ingredientCards: j.set.ingredients,
          concepts: first ? j.set.concepts.filter((c) => first.inputs.conceptIds.includes(c.id)).map((c) => c.name) : [],
          powerUps: first?.inputs.powerUps ?? [],
          // The architect's own words for "My twist" / "Borrow it", so following the journey fills them in.
          twist: first?.inputs.twist || null,
          borrowDomain: first?.inputs.borrowDomain || null,
          result: first?.name ?? null,
          // A BUILD refinement the run applied, and the version it produced (what the gallery images belong to).
          ...(() => {
            const r = first ? j.v2.developments.find((d) => d.refinedFrom?.developmentId === first.id) : undefined;
            return r?.refinedFrom ? { refinement: r.refinedFrom.refinement, refined: r.name } : { refinement: null, refined: null };
          })(),
        };
      })(),
      corrections: j.record.data.corrections?.length ?? 0,
    };
  });
}

/** Owner-only: remove a demo journey (record and its image copies). */
export async function removeJourney(slot: Slot) {
  const { projects, assets } = stores();
  await projects.remove(SLOT_ID[slot], DEMO_OWNER).catch(() => false);
  await assets.removeProject(SLOT_ID[slot]).catch(() => 0);
  cache = null;
}

export async function journeyRecord(slot: Slot) {
  return stores().projects.get(SLOT_ID[slot], DEMO_OWNER);
}

export function isJourneyId(id: string) {
  return Object.values(SLOT_ID).includes(id);
}

export type { StudioRequest };
