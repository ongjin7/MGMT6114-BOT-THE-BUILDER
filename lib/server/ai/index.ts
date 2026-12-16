import "server-only";
import { demoProvider } from "./demo-provider";
import { openAIProvider } from "./openai-provider";
import type { StudioProvider } from "./studio";
import { journeyProvider, loadJourneys } from "../demo-journeys";

/**
 * Provider for a build, chosen by the build's FIXED mode — not by request
 * outcome. Demo builds can never reach OpenAI; live failures never turn into
 * demo output.
 */
export function providerFor(mode: "demo" | "live"): StudioProvider {
  return mode === "live" ? openAIProvider : demoProvider;
}

/**
 * Demo builds replay captured demo journeys when the owner has captured any;
 * until then they use the pre-written demo library. Never Live AI.
 */
export async function resolveProvider(mode: "demo" | "live", slot?: "A" | "B" | "C" | "D"): Promise<StudioProvider> {
  if (mode === "live") return openAIProvider;
  const journeys = await loadJourneys(!!slot);
  return journeys.length ? journeyProvider(journeys, slot) : demoProvider;
}
