import { FORM_BOARD } from "@/lib/v2/board";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  confirmedPackage,
  contributions,
  designDna,
  developSignature,
  emptyV2,
  ingredientSignature,
  journeyChain,
  StudioError,
  words,
} from "@/lib/v2/logic";
import { drawWildcard, WILDCARDS } from "@/lib/v2/wildcards";
import { aiModeFor } from "@/lib/server/env";
import type { Development, Evaluation2, Ingredient, V2State } from "@/lib/v2/types";

afterEach(() => vi.unstubAllEnvs());

const ing = (id: string, name: string, origin: Ingredient["origin"]): Ingredient => ({ id, name, principle: `${name} principle`, icon: "spark", distance: "far", origin });

function state(): V2State {
  const s = emptyV2("demo");
  s.conceptSets.push({
    id: "k1",
    signature: "x",
    ingredients: [ing("s1", "Opera House", "ai"), ing("own1", "a building that breathes", "human"), ing("w1", "Octopus", "library")],
    botLine: "",
    concepts: [
      { id: "k1-1", name: "Vertical Opera", idea: "", how: "", tags: ["Opera House"], logic: "hybrid", mechanism: "both", principle: "Life as performance", visual: { format: "axonometric", centralIdea: "x", mustShow: ["a", "b"], relationships: ["r"], highlight: "h", avoid: [] }, diagram: { form: "stacked-stages", accent: null, mods: [] }, board: FORM_BOARD["stacked-stages"] },
      { id: "k1-2", name: "Terraced Vineyard", idea: "", how: "", tags: [], logic: "conventional", mechanism: "blend", principle: "Productive landscapes", visual: { format: "axonometric", centralIdea: "x", mustShow: ["a", "b"], relationships: ["r"], highlight: "h", avoid: [] }, diagram: { form: "stepped-terraces", accent: null, mods: [] }, board: FORM_BOARD["stepped-terraces"] },
    ],
    mock: true,
    at: "t",
  });
  s.activeConceptSetId = "k1";
  const d1: Development = {
    id: "d1", signature: "sig", botLine: "", name: "The Living Opera", proposition: "P", principle: "Life as performance", change: "C", transformation: { retained: [], transformed: [], introduced: [], visibleDifferences: ["x"] }, materialChange: true, visual: { format: "axonometric", centralIdea: "x", mustShow: ["a", "b"], relationships: ["r"], highlight: "h", avoid: [] }, diagram: { form: "stacked-stages", accent: "stepped-terraces", mods: [] }, board: FORM_BOARD["stacked-stages"], dna: ["Theatrical", "Productive greenery"],
    micro: "mi", meso: "me", macro: "ma", mechanismsApplied: [{ mechanism: "Creative Blending", how: "fused" }], transformations: ["T1"], emergentValue: "E",
    inputs: { conceptSetId: "k1", conceptIds: ["k1-1", "k1-2"], baseDevelopmentId: null, powerUps: ["fuse", "twist"], twist: "float it on water", borrowDomain: "", ownDirection: "" },
    scaleEdits: { macro: "A hillside of stages" }, refinedFrom: null, mock: true, at: "t",
  };
  const d2: Development = {
    ...d1, id: "d2", signature: "r", inputs: { ...d1.inputs, baseDevelopmentId: "d1", powerUps: [], twist: "" }, scaleEdits: {},
    refinedFrom: { developmentId: "d1", refinement: "Repeatable terrace module", origin: "ai" },
    mechanismsApplied: [{ mechanism: "Creative Challenge", how: "refined" }],
  };
  s.developments.push(d1, d2);
  s.activeDevelopmentId = "d2";
  return s;
}

const evaluation = (devId: string): Evaluation2 => ({
  developmentId: devId, botLine: "", strongestFeature: "S", challenge: "C?",
  scores: { originality: { score: 4, note: "" }, interestingness: { score: 4, note: "" }, usefulness: { score: 4, note: "" }, integrativeDepth: { score: 4, note: "" }, feasibility: { score: 3, note: "" } },
  refinements: [], package: { designRationale: "R", developmentSteps: [], designSpecification: "SPEC", imagePrompts: { conceptSheet: "", day: "", night: "", rain: "" } },
  novelty: { score: 3, reasoning: "", precedents: [], fit: { verdict: "partnership", explanation: "", capabilityGaps: "", assumptions: "" }, technicalQuestions: [], retrieval: "demo", reusedFrom: null },
  mock: true, at: "t",
});

describe("contribution tracking", () => {
  it("counts only the architect's own words as original ideas; selections are decisions", () => {
    const c = contributions(state());
    const ideas = c.humanIdeas.map((h) => h.text).join(" | ");
    expect(ideas).toContain("a building that breathes");
    expect(ideas).toContain("float it on water");
    expect(ideas).toContain("MACRO: A hillside of stages");
    expect(ideas).not.toContain("Opera House");
    expect(ideas).not.toContain("Vertical Opera");
    expect(ideas).not.toContain("Repeatable terrace module");
    const decisions = c.decisions.map((d) => d.text).join(" | ");
    expect(decisions).toContain("Opera House");
    expect(decisions).toContain("“Vertical Opera” + “Terraced Vineyard”");
    expect(decisions).toContain("Accepted refinement");
    expect(c.joint.length).toBeGreaterThan(0);
  });
});

