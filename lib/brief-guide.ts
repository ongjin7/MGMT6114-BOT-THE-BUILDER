/**
 * Shared meaning of the Project Setup choices. The form shows these words and
 * the AI receives the same definitions, so a "5/5" means the same thing to both.
 */

export const BUILDING_TYPES = [
  "Residential condominium",
  "Landed residential",
  "Mixed-use development",
  "Commercial office",
  "Retail",
  "Hotel and hospitality",
  "Educational institution",
  "Healthcare",
  "Cultural and recreational",
] as const;

export const PRIORITY_CHIPS = [
  "Distinctive identity",
  "Community",
  "Greenery",
  "Natural ventilation",
  "Privacy",
  "Flexibility",
  "Craft and materials",
  "Wellbeing",
  "Views",
  "Sustainability",
  "Spatial efficiency",
  "Accessibility",
] as const;

export type Level = { label: string; ui: string; ai: string };

/** FUNCTION — how strongly to prioritise efficient space utilisation (never whether to meet requirements). */
export const FUNCTION_LEVELS: Record<1 | 2 | 3 | 4 | 5, Level> = {
  1: {
    label: "Form-led",
    ui: "More freedom for unconventional forms and spaces, accepting some spatial trade-offs.",
    ai: "Form-led: greater freedom to explore unconventional forms and spatial configurations (e.g. U-, X- or branching plans, generous voids, sculptural massing, unusual circulation), accepting reasonable spatial trade-offs where they create meaningful architectural value.",
  },
  2: {
    label: "Flexible",
    ui: "Creative freedom first, while still considering how space is used.",
    ai: "Flexible: allow greater creative freedom while still considering space utilisation.",
  },
  3: {
    label: "Balanced",
    ui: "Balance creativity, functional utility and efficient use of space.",
    ai: "Balanced: balance architectural creativity, functional utility and efficient space utilisation.",
  },
  4: {
    label: "Efficiency-led",
    ui: "Practical layouts and useful space, with creative expression.",
    ai: "Efficiency-led: strongly prioritise practical layouts and useful space while keeping creative architectural expression.",
  },
  5: {
    label: "Space-optimised",
    ui: "Prioritise useful space and efficient land utilisation.",
    ai: "Space-optimised: make effective use of the land, maximise useful space where appropriate, reduce wasted space, consider efficient circulation and commercially sensible configurations, and justify any significant spatial trade-off. This does NOT mean a conventional rectangular block: seek creative forms that also use space well.",
  },
};

/** AESTHETIC AMBITION — how far to push architectural expression. */
export const AESTHETIC_LEVELS: Record<1 | 2 | 3 | 4 | 5, Level> = {
  1: {
    label: "Understated",
    ui: "Elegant, subtle expression within familiar forms.",
    ai: "Understated: elegant, subtle architectural expression within relatively familiar forms — the underlying ideas can still be highly innovative.",
  },
  2: {
    label: "Restrained",
    ui: "Selective creative features, close to conventional architecture.",
    ai: "Restrained: introduce selective creative features without substantially departing from conventional architecture.",
  },
  3: {
    label: "Expressive",
    ui: "Familiar approaches with distinctive creative expression.",
    ai: "Expressive: balance familiar architectural approaches with distinctive creative expression.",
  },
  4: {
    label: "Bold",
    ui: "Distinctive architectural forms and expression.",
    ai: "Bold: explore strongly differentiated forms, identities and spatial experiences; reach further for distant analogies and blends.",
  },
  5: {
    label: "Experimental",
    ui: "Challenge convention and explore unexpected possibilities.",
    ai: "Experimental: challenge conventional architectural expression and explore unexpected, imaginative possibilities — always with a clear architectural logic, never novelty for its own sake.",
  },
};

export const levelOf = (n: number) => (Math.min(5, Math.max(1, Math.round(n || 3))) as 1 | 2 | 3 | 4 | 5);

export const REF_TYPES = [
  { key: "site_plan", label: "Site plan" },
  { key: "location_map", label: "Location map" },
  { key: "aerial", label: "Aerial image" },
  { key: "photo", label: "Site photo" },
  { key: "other", label: "Other" },
] as const;
export type RefType = (typeof REF_TYPES)[number]["key"];
export const refLabel = (t?: string | null) => REF_TYPES.find((r) => r.key === t)?.label ?? "Site reference";
