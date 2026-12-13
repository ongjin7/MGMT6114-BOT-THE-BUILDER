import { describe, expect, it } from "vitest";
import { FORM_BOARD } from "@/lib/v2/board";
import { confirmedPackage, emptyV2 } from "@/lib/v2/logic";
import { applyCorrectionSet, CORRECTION_SETS, type CorrectionSet } from "@/lib/server/demo-corrections";
import type { ProjectData } from "@/lib/project-types";
import type { Development, Evaluation2, V2State } from "@/lib/v2/types";
import { brief } from "./fixtures";

const WRONG = "Queen Street on the east.";
const RIGHT = "Queen Street on the west.";

function project(): ProjectData {
  const v2: V2State = emptyV2("live");
  const visual = { format: "axonometric" as const, centralIdea: "sea-facing rooms", mustShow: ["a", "b"], relationships: ["r"], highlight: "h", avoid: [] as string[] };
  v2.conceptSets.push({
    id: "k1",
    signature: "x",
    ingredients: [{ id: "i1", name: "Campus cloister", principle: "p", icon: "spark", distance: "near", origin: "ai" }],
    botLine: "",
    concepts: [{ id: "k1-1", name: "Cloister Spine", idea: "", how: "", tags: [], logic: "hybrid", mechanism: "both", principle: "P", visual, diagram: { form: "stacked-stages", accent: null, mods: [] }, board: FORM_BOARD["stacked-stages"] }],
    mock: false,
    at: "t",
  });
  v2.activeConceptSetId = "k1";
  const d: Development = {
    id: "d1", signature: "s", botLine: "", name: "Verandah Cloister", proposition: "P", principle: "P", change: "C",
    transformation: { retained: [], transformed: [], introduced: [], visibleDifferences: ["x"] }, materialChange: true, visual,
    diagram: { form: "stacked-stages", accent: null, mods: [] }, board: FORM_BOARD["stacked-stages"], dna: [], micro: "mi", meso: "me", macro: "ma",
    mechanismsApplied: [{ mechanism: "Creative Blending", how: "fused" }], transformations: ["T"], emergentValue: "E",
    inputs: { conceptSetId: "k1", conceptIds: ["k1-1"], baseDevelopmentId: null, powerUps: ["break"], twist: "", borrowDomain: "", ownDirection: "" },
    scaleEdits: {}, refinedFrom: null, mock: false, at: "t",
  };
  v2.developments.push(d);
  v2.activeDevelopmentId = "d1";
  v2.readyToConfirmId = "d1";
  const ev: Evaluation2 = {
    developmentId: "d1", botLine: "", strongestFeature: "S", challenge: "C?",
    scores: { originality: { score: 4, note: "" }, interestingness: { score: 4, note: "" }, usefulness: { score: 4, note: "" }, integrativeDepth: { score: 4, note: "" }, feasibility: { score: 3, note: "" } },
    refinements: [], package: { designRationale: "R", developmentSteps: [], designSpecification: "SPEC", imagePrompts: { conceptSheet: "", day: "", night: "", rain: "" } },
    novelty: { score: 3, reasoning: "", precedents: [], fit: { verdict: "partnership", explanation: "", capabilityGaps: "", assumptions: "" }, technicalQuestions: [], retrieval: "web_search", reusedFrom: null },
    mock: false, at: "t",
  };
  v2.evaluations.push(ev);
  v2.journey.push(
    { at: "t", kind: "blend", label: "Blended", actor: "human" },
    { at: "t", kind: "concepts", label: "BOT proposed", actor: "ai", aiCall: true },
    { at: "t", kind: "keep", label: "Kept", actor: "human" },
  );
  const built = confirmedPackage(v2, "d1");
  const site = { roads: WRONG, observed: [WRONG], inferred: [], unknown: [], boundary: "b", orientation: "o", imageContextSummary: "s", neighbouringMassing: "n", openSpaceAndLandscape: "l" };
  v2.spark = { botLine: "", inspirations: [], alternates: [], siteReading: site, mock: false, at: "t" } as unknown as V2State["spark"];
  return {
    brief: { ...brief, siteDescription: WRONG },
    siteAnalysis: site,
    v2,
    concept: { conceptVersion: 1, pkg: built.pkg, evaluation: null, humanIdeas: [], decisions: ["x"], mock: false, v2: built.extras },
    corrections: [],
  } as unknown as ProjectData;
}

const SET: CorrectionSet = {
  slot: "C",
  projectIds: [],
  by: "reviewer",
  operator: { by: "Test operator", note: "selections by the operator" },
  replacements: [
    { original: WRONG, corrected: RIGHT, reason: "map" },
    { original: "not present anywhere", corrected: "x", reason: "r" },
  ],
  siteNote: { development: "Verandah Cloister", note: "Site note: inland." },
};

describe("reviewed data corrections", () => {
  it("replaces exact AI text everywhere except the architect's brief, and logs the original", () => {
    const r = applyCorrectionSet(project(), SET);
    expect(r.data.siteAnalysis!.roads).toBe(RIGHT);
    expect(r.data.siteAnalysis!.observed[0]).toBe(RIGHT);
    expect((r.data.v2!.spark as unknown as { siteReading: { roads: string } }).siteReading.roads).toBe(RIGHT);
    expect(r.data.brief.siteDescription).toBe(WRONG); // the architect's words are never rewritten
    expect(r.applied).toHaveLength(1);
    expect(r.applied[0]).toMatchObject({ original: WRONG, corrected: RIGHT, occurrences: 4 }); // roads + observed, in siteAnalysis and in the SPARK site reading
    expect(r.notFound).toHaveLength(1);
  });

  it("moves selections to the test operator without inventing architect decisions", () => {
    const r = applyCorrectionSet(project(), SET);
    const c = r.data.concept as unknown as { decisions: string[]; pkg: { creativeDevelopment: { architectSelections: string } }; v2: { contributions: { decisions: unknown[]; operatorDecisions: { text: string }[] }; operator: unknown; siteNote: string } };
    expect(c.v2.contributions.decisions).toHaveLength(0);
    expect(c.v2.contributions.operatorDecisions.map((d) => d.text).join(" ")).toContain("Selected “Cloister Spine”");
    expect(c.pkg.creativeDevelopment.architectSelections).toMatch(/^None — in this test build the selections were made by Test operator/);
    expect(c.decisions).toEqual([]);
    expect(c.v2.operator).toBeTruthy();
    expect(c.v2.siteNote).toBe("Site note: inland.");
    expect(r.data.v2!.journey.map((e) => e.actor)).toEqual(["operator", "ai", "operator"]);
  });

  it("is idempotent", () => {
    const once = applyCorrectionSet(project(), SET);
    const twice = applyCorrectionSet(once.data, SET);
    expect(twice.applied).toHaveLength(0);
    expect(twice.data.corrections).toHaveLength(1);
    expect(twice.data.siteAnalysis!.roads).toBe(RIGHT);
  });

  it("ships reviewed sets for the two test journeys only, none of which publishes anything", () => {
    expect(CORRECTION_SETS.map((s) => s.slot)).toEqual(["A", "B"]);
    for (const s of CORRECTION_SETS) for (const r of s.replacements) expect(r.original).not.toBe(r.corrected);
    expect(CORRECTION_SETS[0].replacements.some((r) => r.original.includes("west of Stamford Road"))).toBe(true);
  });
});
