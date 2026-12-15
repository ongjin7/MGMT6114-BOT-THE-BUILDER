import { NextResponse } from "next/server";
import { takeUsage } from "@/lib/server/trace";
import { tagTrace } from "@/lib/server/trace";
import { siteRefs } from "@/lib/site-refs";
import { boardOf } from "@/lib/v2/board";
import { requireSession, type Session } from "@/lib/server/auth";
import { aiModeFor, config } from "@/lib/server/env";
import { handle, HttpError, readJson } from "@/lib/server/http";
import { resolveProvider } from "@/lib/server/ai";
import type { ConceptForModel, ReferenceImage } from "@/lib/server/ai/studio";
import { verifyPrecedentList } from "@/lib/precedents";
import { stores } from "@/lib/server/projects/store";
import {
  acquireRequestLock,
  appendUsage,
  assertRevision,
  commit,
  loadOwned,
  newAssetKey,
  releaseRequestLock,
  toClient,
} from "@/lib/server/projects/service";
import { journeySketch, loadJourneys } from "@/lib/server/demo-journeys";
import type { ProjectData, ProjectRecord } from "@/lib/project-types";
import {
  activeDev,
  activeSet,
  contributions,
  developSignature,
  effectiveScale,
  evalFor,
  ingredientSignature,
  lineage,
  words,
} from "@/lib/v2/logic";
import { WILDCARDS } from "@/lib/v2/wildcards";
import {
  studioRequestSchema,
  type ConceptOption,
  type DevelopInputs,
  type Development,
  type DevelopmentOut,
  type Evaluation2,
  type EvaluationOut,
  type Ingredient,
  type JourneyEvent,
  type StudioRequest,
  type V2State,
} from "@/lib/v2/types";

export const maxDuration = 300;

const now = () => new Date().toISOString();
const id = (p: string) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/**
 * V2 studio orchestration. Every action is either a cached/no-AI state change or
 * exactly ONE AI call. Default build: spark → concepts → develop → evaluate = 4 calls.
 */
export const POST = handle(async (req: Request) => {
  const session = await requireSession();
  const body = studioRequestSchema.parse(await readJson(req, 24_000));
  const rec = await loadOwned(session, body.projectId);
  tagTrace({ projectId: rec.id, mode: rec.data.v2?.mode });
  assertRevision(rec, body.revision);
  const v2 = rec.data.v2;
  if (!v2) throw new HttpError(409, "This build was made with the previous six-stage studio. Start a new build from its brief to use Spark → Remix → Build.", "legacy");

  // State-only actions: never call the AI.
  const local = localAction(rec.data, v2, body);
  if (local) {
    const saved = await commit(rec, body.revision, { data: local });
    return NextResponse.json({ project: toClient(saved, session) });
  }

  // Cached results: viewing or repeating an earlier step never regenerates.
  const cached = cachedAction(rec.data, v2, body);
  if (cached) {
    const saved = await commit(rec, body.revision, { data: cached });
    return NextResponse.json({ project: toClient(saved, session), cached: true });
  }

  if (v2.mode === "live" && aiModeFor(session) !== "live") {
    throw new HttpError(403, "This build uses Live AI — your unlock has expired or is missing. Enter the Live AI access code (Demo Mode badge, top right) to continue; your project is safe.", "live_locked");
  }

  const locked = await acquireRequestLock(rec, body.revision);
  try {
    const data = await aiAction(session, structuredClone(locked.data), body, locked.id);
    data.pendingRequest = null;
    data.aiUsage = [...(data.aiUsage ?? []), ...takeUsage()];
    const saved = await commit(locked, locked.revision, { data });
    return NextResponse.json({ project: toClient(saved, session) });
  } catch (e) {
    await releaseRequestLock(session, rec.id);
    await appendUsage(session, rec.id, takeUsage());
    throw e;
  }
});

function withV2(data: ProjectData, v2: V2State): ProjectData {
  return { ...data, v2 };
}
const log = (v2: V2State, e: Omit<JourneyEvent, "at">) => v2.journey.push({ ...e, at: now() });

/* ------------------------------ No-AI actions ------------------------------ */

