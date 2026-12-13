import "server-only";
import { demoProvider } from "./demo-provider";
import { openAIProvider } from "./openai-provider";
import type { StudioProvider } from "./studio";

/**
 * Provider for a build, chosen by the build's FIXED mode — not by request
 * outcome. Demo builds can never reach OpenAI; live failures never turn into
 * demo output.
 */
export function providerFor(mode: "demo" | "live"): StudioProvider {
  return mode === "live" ? openAIProvider : demoProvider;
}
