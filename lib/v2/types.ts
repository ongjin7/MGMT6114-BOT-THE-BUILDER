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
import { DIAGRAM_FORMS, DIAGRAM_MODS } from "../diagrams";
import { boardSchema } from "./board";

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
  /** Plain English: what this idea would physically be in the building (shown on the card). */
  means?: string;
  /** Plain English: what it would add to the design. */
  adds?: string;
  /** Where the idea comes from (e.g. "theatre seating"), when it differs from the name. */
  source?: string;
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

/** Structured schematic diagram for a concept — the single visual source of truth. */
export const diagramSchema = z.object({
  form: z.enum(DIAGRAM_FORMS).describe("Massing form that best expresses the concept's creative principle"),
  accent: z.enum(DIAGRAM_FORMS).nullable().describe("A second form fused in (Creative Blending), else null"),
  mods: z.array(z.enum(DIAGRAM_MODS)).max(4).describe("unstacked=Break it, wild=Go wild, borrowed=Borrow it, twisted=architect's twist, refined=refinement"),
});

const ingredientOut = z.object({
  name: z.string().describe("Short, memorable name a non-architect understands at once, max 3 words; approachable rather than technical (keep the reference in 'source')"),
  source: z.string().describe("Where the idea comes from — the place, object, system or experience borrowed, 1–5 words"),
  principle: z.string().describe("Transferable working principle (for the design team), 5–8 words"),
  means: z
    .string()
    .describe("WHAT IT WOULD LOOK LIKE — PLAIN ENGLISH, 10–22 words: the physical feature in THIS building, naming real things (balconies, walkways, gardens, roofs…) and where they are, so anyone can picture it. Describe the building, not the analogy. No jargon."),
  adds: z.string().describe("WHAT IT ADDS — PLAIN ENGLISH, 4–10 words: what tangibly improves for this building or its users, and how (e.g. 'Daylight reaching the middle of deep reading rooms'). Never abstract labels like 'a clear identity', 'greater efficiency', 'better functionality', 'improved experience'."),
  icon: z.enum(ICONS).describe("Display glyph only: the closest match, or 'spark' if none fits. Never choose an inspiration because a glyph exists."),
  distance: z.enum(DISTANCES).describe("Conceptual distance from architecture"),
});

export const siteReadingSchema = z.object({
  observed: z
    .array(z.string())
    .max(8)
    .describe("Clearly visible in the references: footprint of any existing building, roads, neighbours, open space, landmarks. If a scale bar or printed dimension exists, give the value and mark it '(measured)'"),
  inferred: z.array(z.string()).max(5).describe("Reasonable readings that are not certain; mark any size '(approx.)'"),
  unknown: z.array(z.string()).max(5).describe("What the references cannot establish (e.g. exact boundary, heights, structure)"),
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
  alternates: z.array(ingredientOut).length(12).describe("Twelve further, different ingredients revealed by Shuffle (two more decks of six)"),
  wildcards: z.array(ingredientOut).length(6).describe("Six 'far' and genuinely surprising ingredients for Surprise Me — unexpected but with a transferable principle relevant to this brief"),
  siteReading: siteReadingSchema.nullable().describe("Only when site images were supplied; otherwise null"),
});
export type SparkOut = z.infer<typeof sparkSchema>;

/**
 * How a concept should be DRAWN to explain its creative mechanism (Live):
 * chosen by the model per concept, turned into an architecture-specific image
 * prompt by the platform. Never a library form — the concept is unconstrained.
 */
export const VISUAL_FORMATS = ["axonometric", "exploded-axonometric", "cutaway", "section", "perspective", "relationship-diagram"] as const;
export const visualBriefSchema = z.object({
  format: z.enum(VISUAL_FORMATS).describe("Drawing type that best explains THIS mechanism, e.g. modules around a core -> relationship-diagram or exploded-axonometric; airflow -> section; adaptable rooms -> cutaway"),
  centralIdea: z.string().describe("What the drawing must make obvious, max 18 words"),
  mustShow: z.array(z.string()).min(2).max(5).describe("Concrete architectural elements that must be visible"),
  relationships: z.array(z.string()).min(1).max(4).describe("Spatial relationships to communicate, e.g. 'clusters plug into one service spine'"),
  highlight: z.string().describe("The single feature to pick out in accent colour, max 10 words"),
  avoid: z.array(z.string()).max(4).describe("Things that would misrepresent the concept, e.g. 'a literal octopus shape'"),
});
export type VisualBrief = z.infer<typeof visualBriefSchema>;

