import { describe, expect, it } from "vitest";
import { DIAGRAM_FORMS } from "@/lib/diagrams";
import { shortNote, sketchSvg } from "@/lib/sketch";

describe("concept sketches", () => {
  it("draws every form in every style, deterministically", () => {
    for (const form of DIAGRAM_FORMS) {
      for (const kind of ["morph", "street", "section", "elevation"] as const) {
        const a = sketchSvg(kind, { form, accent: null, mods: [] }, { feature: "x" });
        expect(a.startsWith("<svg")).toBe(true);
        expect(sketchSvg(kind, { form, accent: null, mods: [] }, { feature: "x" })).toBe(a);
      }
    }
  });

  it("makes different concepts look different", () => {
    const seen = new Set(DIAGRAM_FORMS.map((form) => sketchSvg("street", { form, accent: null, mods: [] })));
    expect(seen.size).toBe(DIAGRAM_FORMS.length);
  });

  it("shows the transformation: an unstacked Octopus gets a second core", () => {
    const cores = (svg: string) => (svg.match(/<rect /g) ?? []).length;
    const before = sketchSvg("elevation", { form: "branching-arms", accent: null, mods: [] });
    const after = sketchSvg("elevation", { form: "branching-arms", accent: null, mods: ["unstacked"] });
    expect(cores(after)).toBeGreaterThan(cores(before));
  });

  it("escapes concept text and never cuts a note mid-word", () => {
    const svg = sketchSvg("street", { form: "sky-bridges", accent: null, mods: [] }, { feature: "<script>alert(1)</script>" });
    expect(svg).not.toContain("<script>");
    expect(shortNote("Two cores let arms reach further in more directions", 28)).toBe("Two cores let arms reach…");
  });
});
