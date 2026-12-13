import type { Ingredient } from "./types";

/**
 * Curated far-domain wildcards for SURPRISE ME — drawn locally, no API call.
 * Each carries a transferable working principle so it can seed Analogical
 * Thinking (distant source domains) once BOT contextualises it in REMIX.
 */
export const WILDCARDS: Omit<Ingredient, "id" | "origin">[] = [
  { name: "Octopus", principle: "Distributed intelligence; every arm thinks for itself", icon: "octopus", distance: "far" },
  { name: "Mechanical Watch", principle: "Interdependent parts working in precise harmony", icon: "gear", distance: "far" },
  { name: "Open-World Game", principle: "Freedom to explore many routes to one goal", icon: "game", distance: "far" },
  { name: "Cruise Ship", principle: "A whole town compressed into one vessel", icon: "ship", distance: "far" },
  { name: "Old-Growth Forest", principle: "Layered canopy sharing light and resources", icon: "tree", distance: "far" },
  { name: "Iceberg", principle: "Most of the value hidden below the surface", icon: "ice", distance: "far" },
  { name: "String Quartet", principle: "Four voices, constant listening, shared tempo", icon: "music", distance: "far" },
  { name: "Coral Reef", principle: "Porous structure hosting many species at once", icon: "shell", distance: "far" },
  { name: "Lungs", principle: "Branching surfaces that breathe in and out", icon: "lungs", distance: "far" },
  { name: "Night Market", principle: "Temporary stalls turn streets into shared rooms", icon: "market", distance: "middle" },
  { name: "Weaving Loom", principle: "Simple threads interlace into strong fabric", icon: "loom", distance: "far" },
  { name: "Migrating Birds", principle: "Formation flying lets each draft off others", icon: "bird", distance: "far" },
  { name: "Lighthouse", principle: "One beacon orients a whole coastline", icon: "light", distance: "middle" },
  { name: "Tidal Pool", principle: "Ecosystems refreshed by a daily rhythm", icon: "water", distance: "far" },
  { name: "Mountain Switchback", principle: "Steep climbs made gentle by zigzagging paths", icon: "mountain", distance: "middle" },
  { name: "Jigsaw Puzzle", principle: "Unique pieces only make sense together", icon: "puzzle", distance: "far" },
  { name: "Compass", principle: "Constant orientation in a changing landscape", icon: "compass", distance: "far" },
  { name: "Seed Pod", principle: "Compact package that unfolds when conditions allow", icon: "seed", distance: "far" },
  { name: "Cloud Formation", principle: "Shapes that shift with weather yet stay coherent", icon: "cloud", distance: "far" },
  { name: "Sundial", principle: "Time made visible through moving shadow", icon: "sun", distance: "far" },
  { name: "Suspension Bridge", principle: "Tension and compression balanced in plain sight", icon: "bridge", distance: "middle" },
  { name: "Library Card Catalogue", principle: "Thousands of drawers, one findable order", icon: "book", distance: "middle" },
  { name: "Beehive", principle: "Repeating cells forming an interconnected community", icon: "hive", distance: "middle" },
  { name: "Lantern Festival", principle: "Many small lights create one shared spectacle", icon: "light", distance: "middle" },
];

let counter = 0;
/** Draws a random wildcard not already on the board. Pure client-side. */
export function drawWildcard(exclude: string[], rand: () => number = Math.random): Ingredient | null {
  const ex = new Set(exclude.map((x) => x.toLowerCase()));
  const pool = WILDCARDS.filter((w) => !ex.has(w.name.toLowerCase()));
  if (!pool.length) return null;
  const w = pool[Math.floor(rand() * pool.length)];
  return { ...w, id: `wild-${Date.now().toString(36)}-${counter++}`, origin: "library" };
}