describe("journey, DNA and package", () => {
  it("records only what actually happened", () => {
    expect(journeyChain(state())).toEqual([
      "Opera House + a building that breathes + Octopus",
      "Vertical Opera + Terraced Vineyard",
      "Fuse it + My twist",
      "The Living Opera",
      "Refinement: Repeatable terrace module",
      "The Living Opera",
    ]);
  });
  it("Design DNA shows origins of ingredients, joint traits and human interventions", () => {
    const dna = designDna(state());
    expect(dna.find((d) => d.label === "Opera House")?.origin).toBe("ai");
    // Octopus was in the Blender but neither chosen concept used it → not part of this design's DNA.
    expect(dna.find((d) => d.label === "Octopus")).toBeUndefined();
    expect(dna.find((d) => d.label === "a building that breathes")?.origin).toBe("human");
    expect(dna.find((d) => d.label === "Theatrical")?.origin).toBe("joint");
    expect(dna.find((d) => d.label === "float it on water")?.origin).toBe("human");
  });
  it("Design DNA separates inspirations, features and the architect's decisions", () => {
    const dna = designDna(state());
    expect(dna.find((d) => d.label === "Opera House")?.kind).toBe("inspiration");
    expect(dna.find((d) => d.label === "Theatrical")?.kind).toBe("feature");
    expect(dna.find((d) => d.label === "float it on water")?.kind).toBe("decision");
    expect(dna.filter((d) => d.kind === "feature").every((d) => d.origin === "joint")).toBe(true);
  });
  it("Design DNA follows the version: restoring an earlier version restores its features", () => {
    const s = state();
    const first = s.developments[0];
    const now = designDna(s).filter((d) => d.kind === "feature").map((d) => d.label);
    const then = designDna({ ...s, activeDevelopmentId: first.id }).filter((d) => d.kind === "feature").map((d) => d.label);
    expect(then).toEqual(first.dna);
    expect(now).toEqual(s.developments.find((d) => d.id === s.activeDevelopmentId)!.dna);
  });
  it("confirmation needs a BUILD review, and then needs no AI call", () => {
    const s = state();
    expect(() => confirmedPackage(s, "d2")).toThrow(StudioError);
    s.evaluations.push(evaluation("d2"));
    const { pkg, extras } = confirmedPackage(s, "d2");
    expect(pkg.conceptName).toBe("The Living Opera");
    expect(pkg.designSpecification).toBe("SPEC");
    expect(pkg.creativeDevelopment.mechanisms).toMatch(/Creative Blending.*Creative Challenge|Creative Challenge.*Creative Blending/);
    expect(extras.scale.macro).toBe("ma"); // d2 has no edits of its own
  });
});

describe("caching keys", () => {
  it("same ingredients in any order → same signature; different origin → different", () => {
    const a = [ing("1", "Opera House", "ai"), ing("2", "Vineyard", "ai")];
    expect(ingredientSignature(a)).toBe(ingredientSignature([...a].reverse()));
    expect(ingredientSignature(a)).not.toBe(ingredientSignature([ing("1", "Opera House", "human"), a[1]]));
  });
  it("develop signature ignores order but not inputs", () => {
    const base = { conceptSetId: "k", conceptIds: ["a", "b"], baseDevelopmentId: null, powerUps: ["fuse", "wild"] as const, twist: "", borrowDomain: "", ownDirection: "" };
    expect(developSignature({ ...base, powerUps: ["fuse", "wild"] })).toBe(developSignature({ ...base, conceptIds: ["b", "a"], powerUps: ["wild", "fuse"] }));
    expect(developSignature({ ...base, powerUps: ["fuse"] })).not.toBe(developSignature({ ...base, powerUps: ["fuse", "wild"] }));
  });
});

describe("wildcards and helpers", () => {
  it("draws distant wildcards locally without repeats", () => {
    const w = drawWildcard(WILDCARDS.slice(1).map((x) => x.name), () => 0);
    expect(w?.name).toBe(WILDCARDS[0].name);
    expect(w?.origin).toBe("library");
    expect(drawWildcard(WILDCARDS.map((x) => x.name))).toBeNull();
  });
  it("trims model text to word budgets", () => {
    expect(words("one two three four", 2)).toBe("one two…");
    expect(words("short", 5)).toBe("short");
  });
});

describe("Demo / Live mode gating", () => {
  it("defaults to Demo even when a key exists; live needs the owner unlock or BOT_DEFAULT_MODE=live", () => {
    vi.stubEnv("OPENAI_API_KEY", "sk-test-not-real");
    vi.stubEnv("BOT_DEFAULT_MODE", "");
    vi.stubEnv("BOT_MOCK_MODE", "");
    expect(aiModeFor(null)).toBe("demo");
    expect(aiModeFor({ live: false })).toBe("demo");
    expect(aiModeFor({ live: true })).toBe("live");
    vi.stubEnv("BOT_DEFAULT_MODE", "live");
    expect(aiModeFor(null)).toBe("live");
  });
  it("is always Demo without a key, or when BOT_MOCK_MODE=1", () => {
    vi.stubEnv("OPENAI_API_KEY", "");
    expect(aiModeFor({ live: true })).toBe("demo");
    vi.stubEnv("OPENAI_API_KEY", "sk-test-not-real");
    vi.stubEnv("BOT_MOCK_MODE", "1");
    expect(aiModeFor({ live: true })).toBe("demo");
  });
});
