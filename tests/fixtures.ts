import type { ProjectData } from "@/lib/project-types";
import type { BotReply, Brief, StageId } from "@/lib/schemas";

export const brief: Brief = {
  buildingType: "Public library",
  location: "Singapore 123456",
  siteDescription: "Corner plot with mature trees",
  storeys: 4,
  grossFloorArea: null,
  surroundings: "Housing blocks and a park",
  userRequirements: "Students and seniors",
  components: "Reading rooms, maker space, cafe",
  designPriorities: "Community, daylight",
  style: "",
  greenFeatures: "",
  additionalDetails: "",
  functionalLevel: 4,
  aestheticLevel: 5,
  mandatoryConstraints: "",
};

export function reply(stage: StageId, extra: Partial<BotReply> = {}): BotReply {
  return {
    stage,
    message: "m",
    question: "q",
    options: [
      { id: "A", title: "Alpha", description: "a" },
      { id: "B", title: "Beta", description: "b" },
    ],
    selectionMode: "single",
    allowCustomInput: true,
    conceptSummary: { title: null, summary: "s", keyPoints: [] },
    evaluation: null,
    confirmationReady: stage === 6,
    ...extra,
  };
}

export function data(stage: StageId = 1, conceptVersion = 1): ProjectData {
  return {
    brief,
    uploads: {},
    siteAnalysis: null,
    siteAnalysisMock: false,
    stage,
    conceptVersion,
    turns: [{ role: "assistant", stage, reply: reply(stage), evaluation: null, conceptVersion, mock: true, at: "t" }],
    decisions: [],
    concept: null,
    images: {},
    archive: [],
    pendingImages: {},
    pendingRequest: null,
    savedRevision: null,
  };
}
