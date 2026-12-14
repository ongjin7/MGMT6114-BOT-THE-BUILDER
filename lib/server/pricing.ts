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
  const q = quality === "auto" ? "medium" : quality;
  const listed = IMAGE_PER_IMAGE[model]?.[size]?.[q];
  if (listed != null) return listed;
  // Custom sizes (gpt-image-2): scale the listed 1536x1024 price by pixel count — an estimate, not a list price.
  const base = IMAGE_PER_IMAGE[model]?.["1536x1024"]?.[q];
  const m = /^(\d+)x(\d+)$/.exec(size);
  return base != null && m ? (base * Number(m[1]) * Number(m[2])) / (1536 * 1024) : null;
}
