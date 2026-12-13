import type { BotReply, ConceptPackage, ImageKind, SiteAnalysis } from "@/lib/schemas";
import type { ModelMessage } from "./prompt";

export type ReferenceImage = { label: string; bytes: Uint8Array; contentType: string };

export type ImageRequest = {
  kind: ImageKind;
  prompt: string;
  /** Actual images passed to the image model (site references, or the day render for edits). */
  references: ReferenceImage[];
  /** Used only by the mock provider to draw a labelled placeholder. */
  conceptName: string;
};

export type IdeationResult = {
  reply: BotReply;
  retrieved: { url: string; title?: string | null }[];
  retrieval: "web_search" | "unavailable" | "mock";
};

export interface AIProvider {
  mock: boolean;
  analyseSite(briefText: string, images: ReferenceImage[]): Promise<SiteAnalysis>;
  ideate(messages: ModelMessage[], instructions: string, webSearch: boolean): Promise<IdeationResult>;
  conceptPackage(messages: ModelMessage[], instructions: string): Promise<ConceptPackage>;
  image(req: ImageRequest): Promise<{ bytes: Uint8Array; contentType: string }>;
}
