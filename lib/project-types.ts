/** Client-safe project types shared by the API and the UI. */
import type {
  Brief,
  BotReply,
  ConceptPackage,
  ImageKind,
  ModelEvaluation,
  SiteAnalysis,
  StageId,
  UploadKind,
} from "./schemas";
import type { V2State } from "./v2/types";
import type { V2ConfirmedExtras } from "./v2/logic";

export type AssetRef = {
  /** Storage key, e.g. "projects/<id>/site_plan-ab12.jpg". Never a public URL. */
  key: string;
  contentType: string;
  bytes: number;
  createdAt: string;
  width?: number;
  height?: number;
  /** For site references: what the architect said it is (optional). */
  refType?: string;
};

export type PrecedentStatus = "verified" | "unverified" | "uncertain";

export type Precedent = {
  name: string;
  location: string | null;
  resemblance: string;
  difference: string;
  status: PrecedentStatus;
  sourceUrl: string | null;
  sourceTitle: string | null;
};

export type Evaluation = Omit<ModelEvaluation, "precedents"> & {
  precedents: Precedent[];
  /** Whether a live web search actually ran for this evaluation. */
  retrieval: "web_search" | "unavailable" | "mock";
};

export type ConversationTurn =
  | {
      role: "user";
      stage: StageId;
      action: "start" | "respond" | "keep_concept" | "refine_again" | "revisit" | "confirm";
      selected: { id: string; title: string }[];
      customInput: string;
      targetStage?: StageId;
      at: string;
    }
  | {
      role: "assistant";
      stage: StageId;
      reply: BotReply;
      evaluation: Evaluation | null;
      conceptVersion: number;
      mock: boolean;
      at: string;
    };

export type Decision = {
  stage: StageId;
  selected: { id: string; title: string }[];
  customInput: string;
  at: string;
  superseded: boolean;
};

export type ImageAsset = AssetRef & {
  kind: ImageKind;
  conceptVersion: number;
  mock: boolean;
  /** Id of the generation that produced it (kept through recovery after a failed save). */
  generationId?: string;
};

export type ConfirmedConcept = {
  conceptVersion: number;
  confirmedAt: string;
  pkg: ConceptPackage;
  evaluation: Evaluation | null;
  humanIdeas: string[];
  decisions: Decision[];
  mock: boolean;
  /** Present for builds made in the V2 studio (SPARK → REMIX → BUILD). */
  v2?: V2ConfirmedExtras;
};

export type ArchivedConcept = ConfirmedConcept & {
  archivedAt: string;
  images: Partial<Record<ImageKind, ImageAsset>>;
};

export type ProjectData = {
  brief: Brief;
  uploads: Partial<Record<UploadKind, AssetRef>>;
  siteAnalysis: SiteAnalysis | null;
  siteAnalysisMock: boolean;
  stage: StageId;
  /** Increments whenever the concept changes; confirmation binds to it. */
  conceptVersion: number;
  turns: ConversationTurn[];
  decisions: Decision[];
  concept: ConfirmedConcept | null;
  images: Partial<Record<ImageKind, ImageAsset>>;
  /** Previously confirmed designs kept when the architect refines a saved build. */
  archive: ArchivedConcept[];
  /** Image kinds currently generating (with start time) for duplicate protection. */
  pendingImages: Partial<Record<ImageKind, string>>;
  /** Set while an ideation/concept request is running (duplicate protection). */
  pendingRequest: string | null;
  /** Every AI call made for this project: provider-reported usage + an estimated cost (monitoring only). */
  aiUsage?: AiUsage[];
  /** Factual corrections made after review — no AI call; the original text is kept here. */
  corrections?: DataCorrection[];
  /** Demo journey presentation subtitle (Demo Library only). */
  demoSubtitle?: string;
  /** Images replaced by an explicit, approved revision — kept at original quality, never deleted. */
  imageHistory?: { kind: ImageKind; asset: ImageAsset; replacedAt: string; reason: string }[];
  /** Revision number at the last explicit Save, or null if never saved. */
  savedRevision: number | null;
  /** V2 three-round studio state. Absent on builds made with the original six-stage studio. */
  v2?: V2State;
};

export type ProjectStatus = "draft" | "saved";

export type ProjectRecord = {
  id: string;
  owner: string;
  name: string | null;
  status: ProjectStatus;
  revision: number;
  createdAt: string;
  updatedAt: string;
  data: ProjectData;
};

export type ProjectSummary = {
  id: string;
  name: string;
  buildingType: string;
  location: string;
  updatedAt: string;
  stage: StageId;
  coverUrl: string | null;
  conceptName: string | null;
};

/** What the browser receives: asset keys become authorised URLs. */
export type ClientProject = Omit<ProjectRecord, "owner" | "data"> & {
  data: Omit<ProjectData, "uploads" | "images" | "archive"> & {
    uploads: Partial<Record<UploadKind, AssetRef & { url: string }>>;
    images: Partial<Record<ImageKind, ImageAsset & { url: string }>>;
    archive: (Omit<ArchivedConcept, "images"> & {
      images: Partial<Record<ImageKind, ImageAsset & { url: string }>>;
    })[];
  };
  unsavedChanges: boolean;
  /** Mode this session is operating in right now. */
  aiMode: "demo" | "live";
  /** Mode this build was created in (fixed): demo builds never call OpenAI. */
  projectMode: "demo" | "live" | "legacy";
};

export type AiUsage = {
  at: string;
  kind: "text" | "image";
  /** spark, concepts, develop, evaluate, refine · sketch-sheet, sketch-single, sketch-edit · concept_sheet, day, night, rain */
  stage: string;
  model: string;
  ok: boolean;
  error?: string;
  inputTokens?: number | null;
  outputTokens?: number | null;
  cachedTokens?: number | null;
  imageInputTokens?: number | null;
  webSearch?: boolean;
  size?: string;
  quality?: string;
  /** Estimate from list prices (lib/server/pricing.ts); not an invoice. */
  estUsd: number | null;
  ms: number;
};

export type DataCorrection = {
  at: string;
  by: string;
  reason: string;
  original: string;
  corrected: string;
  /** How many places in the stored project held the original text. */
  occurrences: number;
};
