/**
 * Pure V2 studio logic (no I/O; unit tested): cache signatures, Design DNA,
 * human–AI contribution tracking, creative journey and the confirmed package.
 */
import type { ConceptPackage } from "../schemas";
import type { DiagramSpec } from "../diagrams";
import { POWER_UPS } from "./types";
import type {
  VisualBrief,
  ConceptOption,
  ConceptSet,
  DevelopInputs,
  Development,
  Evaluation2,
  Ingredient,
  Origin,
  V2State,
} from "./types";

export class StudioError extends Error {}

export function emptyV2(mode: "demo" | "live"): V2State {
  return {
    version: 2,
    mode,
    round: "spark",
    spark: null,
    conceptSets: [],
    activeConceptSetId: null,
    developments: [],
    activeDevelopmentId: null,
    evaluations: [],
    readyToConfirmId: null,
    journey: [],
    aiCalls: [],
  };
}

/** Trim model text to a word budget (belt and braces on top of schema guidance). */
export function words(text: string, max: number) {
  const w = text.trim().split(/\s+/);
  return w.length <= max ? text.trim() : `${w.slice(0, max).join(" ").replace(/[,;:]$/, "")}…`;
}

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

export function ingredientSignature(ings: Pick<Ingredient, "name" | "principle" | "origin">[]) {
  return ings
    .map((i) => `${i.origin}:${norm(i.name)}:${norm(i.principle)}`)
    .sort()
    .join("|");
}

export function developSignature(i: DevelopInputs) {
  return JSON.stringify([
    i.conceptSetId,
    [...i.conceptIds].sort(),
    i.baseDevelopmentId,
    [...i.powerUps].sort(),
    norm(i.twist),
    norm(i.borrowDomain),
    norm(i.ownDirection),
  ]);
}

export const activeSet = (s: V2State): ConceptSet | null => s.conceptSets.find((c) => c.id === s.activeConceptSetId) ?? null;
export const activeDev = (s: V2State): Development | null => s.developments.find((d) => d.id === s.activeDevelopmentId) ?? null;
export const evalFor = (s: V2State, devId: string | null | undefined): Evaluation2 | null =>
  (devId && s.evaluations.find((e) => e.developmentId === devId)) || null;

export function effectiveScale(d: Development) {
  return {
    micro: d.scaleEdits.micro ?? d.micro,
    meso: d.scaleEdits.meso ?? d.meso,
    macro: d.scaleEdits.macro ?? d.macro,
  };
}

/** The developments in the active development's lineage, oldest first. */
export function lineage(s: V2State, devId: string | null): Development[] {
  const out: Development[] = [];
  let cur = s.developments.find((d) => d.id === devId);
  const guard = new Set<string>();
  while (cur && !guard.has(cur.id)) {
    guard.add(cur.id);
    out.unshift(cur);
    const parentId: string | null = cur.refinedFrom?.developmentId ?? cur.inputs.baseDevelopmentId;
    cur = parentId ? s.developments.find((d) => d.id === parentId) : undefined;
  }
  return out;
}

/**
 * Design DNA item. "inspiration" = an original source from SPARK (or a domain the architect
 * borrowed); "feature" = an architectural principle or feature of the CURRENT version;
 * "decision" = the architect's own design input (twist, own direction, refinement, scale edit).
 */
export type DnaKind = "inspiration" | "feature" | "decision";
export type DnaItem = { label: string; origin: Origin; note?: string; kind?: DnaKind };

/** Kind for items saved before categories existed. */
export function dnaKind(x: DnaItem): DnaKind {
  if (x.kind) return x.kind;
  if (x.origin === "joint") return "feature";
  if (x.origin === "human" && x.note && x.note !== x.label && /twist|direction|refinement|edit/i.test(x.note)) return "decision";
  return "inspiration";
}

/** Compact Design DNA: ingredients (with origin), developed traits (joint) and human interventions. */
/** Ingredients the concept actually drew on (via its source concepts' tags); all of them before a concept exists. */
export function usedIngredients(s: V2State, devId: string | null = s.activeDevelopmentId): Ingredient[] {
  const chain = lineage(s, devId);
  const set = chain.length ? s.conceptSets.find((x) => x.id === chain[0].inputs.conceptSetId) : activeSet(s);
  if (!set) return [];
  if (!chain.length) return set.ingredients;
  const tags = new Set(set.concepts.filter((c) => chain[0].inputs.conceptIds.includes(c.id)).flatMap((c) => c.tags.map((t) => t.toLowerCase())));
  const used = set.ingredients.filter((i) => tags.has(i.name.toLowerCase()) || i.origin === "human");
  return used.length ? used : set.ingredients;
}

