/**
 * BOT the Builder V2 — "Borrow. Blend. Build."
 * Client-safe types and Zod schemas for the three-round studio.
 *
 * Methodology mapping (ARCHITECT six stages → three rounds):
 *   SPARK  = 1 Human Inspiration (+ Analogical Thinking source domains, Creative Blending inputs)
 *   REMIX  = 2 Creative Exploration, 3 Creative Challenge (power-ups), 4 Joint Development & Scale-up
 *   BUILD  = 5 Evaluation & Refinement, 6 Final Confirmation
 */
import { z } from "zod";

export const ROUNDS = [
  { key: "spark", n: "01", name: "Spark", tagline: "Inspiration can come from anywhere.", stages: [1] },
  { key: "remix", n: "02", name: "Remix", tagline: "Make the ordinary extraordinary.", stages: [2, 3, 4] },
  { key: "build", n: "03", name: "Build", tagline: "Brilliant or bonkers? Let's find out.", stages: [5, 6] },
] as const;
export type RoundKey = (typeof ROUNDS)[number]["key"];

/** Fixed icon vocabulary so the model can only pick icons the UI can draw. */
export const ICONS = [
  "theatre", "leaf", "hive", "car", "hill", "gear", "wave", "tree", "music", "ship", "game", "ice",
  "octopus", "bridge", "book", "market", "bird", "light", "water", "mountain", "city", "spark", "loom",
  "shell", "cloud", "sun", "lungs", "puzzle", "compass", "seed",
] as const;
export type IconKey = (typeof ICONS)[number];

export const DISTANCES = ["near", "middle", "far"] as const;
export type Distance = (typeof DISTANCES)[number];

/** Where a creative ingredient or idea came from — the basis of contribution tracking. */
export type Origin = "human" | "ai" | "library" | "joint";

export type Ingredient = {
  id: string;
  name: string;
  principle: string; // transferable working principle, ~5–10 words
  icon: IconKey;
  distance: Distance;
  origin: Origin; // human = architect's own; ai = BOT suggestion; library = curated wildcard
};

export const POWER_UPS = [
  { key: "fuse", label: "Fuse it", mechanism: "Creative Blending", hint: "Combine selected concepts into something with emergent value." },
  { key: "borrow", label: "Borrow it", mechanism: "Analogical Thinking", hint: "Transfer a working principle from another domain." },
  { key: "wild", label: "Go wild", mechanism: "Analogical Thinking + Creative Blending", hint: "A genuinely unexpected, distant transformation." },
  { key: "break", label: "Break it", mechanism: "Creative Challenge", hint: "Challenge the most conventional, predictable feature." },
  { key: "twist", label: "My twist", mechanism: "Human contribution", hint: "Your own transformation, in a few words." },
] as const;
export type PowerUpKey = (typeof POWER_UPS)[number]["key"];

/* ----------------------------- AI output schemas ----------------------------- */
// Word limits live in descriptions (the model) and are also enforced by trimming on the server.

const ingredientOut = z.object({
  name: z.string().describe("Inspiration source, 1–3 words, e.g. 'Opera House'"),
  principle: z.string().describe("Transferable working principle, 5–10 words"),
  icon: z.enum(ICONS),
  distance: z.enum(DISTANCES).describe("Conceptual distance from architecture"),
});

export const siteReadingSchema = z.object({
  observed: z.array(z.string()).max(6),
  inferred: z.array(z.string()).max(4),
  unknown: z.array(z.string()).max(4),
  orientation: z.string(),
  boundary: z.string(),
  roads: z.string(),
  neighbouringMassing: z.string(),
  openSpaceAndLandscape: z.string(),
  imageContextSummary: z.string().describe("Compact surroundings description for image prompts, marked indicative"),
});

export const sparkSchema = z.object({
  botLine: z.string().describe("One short, playful sentence (max 14 words)"),
  inspirations: z.array(ingredientOut).length(6).describe("Mix of near, middle and far domains, responsive to the brief"),
  alternates: z.array(ingredientOut).length(6).describe("Different alternatives revealed by Shuffle"),
  siteReading: siteReadingSchema.nullable().describe("Only when site images were supplied; otherwise null"),
});
export type SparkOut = z.infer<typeof sparkSchema>;

