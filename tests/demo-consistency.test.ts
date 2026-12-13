import { describe, expect, it } from "vitest";
import { demoProvider } from "@/lib/server/ai/demo-provider";
import { ARCHETYPES } from "@/lib/server/ai/demo-archetypes";
import type { ConceptForModel } from "@/lib/server/ai/studio";
import type { ConceptOption, DevelopmentOut, Ingredient } from "@/lib/v2/types";
import { brief } from "./fixtures";

const ing = (name: string, origin: Ingredient["origin"] = "ai"): Ingredient => ({ id: name, name, principle: "p", icon: "spark", distance: "far", origin });
const asModel = (d: DevelopmentOut): ConceptForModel => ({ ...d, humanScaleEdits: [] });
const withId = (c: Omit<ConceptOption, "id">, i: number): ConceptOption => ({ ...c, id: `c${i}` });

describe("Demo Mode stays consistent with the architect's real choices", () => {
  it("concepts come only from the selected inspirations (Octopus does not produce vineyards)", async () => {
    const r = await demoProvider.concepts({ brief, site: null, ingredients: [ing("Octopus", "library"), ing("Mechanical Watch")] });
    const forms = r.concepts.flatMap((c) => [c.diagram.form, c.diagram.accent]).filter(Boolean);
    expect(new Set(forms)).toEqual(new Set(["branching-arms", "rotating-modules"]));
    const text = JSON.stringify(r.concepts).toLowerCase();
    for (const absent of ["vineyard", "opera", "hill town", "terrace"]) expect(text).not.toContain(absent);
    expect(r.concepts.map((c) => c.logic)).toEqual(["conventional", "hybrid", "unconventional"]);
    expect(r.concepts[1].tags).toEqual(["Octopus", "Mechanical Watch"]);
  });

  it("a developed Clockwork Palazzo stays clockwork across scale-up, review, refinement and package", async () => {
    const { concepts } = await demoProvider.concepts({ brief, site: null, ingredients: [ing("Mechanical Watch")] });
    const palazzo = withId(concepts[2], 2);
    expect(palazzo.name).toBe("Clockwork Palazzo");
    const dev = await demoProvider.develop({ brief, site: null, ingredients: [], selected: [palazzo], base: null, powerUps: ["break"], twist: "", borrowDomain: "", ownDirection: "" });
    expect(dev.name).toBe("Palazzo Unstacked");
    expect(dev.change).toBe(ARCHETYPES["rotating-modules"].breakChange);
    expect(dev.diagram).toEqual({ form: "rotating-modules", accent: null, mods: ["unstacked"] });
    const all = JSON.stringify(dev).toLowerCase();
    for (const absent of ["theatre", "garden", "harvest", "opera", "stage"]) expect(all).not.toContain(absent);
    const { out } = await demoProvider.evaluate({ brief, site: null, ingredients: [], concept: asModel(dev), humanContributions: [], webSearch: false });
    expect(out.challenge).toBe(ARCHETYPES["rotating-modules"].breakChallenge);
    expect(out.refinements.map((r) => r.title)).toEqual(ARCHETYPES["rotating-modules"].refinements.map((r) => r.title));
    expect(out.package.designSpecification).toContain("Palazzo Unstacked");
    expect(JSON.stringify(out).toLowerCase()).not.toMatch(/garden theatre|harvest|terrace/);
    const refined = await demoProvider.refine({
      brief, site: null, ingredients: [], concept: asModel(dev),
      previous: { strongestFeature: out.strongestFeature, challenge: out.challenge },
      refinement: { text: `${out.refinements[0].title} — ${out.refinements[0].description}`, origin: "ai" }, humanContributions: [],
    });
    expect(refined.development.change).toBe(ARCHETYPES["rotating-modules"].refinements[0].change);
    expect(refined.development.diagram.mods).toContain("refined");
    expect(refined.evaluation.challenge).toBe(ARCHETYPES["rotating-modules"].nextChallenge);
  });

  it("one inspiration still gives three concepts that are not all led by the same idea", async () => {
    const { concepts } = await demoProvider.concepts({ brief, site: null, ingredients: [ing("Italian Hill Town")] });
    expect(concepts[1].diagram.form).not.toBe(concepts[0].diagram.form);
    expect(concepts[1].tags[0]).toMatch(/\(BOT\)$/);
    expect(concepts.filter((c) => c.diagram.form === concepts[0].diagram.form)).toHaveLength(2); // at most two led by the one chosen idea
  });

  it("feasibility follows the rubric: needing engineering input is not a low score", async () => {
    const { concepts } = await demoProvider.concepts({ brief, site: null, ingredients: [ing("Octopus", "library")] });
    const dev = await demoProvider.develop({ brief, site: null, ingredients: [], selected: [withId(concepts[2], 2)], base: null, powerUps: ["wild"], twist: "", borrowDomain: "", ownDirection: "" });
    const { out } = await demoProvider.evaluate({ brief, site: null, ingredients: [], concept: asModel(dev), humanContributions: [], webSearch: false });
    expect(out.scores.feasibility.score).toBeGreaterThanOrEqual(3);
    expect(out.scores.feasibility.note).toMatch(/plausible|develop/i);
  });

  it("Fuse it genuinely integrates both selected concepts", async () => {
    const { concepts } = await demoProvider.concepts({ brief, site: null, ingredients: [ing("Opera House"), ing("Vineyard")] });
    const [a, , c] = concepts.map(withId);
    const dev = await demoProvider.develop({ brief, site: null, ingredients: [], selected: [a, c], base: null, powerUps: ["fuse"], twist: "", borrowDomain: "", ownDirection: "" });
    expect(dev.diagram.form).toBe(a.diagram.form);
    expect(dev.diagram.accent).toBe(c.diagram.form);
    expect(dev.mechanismsApplied[0].mechanism).toBe("Creative Blending");
    expect(dev.change).toContain(ARCHETYPES[c.diagram.form].motif);
  });

  it("free text it cannot interpret is recorded honestly, never faked", async () => {
    const { concepts } = await demoProvider.concepts({ brief, site: null, ingredients: [ing("a building that breathes", "human")] });
    expect(concepts).toHaveLength(3);
    const dev = await demoProvider.develop({ brief, site: null, ingredients: [], selected: [withId(concepts[0], 0)], base: null, powerUps: ["twist"], twist: "float it on water", borrowDomain: "", ownDirection: "" });
    expect(dev.transformations.join(" ")).toMatch(/recorded — Live AI integrates it/);
    expect(dev.diagram.mods).toContain("twisted");
  });

  it("demo never passes off a stand-in drawing as an architectural visualisation", async () => {
    const spec = { form: "rotating-modules", accent: null, mods: ["unstacked"] } as const;
    await expect(
      demoProvider.image({ kind: "concept_sheet", prompt: "", references: [], conceptName: "Palazzo Unstacked", spec: { ...spec, mods: [...spec.mods] }, proposition: "Spaces adapt", scale: { micro: "m1", meso: "m2", macro: "m3" } }),
    ).rejects.toMatchObject({ status: 422, code: "demo_preview" });
  });

});