export function designDna(s: V2State, devId: string | null = s.activeDevelopmentId): DnaItem[] {
  const out: DnaItem[] = [];
  const dev = devId ? s.developments.find((d) => d.id === devId) : undefined;
  // Inspirations: the sources this version actually drew on (wildcards keep their own origin).
  for (const i of usedIngredients(s, devId ?? null))
    out.push({ label: i.name, origin: i.id.startsWith("w") && i.origin === "ai" ? "library" : i.origin, note: i.principle, kind: "inspiration" });
  if (dev) {
    const chain = lineage(s, dev.id);
    for (const d of chain)
      if (d.inputs.borrowDomain) out.push({ label: d.inputs.borrowDomain, origin: "human", note: "Borrowed with Borrow it", kind: "inspiration" });
    // Features: this version's own list (replaced, not accumulated, by every transformation).
    for (const t of dev.dna) out.push({ label: t, origin: "joint", kind: "feature" });
    // The architect's own design decisions along the way to this version.
    for (const d of chain) {
      if (d.inputs.twist) out.push({ label: d.inputs.twist, origin: "human", note: "My twist", kind: "decision" });
      if (d.inputs.ownDirection) out.push({ label: d.inputs.ownDirection, origin: "human", note: "Own concept", kind: "decision" });
      if (d.refinedFrom?.origin === "human") out.push({ label: d.refinedFrom.refinement, origin: "human", note: "Own refinement", kind: "decision" });
    }
    for (const [k, v] of Object.entries(dev.scaleEdits)) if (v) out.push({ label: v, origin: "human", note: `${{ micro: "Individual spaces", meso: "Shared spaces", macro: "Building form" }[k] ?? k} edit`, kind: "decision" });
  }
  const seen = new Set<string>();
  return out.filter((x) => {
    const key = `${x.kind}:${norm(x.label)}`;
    return seen.has(key) ? false : (seen.add(key), true);
  });
}

export type Contributions = {
  humanIdeas: { text: string; where: string }[]; // original human ideas only
  aiSuggestions: { text: string; where: string }[];
  joint: { text: string; where: string }[];
  decisions: { text: string; where: string }[]; // human selections & decisions (not "original ideas")
  /** Selections made by a test operator (automated test run) — never the architect's. */
  operatorDecisions?: { text: string; where: string }[];
};

/**
 * Accurate contribution tracking. Selecting an AI-generated option is a human
 * DECISION, never an original human idea. Only the architect's own words count as ideas.
 */
