/**
 * Shared, client-safe schemas and types.
 * Server code uses these to validate requests and AI output; the client uses
 * the brief schema for form validation. Nothing secret lives here.
 */
import { z } from "zod";

/* ------------------------------------------------------------------ */
/* Stages                                                              */
/* ------------------------------------------------------------------ */

export const STAGES = [
  { id: 1, key: "discover", name: "Discover", full: "Human Inspiration" },
  { id: 2, key: "explore", name: "Explore", full: "Creative Exploration" },
  { id: 3, key: "challenge", name: "Challenge", full: "Creative Challenge" },
  { id: 4, key: "develop", name: "Develop", full: "Joint Development & Scale-up" },
  { id: 5, key: "evaluate", name: "Evaluate & Refine", full: "Evaluation & Refinement" },
  { id: 6, key: "confirm", name: "Confirm", full: "Final Confirmation" },
] as const;

export type StageId = 1 | 2 | 3 | 4 | 5 | 6;
export const stageIdSchema = z.number().int().min(1).max(6);

/* ------------------------------------------------------------------ */
/* Project brief (master prompt fields)                                */
/* ------------------------------------------------------------------ */

const req = (label: string, min: number, max: number, missing = `${label} is required`) =>
  z
    .string()
    .trim()
    .min(min, missing)
    .max(max, `${label} must be under ${max} characters`);
const opt = (max: number) => z.string().trim().max(max).default("");

const optNum = (max: number, msg: string) =>
  z.preprocess((v) => (v === "" || v == null ? null : v), z.coerce.number({ message: msg }).positive(msg).max(max).nullable()).default(null);

/**
 * The brief. Only three things are required (building type, who it's for, key
 * spaces); everything else is optional so early-stage exploration isn't blocked.
 * Older saved briefs (site + surroundings, required storeys…) still parse.
 */
export const briefSchema = z.object({
  buildingType: req("Building type", 2, 120, "Choose a building type"),
  location: opt(200),
  /** Site context: land, terrain, neighbours, access, landscape, environment — anything known. */
  siteDescription: opt(2000),
  storeys: z
    .preprocess((v) => (v === "" || v == null ? null : v), z.coerce.number({ message: "Use a whole number of storeys" }).int("Use a whole number of storeys").min(1, "At least 1 storey").max(200, "At most 200 storeys").nullable())
    .default(null),
  siteArea: optNum(50_000_000, "Site area must be a positive number"),
  grossFloorArea: optNum(5_000_000, "Gross floor area must be a positive number"),
  heightLimit: opt(200),
  otherParameters: opt(600),
  /** Legacy (merged into site context in the form; still read for older briefs). */
  surroundings: opt(1500),
  userRequirements: req("Target users", 2, 1500, "Tell BOT who you're designing for"),
  components: req("Key spaces", 2, 1500, "Add the key spaces the building needs"),
  designPriorities: opt(1000),
  /** The central design question the architect wants explored (optional). */
  designQuestion: opt(800),
  /** Architectural preferences: styles, materials, cultural influences, atmosphere. */
  style: opt(500),
  /** Legacy fields (no longer asked; still read for older briefs). */
  greenFeatures: opt(1000),
  additionalDetails: opt(2000),
  functionalLevel: z.coerce.number().int().min(1).max(5).default(3),
  aestheticLevel: z.coerce.number().int().min(1).max(5).default(3),
  /** Non-negotiable requirements the design must respect. */
  mandatoryConstraints: opt(2000),
});
export type Brief = z.infer<typeof briefSchema>;

/** Site references: legacy named slots plus up to eight general references. */
export const UPLOAD_KINDS = ["site_plan", "location_map", "ref_1", "ref_2", "ref_3", "ref_4", "ref_5", "ref_6", "ref_7", "ref_8"] as const;
export type UploadKind = (typeof UPLOAD_KINDS)[number];
export const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const MAX_UPLOAD_BYTES = 2_500_000; // after client-side compression

/* ------------------------------------------------------------------ */
/* BOT reply (structured output for each ideation turn)               */
/* ------------------------------------------------------------------ */

export const optionSchema = z.object({
  id: z.string().describe("Option letter: A, B, C, D or E"),
  title: z.string().describe("Short option title"),
  description: z.string().describe("One or two short sentences"),
});
export type BotOption = z.infer<typeof optionSchema>;

export const precedentSchema = z.object({
  name: z.string(),
  location: z.string().nullable(),
  resemblance: z.string().describe("How the concept resembles it"),
  difference: z.string().describe("How the concept differs"),
  sourceUrl: z
    .string()
    .nullable()
    .describe("URL of a source you actually retrieved via web search, else null"),
  sourceTitle: z.string().nullable(),
  confidence: z.enum(["checked", "uncertain"]).describe(
    "'checked' only if you looked it up in this turn's web search results",
  ),
});