export const conceptOptionSchema = z.object({
  name: z.string().describe("Memorable concept name, max 5 words"),
  principle: z.string().describe("The transferred or blended creative principle, 3–6 words, e.g. 'Distributed adaptability'"),
  idea: z.string().describe("Architectural proposition: how the principle works in this building, 12–20 words"),
  how: z.string().describe("Deeper reasoning: inspiration -> principle -> architectural application -> value, max 40 words"),
  visual: visualBriefSchema,
  diagram: diagramSchema.describe("Internal fallback schematic family only; it does not limit the concept"),
  board: boardSchema.describe("Creative direction board references: materials, human experience and environment this concept is genuinely about"),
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
  name: z.string().describe("Concept name, max 5 words"),
  proposition: z.string().describe("One-line creative proposition, max 12 words"),
  principle: z.string().describe("The creative principle now driving the design, 3–6 words"),
  change: z.string().describe("Plain English: the single most important design change in this step, 15–20 words"),
  transformation: z.object({
    retained: z.array(z.string()).max(3).describe("Features kept from the previous version"),
    transformed: z.array(z.string()).max(3).describe("Features that changed"),
    introduced: z.array(z.string()).max(3).describe("New principles or features introduced"),
    visibleDifferences: z.array(z.string()).min(1).max(3).describe("What a viewer should SEE differently in the new sketch, max 10 words each"),
  }),
  materialChange: z.boolean().describe("True if the architecture changed enough that the sketch should be redrawn"),
  visual: visualBriefSchema,
  diagram: diagramSchema.describe("Internal fallback schematic family only"),
  board: boardSchema.describe("Evolve the board with the design: keep what still applies, change what this step changed"),
  dna: z.array(z.string()).min(3).max(6).describe("Design principles & features this version actually has (not the inspirations): architectural principles, spatial arrangements and features in professional terms, 2–4 words each, e.g. 'Independent residential wings' not 'Independent arms'. The full current list: keep what still applies, drop what this step removed, no duplicates"),
  micro: z.string().describe("THE HOME (micro, individual experience), max 12 words"),
  meso: z.string().describe("THE SPACES (meso, shared spaces and relationships), max 12 words"),
  macro: z.string().describe("THE BUILDING (macro, whole building and urban context), max 12 words"),
  mechanismsApplied: z
    .array(z.object({ mechanism: z.enum(["Analogical Thinking", "Creative Blending", "Creative Challenge"]), how: z.string().describe("max 18 words") }))
    .min(1)
    .max(3),
  transformations: z.array(z.string()).max(3).describe("Meaningful architectural transformations, max 14 words each"),
  emergentValue: z.string().describe("Why it matters, max ~25 words: what the design achieves and the concrete benefit its features give the people using it — specific to this building, no generic phrases ('highly legible', 'distinctive spatial sequence', 'innovative expression')"),
});
export type DevelopmentOut = z.infer<typeof developmentSchema>;

const NOTE = "Why this score, in plain architectural language (max 22 words); if below 4, name what would improve it";
const score = z.object({ score: z.number().int().min(1).max(5), note: z.string().describe(NOTE) });
/** Preliminary feasibility may be 0 = NOT YET ASSESSED when the information genuinely isn't there. */
const feasibilityScore = z.object({
  score: z
    .number()
    .int()
    .min(0)
    .max(5)
    .describe(
      "Preliminary feasibility. 1 = a specific fundamental obstacle that needs substantial resolution; 2 = several substantial technical, spatial or functional issues; 3 = conceptually plausible, further technical development needed; 4 = promising, identified challenges look manageable with design development; 5 = strong at concept level, no major obstacle identified. Needing structural, M&E, façade, fire, planning, environmental or specialist input is NORMAL design development and is not by itself a reason to score low. 0 = NOT YET ASSESSED: use only when the available information is genuinely insufficient.",
    ),
  note: z.string().describe(`${NOTE}; separate fundamental concerns from ordinary investigations`),
});

export const evaluationSchema2 = z.object({
  botLine: z.string().describe("One short sentence (max 14 words)"),
  scores: z.object({
    originality: score,
    interestingness: score,
    usefulness: score,
    integrativeDepth: score,
    feasibility: feasibilityScore,
  }),
  strongestFeature: z.string().describe("max 16 words"),
  challenge: z.string().describe("The most important unresolved issue of THIS concept, as a question, max 25 words"),
  refinements: z
    .array(z.object({ title: z.string().describe("2–4 words"), description: z.string().describe("max 15 words") }))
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
    designRationale: z.string().describe("The presentation pitch: 1–2 sentences, about 20–35 words — central idea, distinctive physical features, the experience they create; specific, no generic AI phrasing"),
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

export type SparkResult = Omit<SparkOut, "inspirations" | "alternates" | "wildcards"> & { inspirations: Ingredient[]; alternates: Ingredient[]; wildcards?: Ingredient[]; mock: boolean; at: string };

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
  /** Reviewer's note where the visuals depart from the real site (added after review, no AI call). */
  siteNote?: string;
  /** Two-line site context summary shown by default (the note is the full detail). */
  siteSummary?: string;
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
  /** operator = a test operator (e.g. Claude in an automated test run), never the architect. */
  actor: "human" | "ai" | "joint" | "operator";
  mechanisms?: string[];
  aiCall?: boolean;
};

/** A bespoke concept sketch (Live) or a captured demo sketch, stored per concept/version. */
export type SketchRecord = {
  status: "ready" | "failed";
  /** Id of the generation that produced it (kept through recovery after a failed save). */
  generationId?: string;
  asset?: { key: string; contentType: string; bytes: number; createdAt: string; width?: number; height?: number };
  source: "sheet" | "single" | "edit" | "inherited" | "demo";
  error?: string;
  mock: boolean;
  at: string;
};

export type V2State = {
  version: 2;
  /** Demo builds started from a captured journey replay exactly that journey. */
  demoJourney?: "A" | "B" | "C" | "D";
  /** Who made the selections in the captured run this demo replays (when it was a test operator). */
  journeyOperator?: string;
  /** Sketches by concept id or development id; viewing/restoring never regenerates. */
  sketches?: Record<string, SketchRecord>;
  /** Targets currently being drawn (duplicate protection). */
  sketchPending?: Record<string, string>;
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
  /** Set when the selections in this build were made by a test operator, not the architect. */
  operator?: { by: string; note: string };
};

/* ------------------------------ Request shapes ------------------------------- */

const ingredientIn = z.object({
  id: z.string().max(40),
  name: z.string().trim().min(1).max(60),
  principle: z.string().trim().max(120).default(""),
  icon: z.enum(ICONS).default("spark"),
  distance: z.enum(DISTANCES).default("middle"),
  origin: z.enum(["human", "ai", "library"]),
  means: z.string().trim().max(240).optional(),
  adds: z.string().trim().max(120).optional(),
  source: z.string().trim().max(60).optional(),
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
