import { describe, expect, it } from "vitest";
import { playJourney, type Journey } from "@/lib/server/demo-journeys";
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