export const conceptOptionSchema = z.object({
  name: z.string().describe("Memorable concept name, 2–4 words"),
  idea: z.string().describe("Central idea in one sentence, max 16 words"),
  how: z.string().describe("How the creative principle works architecturally, max 24 words"),
  tags: z.array(z.string()).max(4).describe("Names of the ingredients it uses"),
  logic: z.enum(["conventional", "hybrid", "unconventional"]),
  mechanism: z.enum(["analogy", "blend", "both"]),
});
export const conceptsSchema = z.object({
  botLine: z.string().describe("One short sentence (max 14 words)"),
  concepts: z.array(conceptOptionSchema).length(3),
});
export type ConceptOption = z.infer<typeof conceptOptionSchema> & { id: string };

export const developmentSchema = z.object({
  botLine: z.string().describe("One short sentence (max 14 words)"),
  name: z.string().describe("Concept name, 2–4 words"),
  proposition: z.string().describe("One-sentence creative proposition, max 22 words"),
  dna: z.array(z.string()).min(3).max(6).describe("Design DNA traits, 1–4 words each"),
  micro: z.string().describe("MICRO human experience, max 16 words"),
  meso: z.string().describe("MESO spaces and relationships, max 16 words"),
  macro: z.string().describe("MACRO whole building, massing, identity, urban context, max 18 words"),
  mechanismsApplied: z
    .array(z.object({ mechanism: z.enum(["Analogical Thinking", "Creative Blending", "Creative Challenge"]), how: z.string().describe("max 18 words") }))
    .min(1)
    .max(3),
  transformations: z.array(z.string()).max(3).describe("Meaningful architectural transformations, max 14 words each"),
  emergentValue: z.string().describe("What becomes possible through the combination, max 20 words"),
});
export type DevelopmentOut = z.infer<typeof developmentSchema>;

const score = z.object({ score: z.number().int().min(1).max(5), note: z.string().describe("max 12 words") });

export const evaluationSchema2 = z.object({
  botLine: z.string().describe("One short sentence (max 14 words)"),
  scores: z.object({
    originality: score,
    interestingness: score,
    usefulness: score,
    integrativeDepth: score,
    feasibility: score.describe("Preliminary feasibility only"),
  }),
  strongestFeature: z.string().describe("max 16 words"),
  challenge: z.string().describe("The most meaningful unresolved design issue as a question to the architect, max 30 words"),
  refinements: z
    .array(z.object({ title: z.string().describe("2–5 words"), description: z.string().describe("max 18 words") }))
    .length(3)
    .describe("Refinements that keep the concept's creative value"),
  novelty: z.object({
    score: z.number().int().min(1).max(5),
    reasoning: z.string().describe("One sentence"),
    precedents: z
      .array(
        z.object({
          name: z.string(),
          location: z.string().nullable(),
          resemblance: z.string().describe("max 14 words"),
          difference: z.string().describe("max 16 words"),
          sourceUrl: z.string().nullable().describe("Only a URL retrieved by web search in this response; else null"),
          sourceTitle: z.string().nullable(),
          confidence: z.enum(["checked", "uncertain"]),
        }),
      )
      .max(3),
    fit: z.object({
      verdict: z.enum(["deliverable", "adaptation", "partnership", "new_capability"]),
      explanation: z.string().describe("max 24 words"),
      capabilityGaps: z.string().describe("max 18 words"),
      assumptions: z.string().describe("max 16 words"),
    }),
    technicalQuestions: z.array(z.string()).max(3).describe("Unresolved technical questions, max 14 words each"),
  }),
  package: z.object({
    designRationale: z.string().describe("2–3 concise sentences"),
    developmentSteps: z.array(z.object({ title: z.string(), description: z.string().describe("max 14 words") })).min(4).max(6),
    designSpecification: z.string().describe("One consistent description of the building and context for every view, max 90 words"),
    imagePrompts: z.object({
      conceptSheet: z.string(),
      day: z.string(),
      night: z.string(),
      rain: z.string(),
    }),
  }),
});
export type EvaluationOut = z.infer<typeof evaluationSchema2>;

/** Refinement re-develops the concept and re-scores it; novelty research is reused, not repeated. */
export const refineSchema = z.object({
  development: developmentSchema,
  evaluation: evaluationSchema2.omit({ novelty: true }),
});
export type RefineOut = z.infer<typeof refineSchema>;

/* ------------------------------- Stored state -------------------------------- */

export type SparkResult = Omit<SparkOut, "inspirations" | "alternates"> & { inspirations: Ingredient[]; alternates: Ingredient[]; mock: boolean; at: string };

export type ConceptSet = {
  id: string;
  signature: string; // cache key: same ingredients → reuse, no API call
  ingredients: Ingredient[];
  botLine: string;
  concepts: ConceptOption[];
  mock: boolean;
  at: string;
};

