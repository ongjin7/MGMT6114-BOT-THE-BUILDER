import { describe, expect, it } from "vitest";
import { ingredientKey, journeyProvider, playJourney, type Journey } from "@/lib/server/demo-journeys";
import { SAMPLE_BRIEFS } from "@/lib/example-brief";

const j = (slot: "A" | "B" | "C", buildingType: string) => ({ slot, key: `key-${slot}`, record: { data: { brief: { buildingType } } } }) as unknown as Journey;
const JS = [j("A", "Residential condominium"), j("B", "Luxury resort hotel"), j("C", "Mixed-use development")];
const pick = (t: string) => playJourney(JS, [{ name: "Something" }, { name: "Else" }], t)?.slot;

describe("free-play Demo routing follows the brief's building type", () => {
  it("each sample brief plays its own journey", () => {
    const bySample = Object.fromEntries(SAMPLE_BRIEFS.map((s) => [s.id, pick(s.brief.buildingType)]));
    expect(bySample).toEqual({ lkcsb: "A", tidal: "B", garden: "C" });
  });
  it("mixed-use briefs go to the mixed-use journey; others keep their family", () => {
    expect(pick("Mixed-use development")).toBe("C");
    expect(pick("Mixed use tower")).toBe("C");
    expect(pick("Boutique hotel")).toBe("B");
    expect(pick("Landed residential")).toBe("A");
  });
  it("three sample briefs, the new one copied from the Live run", () => {
    const g = SAMPLE_BRIEFS.find((s) => s.id === "garden")!.brief;
    expect(SAMPLE_BRIEFS).toHaveLength(3);
    expect(g.location).toBe("Jurong East");
    expect(g.aestheticLevel).toBe("5");
  });
});

describe("free-play Demo SPARK opens with the matching run's ingredients", () => {
  const ing = (name: string, distance: "near" | "middle" | "far") => ({ id: name, name, principle: name, icon: "spark", distance, origin: "ai" });
  const jj = (slot: "A" | "B" | "C", buildingType: string, names: string[]) =>
    ({
      slot,
      key: `key-${slot}`,
      record: { data: { brief: { buildingType } } },
      set: { ingredients: [] },
      v2: { spark: { inspirations: names.map((n, i) => ing(n, (["near", "middle", "far"] as const)[i % 3])), alternates: [], wildcards: [] } },
    }) as unknown as Journey;
  const all = [
    jj("A", "Residential condominium", ["Home A1", "Home A2", "Home A3", "Home A4", "Home A5", "Home A6"]),
    jj("B", "Luxury resort hotel", ["Hotel B1", "Hotel B2", "Hotel B3", "Hotel B4", "Hotel B5", "Hotel B6"]),
    jj("C", "Mixed-use development", ["Mixed C1", "Mixed C2", "Mixed C3", "Mixed C4", "Mixed C5", "Mixed C6"]),
  ];
  it.each([
    ["Residential condominium", /^Home/],
    ["Luxury resort hotel", /^Hotel/],
    ["Mixed-use development", /^Mixed/],
  ])("%s", async (buildingType, re) => {
    const out = await journeyProvider(all).spark({ brief: { buildingType } } as never);
    expect(out.inspirations).toHaveLength(6);
    expect(out.inspirations.every((i) => re.test(i.name))).toBe(true);
    expect(out.alternates.length).toBe(12); // the other runs' ideas stay reachable through Shuffle
  });
});

describe("free-play Demo refinements end on the saved refined design", () => {
  const ev = (developmentId: string) => ({ developmentId, novelty: { retrieval: "demo", reusedFrom: null, precedents: [] }, refinements: [], scores: {}, strongestFeature: "", challenge: "" });
  const dev = (id: string, name: string, refinedFrom: { developmentId: string; refinement: string } | null = null) =>
    ({ id, name, inputs: { conceptSetId: "s", conceptIds: [], powerUps: [], baseDevelopmentId: refinedFrom?.developmentId ?? null }, refinedFrom: refinedFrom && { ...refinedFrom, origin: "ai" } });
  const j = {
    slot: "C",
    key: ingredientKey([{ name: "Garden Spine" }]),
    record: { data: { brief: { buildingType: "Mixed-use development" } } },
    set: { ingredients: [{ name: "Garden Spine" }] },
    v2: {
      developments: [dev("d1", "Water Court Exchange"), dev("d2", "Layered Water Court", { developmentId: "d1", refinement: "Layer Public Routes — keep retail low" })],
      evaluations: [ev("d1"), ev("d2")],
    },
  } as unknown as Journey;
  const task = (text: string) => ({ brief: { buildingType: "Mixed-use development" }, ingredients: [{ name: "Garden Spine" }], concept: { name: "Water Court Exchange" }, refinement: { text, origin: "ai" } }) as never;
  it("an uncaptured refinement still reaches the refined version in free play", async () => {
    const out = await journeyProvider([j]).refine(task("Set Back Quiet Wings — something else"));
    expect(out.development.name).toBe("Layered Water Court");
  });
  it("a guided journey still asks for the run's own refinement", async () => {
    await expect(journeyProvider([j], "C").refine(task("Set Back Quiet Wings — something else"))).rejects.toThrow(/isn't captured/);
  });
});

describe("healthcare briefs play the healthcare journey", () => {
  const JS4 = [j("A", "Residential condominium"), j("B", "Luxury resort hotel"), j("C", "Mixed-use development"), { slot: "D", key: "key-D", record: { data: { brief: { buildingType: "Healthcare" } } } } as unknown as Journey];
  const pick4 = (t: string) => playJourney(JS4, [{ name: "Something" }, { name: "Else" }], t)?.slot;
  it("healthcare, hospital and clinic go to D; hospitality stays with the hotel", () => {
    expect(pick4("Healthcare")).toBe("D");
    expect(pick4("Community hospital")).toBe("D");
    expect(pick4("Polyclinic")).toBe("D");
    expect(pick4("Hotel and hospitality")).toBe("B");
  });
});