function localAction(data: ProjectData, v2in: V2State, body: StudioRequest): ProjectData | null {
  const v2 = structuredClone(v2in);
  if (body.action === "edit_scale") {
    const d = v2.developments.find((x) => x.id === body.developmentId);
    if (!d) throw new HttpError(404, "That concept version no longer exists.");
    for (const k of ["micro", "meso", "macro"] as const) {
      const v = body[k];
      if (v === undefined) continue;
      if (!v || v === d[k]) delete d.scaleEdits[k];
      else d.scaleEdits[k] = v;
    }
    log(v2, { kind: "scale_edit", label: "Edited the scale-up", actor: "human" });
    return withV2(data, v2);
  }
  if (body.action === "keep") {
    const d = activeDev(v2);
    if (!d || !evalFor(v2, d.id)) throw new HttpError(409, "Run the BUILD review before keeping the concept.");
    v2.readyToConfirmId = d.id;
    log(v2, { kind: "keep", label: `Kept “${d.name}”`, actor: "human" });
    return withV2(data, v2);
  }
  if (body.action === "restore") {
    if (body.conceptSetId) {
      if (!v2.conceptSets.some((c) => c.id === body.conceptSetId)) throw new HttpError(404, "That concept set no longer exists.");
      v2.activeConceptSetId = body.conceptSetId;
    }
    if (body.developmentId) {
      const d = v2.developments.find((x) => x.id === body.developmentId);
      if (!d) throw new HttpError(404, "That concept version no longer exists.");
      v2.activeDevelopmentId = d.id;
      v2.activeConceptSetId = d.inputs.conceptSetId;
    }
    if (body.round === "remix" && !v2.conceptSets.length) throw new HttpError(409, "Blend some ingredients first.");
    if (body.round === "build" && !activeDev(v2)) throw new HttpError(409, "Develop a concept in REMIX first.");
    v2.round = body.round;
    v2.readyToConfirmId = null;
    log(v2, { kind: "restore", label: `Revisited ${body.round.toUpperCase()}`, actor: "human" });
    return withV2(data, v2);
  }
  return null;
}

/** Validate claimed origins: "ai"/"library" must match what BOT/the library actually offered. */
function sanitiseIngredients(v2: V2State, list: Extract<StudioRequest, { action: "concepts" }>["ingredients"]): Ingredient[] {
  const offered = [...(v2.spark?.inspirations ?? []), ...(v2.spark?.alternates ?? []), ...(v2.spark?.wildcards ?? [])];
  return list.map((i) => {
    const origin =
      i.origin === "ai" && offered.some((o) => o.name.toLowerCase() === i.name.toLowerCase())
        ? "ai"
        : i.origin === "library" && WILDCARDS.some((w) => w.name.toLowerCase() === i.name.toLowerCase())
          ? "library"
          : "human";
    // Human ideas are kept verbatim (already length-capped by the request schema).
    const human = origin === "human";
    // Plain-English copy travels with BOT's suggestions (never invented for the architect's own words).
    const copy = !human ? { ...(i.means ? { means: words(i.means, 30) } : {}), ...(i.adds ? { adds: words(i.adds, 14) } : {}), ...(i.source ? { source: words(i.source, 6) } : {}) } : {};
    return { id: i.id, name: human ? i.name : words(i.name, 6), principle: human ? i.principle : words(i.principle, 16), icon: i.icon, distance: i.distance, origin, ...copy };
  });
}