export function contributions(s: V2State, devId: string | null = s.activeDevelopmentId): Contributions {
  const c: Contributions = { humanIdeas: [], aiSuggestions: [], joint: [], decisions: [] };
  const chain = lineage(s, devId);
  const last = chain.at(-1);
  const set = last ? s.conceptSets.find((x) => x.id === chain[0].inputs.conceptSetId) : activeSet(s);

  for (const i of set?.ingredients ?? []) {
    if (i.origin === "human") c.humanIdeas.push({ text: `${i.name}${i.principle ? ` — ${i.principle}` : ""}`, where: "Spark · own ingredient" });
    else c.decisions.push({ text: `Chose ingredient “${i.name}” (${i.origin === "ai" ? "BOT suggestion" : "wildcard"})`, where: "Spark" });
  }
  if (s.spark) c.aiSuggestions.push({ text: `${s.spark.inspirations.length} contextual inspirations`, where: "Spark" });
  if (set) c.aiSuggestions.push({ text: `Concept directions: ${set.concepts.map((x) => x.name).join(", ")}`, where: "Remix" });

  for (const d of chain) {
    const picked = (s.conceptSets.find((x) => x.id === d.inputs.conceptSetId)?.concepts ?? []).filter((x) => d.inputs.conceptIds.includes(x.id));
    if (picked.length) c.decisions.push({ text: `Selected ${picked.map((p) => `“${p.name}”`).join(" + ")}`, where: "Remix" });
    const pu = d.inputs.powerUps.filter((p) => p !== "twist").map((p) => POWER_UPS.find((x) => x.key === p)!.label);
    if (pu.length) c.decisions.push({ text: `Applied ${pu.join(", ")}`, where: "Remix" });
    if (d.inputs.borrowDomain) c.humanIdeas.push({ text: `Borrow from: ${d.inputs.borrowDomain}`, where: "Remix · Borrow it" });
    if (d.inputs.twist) c.humanIdeas.push({ text: d.inputs.twist, where: "Remix · My twist" });
    if (d.inputs.ownDirection) c.humanIdeas.push({ text: d.inputs.ownDirection, where: "Remix · own direction" });
    if (d.refinedFrom) {
      if (d.refinedFrom.origin === "human") c.humanIdeas.push({ text: d.refinedFrom.refinement, where: "Build · own refinement" });
      else {
        c.aiSuggestions.push({ text: `Refinement: ${d.refinedFrom.refinement}`, where: "Build" });
        c.decisions.push({ text: `Accepted refinement “${d.refinedFrom.refinement}”`, where: "Build" });
      }
    }
    c.joint.push({ text: `${d.name}: ${d.proposition}`, where: d.refinedFrom ? "Build · refined" : "Remix · developed" });
    for (const [k, v] of Object.entries(d.scaleEdits)) if (v) c.humanIdeas.push({ text: `${k.toUpperCase()}: ${v}`, where: "Scale-up edit" });
  }
  if (last && s.readyToConfirmId === last.id) c.decisions.push({ text: `Kept “${last.name}” for confirmation`, where: "Build" });
  // In a test-operated build the selections were the operator's, not the architect's.
  if (s.operator) {
    // Anything typed during the rounds was typed by the operator too.
    c.operatorDecisions = [...c.humanIdeas.map((h) => ({ text: `Typed “${h.text}”`, where: h.where })), ...c.decisions];
    c.humanIdeas = [];
    c.decisions = [];
  }
  return c;
}

/** Concise chain such as: Opera House + Vineyard → Vertical Opera → Fuse it + Go wild → The Living Opera → Refined. */
export function journeyChain(s: V2State, devId: string | null = s.activeDevelopmentId): string[] {
  const chain = lineage(s, devId);
  if (!chain.length) return [];
  const set = s.conceptSets.find((x) => x.id === chain[0].inputs.conceptSetId);
  const steps: string[] = [];
  if (set) steps.push(set.ingredients.map((i) => i.name).join(" + "));
  const first = chain[0];
  const picked = (set?.concepts ?? []).filter((c: ConceptOption) => first.inputs.conceptIds.includes(c.id)).map((c) => c.name);
  if (picked.length) steps.push(picked.join(" + "));
  if (first.inputs.ownDirection) steps.push("Own direction");
  for (const d of chain) {
    const pu = d.inputs.powerUps.map((p) => POWER_UPS.find((x) => x.key === p)!.label);
    if (d.refinedFrom) steps.push(d.refinedFrom.origin === "human" ? "Own refinement" : `Refinement: ${d.refinedFrom.refinement}`);
    else if (pu.length) steps.push(pu.join(" + "));
    steps.push(d.name);
  }
  return steps;
}

/** Mechanisms that were actually applied, aggregated over the concept's lineage. */
export function mechanismsUsed(s: V2State, devId: string | null = s.activeDevelopmentId) {
  const m = new Map<string, string[]>();
  for (const d of lineage(s, devId)) for (const x of d.mechanismsApplied) m.set(x.mechanism, [...(m.get(x.mechanism) ?? []), x.how]);
  return [...m.entries()].map(([mechanism, how]) => ({ mechanism, how }));
}