export type DevelopInputs = {
  conceptSetId: string;
  conceptIds: string[];
  baseDevelopmentId: string | null; // remixing an already developed concept
  powerUps: PowerUpKey[];
  twist: string; // MY TWIST (human)
  borrowDomain: string; // optional domain for BORROW IT (human-chosen if given)
  ownDirection: string; // architect's own concept direction (human)
};

export type Development = DevelopmentOut & {
  id: string;
  signature: string;
  inputs: DevelopInputs;
  scaleEdits: { micro?: string; meso?: string; macro?: string }; // human edits, no API call
  refinedFrom: { developmentId: string; refinement: string; origin: "ai" | "human" } | null;
  mock: boolean;
  at: string;
};

export type StoredPrecedent = {
  name: string;
  location: string | null;
  resemblance: string;
  difference: string;
  status: "verified" | "unverified" | "uncertain";
  sourceUrl: string | null;
  sourceTitle: string | null;
};

export type Evaluation2 = Omit<EvaluationOut, "novelty" | "refinements"> & {
  developmentId: string;
  refinements: { id: string; title: string; description: string }[];
  novelty: Omit<EvaluationOut["novelty"], "precedents"> & {
    precedents: StoredPrecedent[];
    retrieval: "web_search" | "unavailable" | "demo";
    reusedFrom: string | null; // developmentId whose novelty research was reused
  };
  mock: boolean;
  at: string;
};

export type JourneyEvent = {
  at: string;
  kind: "spark" | "blend" | "concepts" | "develop" | "scale_edit" | "evaluate" | "refine" | "keep" | "restore" | "confirm";
  label: string;
  actor: "human" | "ai" | "joint";
  mechanisms?: string[];
  aiCall?: boolean;
};

export type V2State = {
  version: 2;
  mode: "demo" | "live"; // fixed at creation; never switches or falls back
  round: RoundKey;
  spark: SparkResult | null;
  conceptSets: ConceptSet[];
  activeConceptSetId: string | null;
  developments: Development[];
  activeDevelopmentId: string | null;
  evaluations: Evaluation2[];
  readyToConfirmId: string | null; // development the architect chose to keep
  journey: JourneyEvent[];
  aiCalls: { kind: string; at: string; mock: boolean }[];
};

/* ------------------------------ Request shapes ------------------------------- */

const ingredientIn = z.object({
  id: z.string().max(40),
  name: z.string().trim().min(1).max(60),
  principle: z.string().trim().max(120).default(""),
  icon: z.enum(ICONS).default("spark"),
  distance: z.enum(DISTANCES).default("middle"),
  origin: z.enum(["human", "ai", "library"]),
});

const base = { projectId: z.string().uuid(), revision: z.number().int() };

export const studioRequestSchema = z.discriminatedUnion("action", [
  z.object({ ...base, action: z.literal("spark") }),
  z.object({ ...base, action: z.literal("concepts"), ingredients: z.array(ingredientIn).min(1).max(8) }),
  z.object({
    ...base,
    action: z.literal("develop"),
    conceptIds: z.array(z.string().max(40)).max(3).default([]),
    baseDevelopmentId: z.string().max(40).nullable().default(null),
    powerUps: z.array(z.enum(["fuse", "borrow", "wild", "break", "twist"])).max(5).default([]),
    twist: z.string().trim().max(240).default(""),
    borrowDomain: z.string().trim().max(60).default(""),
    ownDirection: z.string().trim().max(240).default(""),
  }),
  z.object({
    ...base,
    action: z.literal("edit_scale"),
    developmentId: z.string().max(40),
    micro: z.string().trim().max(200).optional(),
    meso: z.string().trim().max(200).optional(),
    macro: z.string().trim().max(200).optional(),
  }),
  z.object({ ...base, action: z.literal("evaluate") }),
  z.object({
    ...base,
    action: z.literal("refine"),
    refinementId: z.string().max(40).nullable().default(null),
    ownSolution: z.string().trim().max(300).default(""),
  }),
  z.object({ ...base, action: z.literal("keep") }),
  z.object({
    ...base,
    action: z.literal("restore"),
    round: z.enum(["spark", "remix", "build"]),
    developmentId: z.string().max(40).nullable().default(null),
    conceptSetId: z.string().max(40).nullable().default(null),
  }),
]);
export type StudioRequest = z.infer<typeof studioRequestSchema>;
