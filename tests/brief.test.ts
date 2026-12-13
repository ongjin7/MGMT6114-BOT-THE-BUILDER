import { describe, expect, it } from "vitest";
import { briefSchema } from "@/lib/schemas";
import { briefData } from "@/lib/server/ai/studio";
import { brief } from "./fixtures";

const minimal = { buildingType: "Community library", userRequirements: "Students and older residents", components: "Reading rooms, maker space" };

describe("project brief", () => {
  it("needs only building type, users and key spaces", () => {
    const r = briefSchema.safeParse(minimal);
    expect(r.success).toBe(true);
    expect(r.success && r.data.functionalLevel).toBe(3);
    expect(r.success && r.data.aestheticLevel).toBe(3);
    expect(r.success && r.data.storeys).toBe(null);
  });
  it("rejects a brief missing a required field", () => {
    const r = briefSchema.safeParse({ ...minimal, components: "" });
    expect(r.success).toBe(false);
  });
  it("accepts any location, not only Singapore postal codes", () => {
    expect(briefSchema.safeParse({ ...minimal, location: "Shoreditch, London" }).success).toBe(true);
  });
  it("still reads an older saved brief", () => {
    expect(briefSchema.safeParse(brief).success).toBe(true);
  });
  it("gives the AI confirmed, preferred and unknown layers", () => {
    const d = briefData(briefSchema.parse({ ...minimal, functionalLevel: 5, aestheticLevel: 5 }), null);
    expect(d.confirmed_requirements.key_spaces_and_requirements).toBe("Reading rooms, maker space");
    expect(d.creative_preferences.function.level).toBe("Space-optimised");
    expect(d.creative_preferences.aesthetic_ambition.level).toBe("Experimental");
    expect(d.unknown_parameters).toEqual(expect.arrayContaining(["gross_floor_area_m2", "site_area_m2", "site_context", "location"]));
    expect(d.confirmed_requirements.known_parameters).toEqual({});
  });
  it("lists known parameters as confirmed", () => {
    const d = briefData(briefSchema.parse({ ...minimal, siteArea: "6500", storeys: "12" }), null);
    expect(d.confirmed_requirements.known_parameters).toEqual({ site_area_m2: 6500, number_of_storeys: 12 });
  });
});