/** Builds the gallery package from stored V2 state — no AI call. */
export function confirmedPackage(s: V2State, devId: string): { pkg: ConceptPackage; extras: V2ConfirmedExtras } {
  const dev = s.developments.find((d) => d.id === devId);
  const ev = evalFor(s, devId);
  if (!dev || !ev) throw new StudioError("Evaluate the concept in BUILD before confirming.");
  const c = contributions(s, devId);
  const scale = effectiveScale(dev);
  const mech = mechanismsUsed(s, devId);
  const set = s.conceptSets.find((x) => x.id === lineage(s, devId)[0].inputs.conceptSetId);
  const pkg: ConceptPackage = {
    conceptName: dev.name,
    designRationale: ev.package.designRationale,
    creativeDevelopment: {
      mechanisms: mech.map((m) => `${m.mechanism}: ${m.how.join(" ")}`).join(" · "),
      sourcePrinciples: (set?.ingredients ?? []).map((i) => `${i.name} — ${i.principle}`).join("; "),
      transformation: lineage(s, devId).flatMap((d) => d.transformations).join("; "),
      architectSelections: s.operator
        ? `None — in this test build the selections were made by ${s.operator.by}: ${(c.operatorDecisions ?? []).map((d) => d.text).join("; ")}`
        : c.decisions.map((d) => d.text).join("; ") || "None recorded",
      architectContributions: c.humanIdeas.map((h) => h.text).join("; ") || "None recorded",
      botContributions: c.aiSuggestions.map((a) => a.text).join("; "),
      wholeBuilding: scale.macro,
      unresolvedIssue: ev.challenge,
    },
    noveltyAndFit: {
      noveltyScore: ev.novelty.score,
      noveltyReasoning: ev.novelty.reasoning,
      fitWithPracticeRoute: `${ev.novelty.fit.explanation} Gaps: ${ev.novelty.fit.capabilityGaps}`,
    },
    developmentSteps: ev.package.developmentSteps,
    designSpecification: ev.package.designSpecification,
    imagePrompts: ev.package.imagePrompts,
  };
  return {
    pkg,
    extras: {
      proposition: dev.proposition,
      diagram: dev.diagram,
      developmentId: dev.id,
      ...(dev.visual ? { visual: dev.visual } : {}),
      dna: designDna(s, devId),
      scale,
      mechanisms: mech,
      transformations: lineage(s, devId).flatMap((d) => d.transformations),
      emergentValue: dev.emergentValue,
      ingredients: set?.ingredients ?? [],
      contributions: c,
      ...(dev.siteNote ? { siteNote: dev.siteNote } : {}),
      ...(dev.siteSummary ? { siteSummary: dev.siteSummary } : {}),
      ...(s.operator ? { operator: s.operator } : {}),
      journey: journeyChain(s, devId),
      story: story(s, devId),
      evaluation: ev,
    },
  };
}

export type StoryStep =
  | { kind: "ingredients"; items: Ingredient[] }
  | { kind: "concept"; label: string; diagram?: DiagramSpec; id?: string; principle?: string }
  | { kind: "power"; powers: string[] }
  | { kind: "refine"; label: string; origin: "ai" | "human" }
  | { kind: "final"; label: string; diagram: DiagramSpec; id?: string };

/** Structured creative journey for the gallery's visual narrative — only what actually happened. */
export function story(s: V2State, devId: string | null = s.activeDevelopmentId): StoryStep[] {
  const chain = lineage(s, devId);
  if (!chain.length) return [];
  const set = s.conceptSets.find((x) => x.id === chain[0].inputs.conceptSetId);
  const steps: StoryStep[] = [{ kind: "ingredients", items: usedIngredients(s, devId) }];
  const picked = (set?.concepts ?? []).filter((c) => chain[0].inputs.conceptIds.includes(c.id));
  for (const c of picked) steps.push({ kind: "concept", label: c.name, diagram: c.diagram, id: c.id, principle: c.principle });
  if (chain[0].inputs.ownDirection) steps.push({ kind: "concept", label: "Your own direction" });
  for (const d of chain) {
    if (d.refinedFrom) steps.push({ kind: "refine", label: d.refinedFrom.origin === "human" ? "Your refinement" : d.refinedFrom.refinement.split(" — ")[0], origin: d.refinedFrom.origin });
    else if (d.inputs.powerUps.length) steps.push({ kind: "power", powers: d.inputs.powerUps });
  }
  const last = chain.at(-1)!;
  steps.push({ kind: "final", label: last.name, diagram: last.diagram, id: last.id });
  return steps;
}

export type V2ConfirmedExtras = {
  story: StoryStep[];
  proposition: string;
  diagram: DiagramSpec;
  /** The approved version: its id (for its sketch) and visual brief (for the final sheet). */
  developmentId?: string;
  visual?: VisualBrief;
  dna: DnaItem[];
  scale: { micro: string; meso: string; macro: string };
  mechanisms: { mechanism: string; how: string[] }[];
  transformations: string[];
  emergentValue: string;
  ingredients: Ingredient[];
  contributions: Contributions;
  /** Where the visuals depart from the actual site (reviewer note). */
  siteNote?: string;
  siteSummary?: string;
  operator?: { by: string; note: string };
  journey: string[];
  evaluation: Evaluation2;
};
