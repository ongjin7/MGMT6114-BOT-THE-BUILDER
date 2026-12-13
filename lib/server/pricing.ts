import "server-only";

/**
 * List prices used to ESTIMATE spend from recorded usage (USD). Not an invoice — the OpenAI
 * billing page is the source of truth. Image estimates are per output image at the given
 * size/quality and exclude input-image tokens on edits; web-search tool fees are excluded.
 */
const TEXT_PER_MTOK: Record<string, { input: number; cachedInput: number; output: number }> = {
  "gpt-5.5": { input: 5, cachedInput: 0.5, output: 30 },
  "gpt-5.4-mini": { input: 0.75, cachedInput: 0.075, output: 4.5 },
};
const IMAGE_PER_IMAGE: Record<string, Record<string, Partial<Record<string, number>>>> = {
  "gpt-image-2": {
    "1536x1024": { low: 0.005, medium: 0.041, high: 0.165 },
    "1024x1024": { low: 0.006, medium: 0.053, high: 0.211 },
  },
};

export function textCost(model: string, input?: number | null, output?: number | null, cached?: number | null): number | null {
  const p = TEXT_PER_MTOK[model];
  if (!p || input == null || output == null) return null;
  const c = Math.min(cached ?? 0, input);
  return ((input - c) * p.input + c * p.cachedInput + output * p.output) / 1_000_000;
}

export function imageCost(model: string, size: string, quality: string): number | null {
  const per = IMAGE_PER_IMAGE[model]?.[size]?.[quality === "auto" ? "medium" : quality];
  return per ?? null;
}
