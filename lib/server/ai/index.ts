import "server-only";
import { isMockMode } from "../env";
import { mockProvider } from "./mock-provider";
import { openAIProvider } from "./openai-provider";
import type { AIProvider } from "./types";

export function ai(): AIProvider {
  return isMockMode() ? mockProvider : openAIProvider;
}
