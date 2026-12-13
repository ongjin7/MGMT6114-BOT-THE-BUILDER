import "server-only";
import { aiMode } from "../env";
import { mockProvider } from "./mock-provider";
import { openAIProvider } from "./openai-provider";
import type { AIProvider } from "./types";

/**
 * Selects the provider for this request. Demo and live implementations are
 * separate modules behind one interface; routes and UI are identical in both.
 */
export function ai(): AIProvider {
  return aiMode() === "live" ? openAIProvider : mockProvider;
}