export const evaluationSchema = z.object({
  originality: z.string(),
  interestingness: z.string(),
  usefulness: z.string(),
  integrativeDepth: z.string(),
  preliminaryFeasibility: z.string(),
  strongestFeature: z.string(),
  unresolvedWeakness: z.string(),
  noveltyScore: z.number().int().min(1).max(5),
  noveltyReasoning: z.string(),
  precedents: z.array(precedentSchema).max(3),
  fitWithPractice: z.object({
    verdict: z.enum(["deliverable", "adaptation", "partnership", "new_capability"]),
    explanation: z.string(),
    assumptions: z.string(),
  }),
});
export type ModelEvaluation = z.infer<typeof evaluationSchema>;

export const botReplySchema = z.object({
  stage: z.number().int().min(1).max(6).describe("The stage this reply belongs to"),
  message: z
    .string()
    .describe(
      "Short framing (2-5 sentences). Say briefly how earlier decisions shape this step.",
    ),
  question: z.string().describe("Exactly one focused question"),
  options: z.array(optionSchema).max(6),
  selectionMode: z.enum(["single", "multiple", "none"]),
  allowCustomInput: z.boolean(),
  conceptSummary: z.object({
    title: z.string().nullable().describe("Working concept name, or null in Stage 1"),
    summary: z.string().describe("The evolving concept so far, 1-3 sentences"),
    keyPoints: z.array(z.string()).max(6),
  }),
  evaluation: evaluationSchema
    .nullable()
    .describe("Required in Stage 5 assessment replies; null otherwise"),
  confirmationReady: z
    .boolean()
    .describe("True only in a Stage 6 summary awaiting explicit confirmation"),
});
export type BotReply = z.infer<typeof botReplySchema>;

/* ------------------------------------------------------------------ */
/* Site analysis (vision)                                             */
/* ------------------------------------------------------------------ */

export const siteAnalysisSchema = z.object({
  observed: z.array(z.string()).describe("Features clearly visible in the references"),
  inferred: z.array(z.string()).describe("Reasonable inferences, labelled as such"),
  unknown: z.array(z.string()).describe("Important details that cannot be established"),
  orientation: z.string().describe("North direction / orientation if visible, else 'unknown'"),
  boundary: z.string(),
  roads: z.string(),
  neighbouringMassing: z.string(),
  openSpaceAndLandscape: z.string(),
  imageContextSummary: z
    .string()
    .describe("Compact description of the surroundings for image prompts, marked indicative"),
});
export type SiteAnalysis = z.infer<typeof siteAnalysisSchema>;

/* ------------------------------------------------------------------ */
/* Final concept package                                              */
/* ------------------------------------------------------------------ */

export const conceptPackageSchema = z.object({
  conceptName: z.string(),
  designRationale: z.string(),
  creativeDevelopment: z.object({
    mechanisms: z.string(),
    sourcePrinciples: z.string(),
    transformation: z.string(),
    architectSelections: z.string(),
    architectContributions: z
      .string()
      .describe("Only contributions the architect actually made; say 'None recorded' if none"),
    botContributions: z.string(),
    wholeBuilding: z.string(),
    unresolvedIssue: z.string(),
  }),
  noveltyAndFit: z.object({
    noveltyScore: z.number().int().min(1).max(5),
    noveltyReasoning: z.string(),
    fitWithPracticeRoute: z.string(),
  }),
  developmentSteps: z
    .array(z.object({ title: z.string(), description: z.string() }))
    .min(3)
    .max(8),
  designSpecification: z
    .string()
    .describe("One consistent description of the building and its context used for every view"),
  imagePrompts: z.object({
    conceptSheet: z.string(),
    day: z.string(),
    night: z.string(),
    rain: z.string(),
  }),
});
export type ConceptPackage = z.infer<typeof conceptPackageSchema>;

/* ------------------------------------------------------------------ */
/* Client-facing request shapes                                        */
/* ------------------------------------------------------------------ */

export const ideateRequestSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("start"), projectId: z.string().uuid(), revision: z.number().int() }),
  z.object({
    action: z.literal("respond"),
    projectId: z.string().uuid(),
    revision: z.number().int(),
    selectedOptionIds: z.array(z.string().max(4)).max(6).default([]),
    customInput: z.string().trim().max(1200).default(""),
  }),
  z.object({ action: z.literal("keep_concept"), projectId: z.string().uuid(), revision: z.number().int() }),
  z.object({ action: z.literal("refine_again"), projectId: z.string().uuid(), revision: z.number().int() }),
  z.object({
    action: z.literal("revisit"),
    projectId: z.string().uuid(),
    revision: z.number().int(),
    targetStage: stageIdSchema,
    customInput: z.string().trim().max(1200).default(""),
  }),
]);
export type IdeateRequest = z.infer<typeof ideateRequestSchema>;

export const IMAGE_KINDS = ["concept_sheet", "day", "night", "rain"] as const;
export type ImageKind = (typeof IMAGE_KINDS)[number];