function developInputs(v2: V2State, body: Extract<StudioRequest, { action: "develop" }>): DevelopInputs {
  const base = body.baseDevelopmentId ? v2.developments.find((d) => d.id === body.baseDevelopmentId) : null;
  if (body.baseDevelopmentId && !base) throw new HttpError(404, "That concept version no longer exists.");
  const set = base ? v2.conceptSets.find((c) => c.id === base.inputs.conceptSetId) : activeSet(v2);
  if (!set) throw new HttpError(409, "Blend some ingredients first.");
  const conceptIds = body.conceptIds.filter((cid) => set.concepts.some((c) => c.id === cid));
  if (!base && !conceptIds.length && !body.ownDirection) throw new HttpError(400, "Pick a concept, combine two, or write your own direction.");
  if (conceptIds.length + (body.ownDirection ? 1 : 0) + (base ? 1 : 0) > 2) throw new HttpError(400, "Fuse it combines two designs at a time.");
  const powerUps = Array.from(new Set(body.powerUps)).filter((p) => (p === "twist" ? !!body.twist : true));
  // Selecting several directions IS a combination: record it honestly as Fuse it.
  if (!base && conceptIds.length > 1 && !powerUps.includes("fuse")) powerUps.unshift("fuse");
  if (powerUps.includes("fuse") && conceptIds.length + (body.ownDirection ? 1 : 0) + (base ? 1 : 0) < 2) {
    throw new HttpError(400, "Fuse it needs two or more concepts (or a concept plus your own direction).");
  }
  if (body.twist && !powerUps.includes("twist")) powerUps.push("twist");
  return {
    conceptSetId: set.id,
    conceptIds,
    baseDevelopmentId: base?.id ?? null,
    powerUps,
    twist: body.twist,
    borrowDomain: powerUps.includes("borrow") ? body.borrowDomain : "",
    ownDirection: body.ownDirection,
  };
}

function cachedAction(data: ProjectData, v2in: V2State, body: StudioRequest): ProjectData | null {
  const v2 = structuredClone(v2in);
  if (body.action === "spark" && v2.spark) {
    v2.round = "spark";
    return withV2(data, v2);
  }
  if (body.action === "concepts") {
    const ings = sanitiseIngredients(v2, body.ingredients);
    const hit = v2.conceptSets.find((c) => c.signature === ingredientSignature(ings));
    if (!hit) return null;
    v2.activeConceptSetId = hit.id;
    v2.round = "remix";
    log(v2, { kind: "restore", label: "Reused concepts for the same ingredients (no AI call)", actor: "human" });
    return withV2(data, v2);
  }
  if (body.action === "develop") {
    const sig = developSignature(developInputs(v2, body));
    const hit = v2.developments.find((d) => d.signature === sig);
    if (!hit) return null;
    v2.activeDevelopmentId = hit.id;
    v2.round = "remix";
    log(v2, { kind: "restore", label: `Reused “${hit.name}” (no AI call)`, actor: "human" });
    return withV2(data, v2);
  }
  if (body.action === "evaluate") {
    const d = activeDev(v2);
    if (d && evalFor(v2, d.id)) {
      v2.round = "build";
      return withV2(data, v2);
    }
  }
  if (body.action === "refine") {
    const d = activeDev(v2);
    const text = refinementText(v2, body);
    const hit = d && v2.developments.find((x) => x.refinedFrom?.developmentId === d.id && x.refinedFrom.refinement === text);
    if (hit) {
      v2.activeDevelopmentId = hit.id;
      v2.round = "build";
      return withV2(data, v2);
    }
  }
  return null;
}

function refinementText(v2: V2State, body: Extract<StudioRequest, { action: "refine" }>) {
  if (body.ownSolution) return body.ownSolution;
  const r = evalFor(v2, v2.activeDevelopmentId)?.refinements.find((x) => x.id === body.refinementId);
  if (!r) throw new HttpError(400, "Choose a refinement or write your own solution.");
  return `${r.title} — ${r.description}`;
}

/* -------------------------------- AI actions -------------------------------- */

function forModel(d: Development): ConceptForModel {
  const s = effectiveScale(d);
  return {
    name: d.name,
    proposition: d.proposition,
    diagram: d.diagram,
    board: boardOf(d),
    dna: d.dna,
    ...s,
    humanScaleEdits: Object.entries(d.scaleEdits).map(([k, v]) => `${k}: ${v}`),
    transformations: d.transformations,
    emergentValue: d.emergentValue,
  };
}

function tidyDevelopment(d: DevelopmentOut): DevelopmentOut {
  return {
    ...d,
    botLine: words(d.botLine, 16),
    name: words(d.name, 7),
    proposition: words(d.proposition, 18),
    change: words(d.change, 30),
    dna: d.dna.map((x) => words(x, 4)).slice(0, 6),
    micro: words(d.micro, 18),
    meso: words(d.meso, 18),
    macro: words(d.macro, 18),
    transformations: d.transformations.map((x) => words(x, 28)).slice(0, 3),
    emergentValue: words(d.emergentValue, 20),
  };
}

