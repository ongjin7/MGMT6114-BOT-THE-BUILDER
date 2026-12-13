/**
 * Creative direction boards — the structured visual vocabulary of REMIX.
 *
 * The AI (Live) or the demo library (Demo) only ever returns *references* to
 * these keys; the frontend composes them into a moodboard. Both modes
 * therefore share one asset library, one layout system and one look.
 *
 * Every asset is drawn in-house (SVG/CSS) and stored with the app, so there are
 * no third-party image licences involved.
 */
import { z } from "zod";
import type { DiagramForm, DiagramSpec } from "../diagrams";

export const MATERIALS = [
  "timber", "terracotta", "travertine", "terrazzo", "concrete", "brick", "glass",
  "planting", "water", "copper", "metal-mesh", "rattan", "stone", "bamboo",
] as const;
export type MaterialKey = (typeof MATERIALS)[number];

export const EXPERIENCES = [
  "gathering", "retreat", "play", "performance", "harvest", "wellness", "wander", "making", "dining", "viewing",
] as const;
export type ExperienceKey = (typeof EXPERIENCES)[number];

export const ENVIRONMENTS = ["shade", "breeze", "rain", "daylight", "cooling", "greenery", "night-glow", "sun-path"] as const;
export type EnvironmentKey = (typeof ENVIRONMENTS)[number];

export const MATERIAL_LABEL: Record<MaterialKey, string> = {
  timber: "Warm timber", terracotta: "Terracotta", travertine: "Travertine", terrazzo: "Terrazzo", concrete: "Board concrete",
  brick: "Brick", glass: "Glass", planting: "Planting", water: "Water", copper: "Copper", "metal-mesh": "Metal mesh",
  rattan: "Woven rattan", stone: "Natural stone", bamboo: "Bamboo",
};
export const EXPERIENCE_LABEL: Record<ExperienceKey, string> = {
  gathering: "Gathering", retreat: "Quiet retreat", play: "Play", performance: "Performance", harvest: "Growing & harvest",
  wellness: "Wellbeing", wander: "Wandering", making: "Making", dining: "Dining together", viewing: "Taking in the view",
};
export const ENVIRONMENT_LABEL: Record<EnvironmentKey, string> = {
  shade: "Deep shade", breeze: "Cross-breeze", rain: "Rain capture", daylight: "Filtered daylight", cooling: "Evaporative cooling",
  greenery: "Biophilic green", "night-glow": "Night glow", "sun-path": "Sun path",
};

/** The spatial principle drawn on each board comes from the concept's own form. */
export const PRINCIPLE_LABEL: Record<DiagramForm, string> = {
  "stacked-stages": "Tiered stages",
  "stepped-terraces": "Cascading terraces",
  "cellular-cluster": "Cellular cluster",
  "rotating-modules": "Pivoting parts",
  "branching-arms": "Branching reach",
  "vertical-village": "Streets in the sky",
  "perforated-volume": "Breathing voids",
  "woven-bands": "Interlacing layers",
  "sky-bridges": "Linked routes",
};

/** What the AI returns for each concept (Live) — the demo library uses the same shape. */
export const boardSchema = z.object({
  materials: z.array(z.enum(MATERIALS)).min(2).max(3).describe("2–3 materials that genuinely express this concept"),
  experience: z.enum(EXPERIENCES).describe("The human experience this concept is about"),
  environment: z.enum(ENVIRONMENTS).describe("The environmental condition it works with"),
});
export type BoardRefs = z.infer<typeof boardSchema>;

/**
 * Graceful fallback for concepts saved before boards existed: derived only
 * from the concept's own form, never from unrelated assets.
 */
export const FORM_BOARD: Record<DiagramForm, BoardRefs> = {
  "stacked-stages": { materials: ["travertine", "timber", "planting"], experience: "performance", environment: "night-glow" },
  "stepped-terraces": { materials: ["terracotta", "planting", "stone"], experience: "harvest", environment: "sun-path" },
  "cellular-cluster": { materials: ["timber", "terrazzo", "planting"], experience: "gathering", environment: "daylight" },
  "rotating-modules": { materials: ["copper", "timber", "glass"], experience: "retreat", environment: "shade" },
  "branching-arms": { materials: ["concrete", "glass", "planting"], experience: "viewing", environment: "breeze" },
  "vertical-village": { materials: ["terracotta", "stone", "planting"], experience: "dining", environment: "shade" },
  "perforated-volume": { materials: ["concrete", "planting", "water"], experience: "wellness", environment: "breeze" },
  "woven-bands": { materials: ["rattan", "timber", "metal-mesh"], experience: "making", environment: "daylight" },
  "sky-bridges": { materials: ["metal-mesh", "glass", "planting"], experience: "wander", environment: "sun-path" },
};

export const boardOf = (x: { board?: BoardRefs | null; diagram: DiagramSpec }): BoardRefs => x.board ?? FORM_BOARD[x.diagram.form];

/** What changed between two boards — drives the highlights in the reveal. */
export function boardDiff(before: BoardRefs | null, after: BoardRefs) {
  return {
    materials: new Set(after.materials.filter((m) => !before?.materials.includes(m))),
    experience: !!before && before.experience !== after.experience,
    environment: !!before && before.environment !== after.environment,
  };
}
