import { describe, expect, it } from "vitest";
import { editPrompt, singlePrompt } from "@/lib/server/ai/sketch-prompts";
import { brief } from "./fixtures";

const subject = (name: string) => ({
  name,
  principle: `${name} principle`,
  idea: `${name} idea`,
  visual: { format: "axonometric" as const, centralIdea: `${name} central idea`, mustShow: ["a", "b"], relationships: ["r"], highlight: "h", avoid: [] as string[] },
});

describe("REMIX sketch prompts — one full-size drawing per concept", () => {
  it("asks for a single landscape 3:2 building, never a multi-panel sheet", () => {
    const p = singlePrompt(brief, subject("Cloister Spine"), null, { index: 0, siblings: ["Verandah Weave", "Hillside Commons"] });
    expect(p).toMatch(/landscape \(3:2\)/);
    expect(p).not.toMatch(/THREE equal-width|panel/i);
    expect(p).toContain("Cloister Spine idea");
  });
  it("keeps the three drawings consistent in style but different in architecture", () => {
    const p = singlePrompt(brief, subject("Cloister Spine"), null, { index: 1, siblings: ["Verandah Weave", "Hillside Commons"] });
    expect(p).toMatch(/identical drawing style/);
    expect(p).toMatch(/Only the architecture differs/);
    expect(p).toContain("“Verandah Weave” and “Hillside Commons” — do not draw them");
    expect(p).toContain("warm coral"); // each concept keeps its own accent colour
  });
  it("asks every exploration and transformation sketch to explain the architecture", () => {
    for (const p of [
      singlePrompt(brief, subject("A")),
      editPrompt(brief, subject("B"), { retained: [], transformed: ["x"], introduced: [], visibleDifferences: ["y"] }, ["the sketch of A"]),
    ]) {
      expect(p).toMatch(/massing/);
      expect(p).toMatch(/private homes\/rooms and shared spaces/);
      expect(p).toMatch(/landscap/);
    }
  });
});