function storeEvaluation(
  devId: string,
  out: Omit<EvaluationOut, "novelty">,
  novelty: Evaluation2["novelty"],
  mock: boolean,
): Evaluation2 {
  return {
    ...out,
    botLine: words(out.botLine, 16),
    challenge: words(out.challenge, 36),
    strongestFeature: words(out.strongestFeature, 20),
    developmentId: devId,
    refinements: out.refinements.slice(0, 3).map((r, i) => ({ id: `${devId}-r${i + 1}`, title: words(r.title, 6), description: words(r.description, 22) })),
    novelty,
    mock,
    at: now(),
  };
}

async function siteImages(data: ProjectData): Promise<ReferenceImage[]> {
  const out: ReferenceImage[] = [];
  // Every site reference the architect uploaded (vision input for SPARK's site reading); at most 6.
  for (const a of siteRefs(data.uploads).slice(0, 6)) {
    const bytes = await stores().assets.getBytes(a.key);
    if (bytes) out.push({ label: a.label, bytes, contentType: a.contentType });
  }
  return out;
}

/** A few random lenses per SPARK call so far-domain exploration varies between sessions (no extra cost). */
const LENSES = [
  "textiles and tailoring", "aviation", "medicine and anatomy", "music and acoustics", "sport and play", "agriculture", "board and video games",
  "ocean ecology", "insect societies", "astronomy", "cartography", "cooking and kitchens", "rituals and festivals", "logistics and ports",
  "geology", "botany", "film and theatre craft", "cryptography", "weather systems", "migration", "markets and trade", "childhood",
  "hospitality", "sailing", "archives and libraries", "mathematics", "dance", "fungal networks", "rivers and deltas", "tools and craft",
  "transport networks", "materials science", "folklore", "photography", "sleep and circadian rhythm", "local crafts of the site's region",
];
function explorationLenses() {
  const pool = [...LENSES];
  const out: string[] = [];
  while (out.length < 4 && pool.length) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  return out;
}

/** Ingredient names from the owner's recent projects, so new sessions don't repeat them by habit. */
async function recentIngredients(session: Session) {
  const recs = await stores().projects.listSaved(session.owner).catch(() => []);
  // Live projects only: Demo builds hold the pre-written library (Opera House, Octopus…), which must never prime a Live brief.
  const names = recs
    .filter((r) => r.data.v2?.mode === "live" && r.data.v2.spark && !r.data.v2.spark.mock)
    .slice(0, 6)
    .flatMap((r) => r.data.v2!.spark!.inspirations.map((i) => i.name));
  return Array.from(new Set(names)).slice(0, 30);
}

/**
 * Demo replay: attach the saved run's sketch for a new version in the same request, so the page shows it
 * at once instead of "BOT is sketching…" while it asks for it separately. Copied inside storage; no AI.
 * On any problem the page still asks for the sketch the usual way.
 */
async function attachReplaySketch(projectId: string, v2: NonNullable<ProjectData["v2"]>, devId: string, buildingType?: string) {
  try {
    const js = (await loadJourneys(!!v2.demoJourney)).filter((j) => !v2.demoJourney || j.slot === v2.demoJourney);
    const found = js.length ? journeySketch(js, v2, devId, buildingType) : null;
    if (!found?.asset) return;
    const key = newAssetKey(projectId, `sketch-${devId}`, found.asset.contentType);
    await stores().assets.copy(found.asset.key, key);
    v2.sketches = { ...(v2.sketches ?? {}), [devId]: { status: "ready", source: "demo", asset: { ...found.asset, key, createdAt: now() }, mock: true, at: now() } };
  } catch {
    /* fall back to the separate sketch request */
  }
}

async function aiAction(_session: Session, data: ProjectData, body: StudioRequest, projectId: string): Promise<ProjectData> {
  const v2 = data.v2!;
  const provider = await resolveProvider(v2.mode, v2.demoJourney);
  const mock = provider.mode === "demo";
  const call = (kind: string) => v2.aiCalls.push({ kind, at: now(), mock });
  const site = data.siteAnalysis;

  switch (body.action) {
    case "spark": {
      // Call 1: contextual inspirations (+ one-time vision site reading when images exist).
      const out = await provider.spark({ brief: data.brief, images: await siteImages(data), lenses: explorationLenses(), recent: mock ? [] : await recentIngredients(_session) });
      call("spark");
      const toIng = (x: (typeof out.inspirations)[number], i: number, p: string): Ingredient => ({
        id: `${p}${i + 1}`,
        name: words(x.name, 5),
        principle: words(x.principle, 14),
        icon: x.icon,
        distance: x.distance,
        origin: "ai",
        ...(x.means ? { means: words(x.means, 30) } : {}),
        ...(x.adds ? { adds: words(x.adds, 14) } : {}),
        ...(x.source ? { source: words(x.source, 6) } : {}),
      });
      v2.spark = {
        ...out,
        botLine: words(out.botLine, 16),
        inspirations: out.inspirations.map((x, i) => toIng(x, i, "s")),
        alternates: out.alternates.map((x, i) => toIng(x, i, "a")),
        wildcards: (out.wildcards ?? []).map((x, i) => toIng(x, i, "w")),
        mock,
        at: now(),
      };
      if (out.siteReading) {
        data.siteAnalysis = out.siteReading;
        data.siteAnalysisMock = mock;
      }
      v2.round = "spark";
      log(v2, { kind: "spark", label: "BOT offered inspiration ingredients", actor: "ai", aiCall: true });
      return data;
    }
    case "concepts": {
      // Call 2: three genuinely different concept directions from the Blender.
      const ingredients = sanitiseIngredients(v2, body.ingredients);
      const out = await provider.concepts({ brief: data.brief, site, ingredients });
      call("concepts");
      const setId = id("k");
      const concepts: ConceptOption[] = out.concepts.slice(0, 3).map((c, i) => ({
        ...c,
        id: `${setId}-${i + 1}`,
        name: words(c.name, 7),
        idea: words(c.idea, 16),
        how: words(c.how, 30),
        tags: c.tags.slice(0, 4),
      }));
      v2.conceptSets.push({ id: setId, signature: ingredientSignature(ingredients), ingredients, botLine: words(out.botLine, 16), concepts, mock, at: now() });
      v2.activeConceptSetId = setId;
      v2.activeDevelopmentId = null;
      v2.readyToConfirmId = null;
      v2.round = "remix";
      log(v2, { kind: "blend", label: `Blended ${ingredients.map((i) => i.name).join(" + ")}`, actor: "human" });
      log(v2, { kind: "concepts", label: `BOT proposed ${concepts.map((c) => c.name).join(", ")}`, actor: "ai", aiCall: true, mechanisms: ["Analogical Thinking", "Creative Blending"] });
      return data;
    }
    case "develop": {
      // Call 3: remix with power-ups + micro/meso/macro scale-up in one coherent step.
      const inputs = developInputs(v2, body);
      const set = v2.conceptSets.find((c) => c.id === inputs.conceptSetId)!;
      const base = inputs.baseDevelopmentId ? v2.developments.find((d) => d.id === inputs.baseDevelopmentId)! : null;
      const selected = set.concepts.filter((c) => inputs.conceptIds.includes(c.id));
      const history = base
        ? lineage(v2, base.id).map((d) => ({ name: d.name, moves: d.refinedFrom ? [`refine: ${d.refinedFrom.refinement}`] : d.inputs.powerUps, change: d.change, mechanisms: d.mechanismsApplied.map((m) => m.mechanism) }))
        : [];
      const raw = await provider.develop({ brief: data.brief, site, ingredients: set.ingredients, selected, base: base ? forModel(base) : null, history, ...inputs });
      // Demo replay: the captured version keeps its original human inputs (twist / borrow / own concept).
      const replayIn = (raw as { replayInputs?: Pick<typeof inputs, "twist" | "borrowDomain" | "ownDirection"> }).replayInputs;
      if (replayIn) Object.assign(inputs, replayIn);
      const { replayInputs: _ri, ...clean } = raw as typeof raw & { replayInputs?: unknown };
      void _ri;
      const out = tidyDevelopment(clean);
      call("develop");
      const dev: Development = { ...out, id: id("d"), signature: developSignature(inputs), inputs, scaleEdits: {}, refinedFrom: null, mock, at: now() };
      v2.developments.push(dev);
      if (provider.replay) await attachReplaySketch(projectId, v2, dev.id, data.brief.buildingType);
      v2.activeDevelopmentId = dev.id;
      v2.readyToConfirmId = null;
      v2.round = "remix";
      log(v2, {
        kind: "develop",
        label: `${inputs.powerUps.length ? `Applied ${inputs.powerUps.join(" + ")} → ` : "Developed → "}“${dev.name}”`,
        actor: "joint",
        aiCall: true,
        mechanisms: dev.mechanismsApplied.map((m) => m.mechanism),
      });
      return data;
    }
    case "evaluate": {
      // Call 4: indicative review + novelty/fit + package preparation (reused at confirmation).
      const dev = activeDev(v2);
      if (!dev) throw new HttpError(409, "Develop a concept in REMIX first.");
      const set = v2.conceptSets.find((c) => c.id === dev.inputs.conceptSetId)!;
      const webSearch = !mock && config.webSearch;
      const { out, retrieved, searched } = await provider.evaluate({
        brief: data.brief,
        site,
        ingredients: set.ingredients,
        concept: forModel(dev),
        humanContributions: contributions(v2, dev.id).humanIdeas.map((h) => h.text),
        webSearch,
      });
      call("evaluate");
      const precedents = verifyPrecedentList(out.novelty.precedents, retrieved, (!mock || !!provider.replay) && searched);
      v2.evaluations = v2.evaluations.filter((e) => e.developmentId !== dev.id);
      v2.evaluations.push(
        storeEvaluation(dev.id, out, { ...out.novelty, precedents, retrieval: mock ? "demo" : searched ? "web_search" : "unavailable", reusedFrom: null }, mock),
      );
      v2.round = "build";
      log(v2, { kind: "evaluate", label: "BOT reviewed the concept", actor: "ai", aiCall: true });
      return data;
    }
    case "refine": {
      // Extra call only when the architect asks: refine + re-score; novelty research reused.
      const dev = activeDev(v2);
      const prev = evalFor(v2, dev?.id);
      if (!dev || !prev) throw new HttpError(409, "Review the concept in BUILD first.");
      const text = refinementText(v2, body);
      const origin = body.ownSolution ? "human" : "ai";
      const set = v2.conceptSets.find((c) => c.id === dev.inputs.conceptSetId)!;
      const out = await provider.refine({
        brief: data.brief,
        site,
        ingredients: set.ingredients,
        concept: forModel(dev),
        previous: { strongestFeature: prev.strongestFeature, challenge: prev.challenge },
        refinement: { text, origin },
        humanContributions: contributions(v2, dev.id).humanIdeas.map((h) => h.text),
      });
      call("refine");
      const nd: Development = {
        ...tidyDevelopment({ ...out.development }),
        id: id("d"),
        signature: `refine:${dev.id}:${text}`,
        inputs: { ...dev.inputs, baseDevelopmentId: dev.id, powerUps: [], twist: "", borrowDomain: "", ownDirection: "" },
        scaleEdits: {},
        refinedFrom: { developmentId: dev.id, refinement: text, origin },
        mock,
        at: now(),
      };
      v2.developments.push(nd);
      if (provider.replay) await attachReplaySketch(projectId, v2, nd.id, data.brief.buildingType);
      v2.evaluations.push(storeEvaluation(nd.id, out.evaluation, { ...prev.novelty, reusedFrom: prev.novelty.reusedFrom ?? dev.id }, mock));
      v2.activeDevelopmentId = nd.id;
      v2.readyToConfirmId = null;
      v2.round = "build";
      log(v2, { kind: "refine", label: `Refined: ${words(text, 10)}`, actor: origin === "human" ? "human" : "joint", aiCall: true, mechanisms: ["Creative Challenge"] });
      return data;
    }
    default:
      throw new HttpError(400, "Unknown studio action.");
  }
}

export type { ProjectRecord };
