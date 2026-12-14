import "server-only";
import { pushUsage, timed } from "../trace";
import { imageCost, textCost } from "../pricing";
import OpenAI, { toFile } from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import type { ZodType } from "zod";
import { conceptsSchema, developmentSchema, evaluationSchema2, refineSchema, sparkSchema } from "@/lib/v2/types";
import { config } from "../env";
import { HttpError } from "../http";
import {
  asUserContent,
  conceptsMessages,
  developMessages,
  evaluateMessages,
  refineMessages,
  sparkMessages,
  studioInstructions,
  type ImageRequest,
  type ReferenceImage,
  type SketchRequest,
  type StudioProvider,
  type TaskMessages,
  previewMessages,
  previewSchema,
} from "./studio";

/**
 * LIVE AI MODE implementation. Every method calls the OpenAI API from the
 * server. Failures become clear errors; nothing here ever returns demo output.
 */

let client: OpenAI | null = null;
function openai() {
  if (!process.env.OPENAI_API_KEY) {
    throw new HttpError(503, "The AI service is not configured on this deployment.", "ai_not_configured");
  }
  // Key is read server-side only and never logged or returned.
  // No automatic retries (a retry is a second paid call); fail at 240 s so the route can still
  // release its lock and answer before Vercel's 300 s function limit.
  client ??= new OpenAI({ apiKey: process.env.OPENAI_API_KEY, timeout: 240_000, maxRetries: 0 });
  return client;
}

/** Maps any live failure to a clear error. Never falls back to demo output. */
function mapError(err: unknown): never {
  try {
    mapErrorInner(err);
  } catch (e) {
    if (e instanceof HttpError && !e.message.startsWith("Live AI")) {
      throw new HttpError(e.status, `Live AI request failed — ${e.message.charAt(0).toLowerCase()}${e.message.slice(1)}`, e.code);
    }
    throw e;
  }
}

function mapErrorInner(err: unknown): never {
  if (err instanceof HttpError) throw err;
  if (err instanceof OpenAI.APIError) {
    console.error("[openai]", err.status, err.code ?? "", err.message.slice(0, 300));
    if (err.status === 429) throw new HttpError(429, "The AI service is busy or over quota. Please retry shortly.", "ai_rate_limited");
    if (err.status === 400 && /safety|moderation/i.test(err.message)) {
      throw new HttpError(422, "The AI service declined this request. Try rephrasing your input.", "ai_refused");
    }
    if (err.status === 401 || err.status === 403) {
      throw new HttpError(503, "The AI service rejected the server credentials or model access.", "ai_auth");
    }
    if (err.status === 404) throw new HttpError(503, "The configured AI model is not available to this project.", "ai_model");
    throw new HttpError(502, "The AI service returned an error. Please retry.", "ai_error");
  }
  if (err instanceof Error && /timed? ?out|abort/i.test(err.message)) {
    throw new HttpError(504, "The AI service took too long. Please retry.", "ai_timeout");
  }
  console.error("[openai] unexpected:", err instanceof Error ? err.message : err);
  throw new HttpError(502, "The AI response could not be processed. Please retry.", "ai_error");
}

const dataUrl = (img: ReferenceImage) => `data:${img.contentType};base64,${Buffer.from(img.bytes).toString("base64")}`;

type Weight = "light" | "main";

async function run<T>(
  m: TaskMessages,
  schema: ZodType<T>,
  name: string,
  weight: Weight,
  opts: { images?: ReferenceImage[]; webSearch?: boolean } = {},
) {
  const model = weight === "light" ? config.lightTextModel : config.textModel;
  const started = Date.now();
  try {
    const content = [
      { type: "input_text" as const, text: asUserContent(m) },
      ...(opts.images ?? []).map((img) => ({ type: "input_image" as const, image_url: dataUrl(img), detail: "high" as const })),
    ];
    const res = await timed("ai.text", { kind: name, model: weight === "light" ? config.lightTextModel : config.textModel, images: opts.images?.length ?? 0, webSearch: !!opts.webSearch }, () => openai().responses.parse({
      model: weight === "light" ? config.lightTextModel : config.textModel,
      reasoning: { effort: weight === "light" ? config.reasoningLight : config.reasoningMain },
      // Static prefix first (ARCHITECT prompt + contract) so OpenAI prompt caching applies across calls.
      instructions: studioInstructions(),
      input: [
        { role: "developer", content: m.task },
        { role: "user", content },
      ],
      text: { format: zodTextFormat(schema, name) },
      ...(opts.webSearch ? { tools: [{ type: "web_search" as const }], include: ["web_search_call.action.sources" as const] } : {}),
      store: false,
    }));
    const u = res.usage;
    pushUsage({
      at: new Date().toISOString(),
      kind: "text",
      stage: name,
      model: res.model || model,
      ok: !!res.output_parsed,
      inputTokens: u?.input_tokens ?? null,
      outputTokens: u?.output_tokens ?? null,
      cachedTokens: u?.input_tokens_details?.cached_tokens ?? null,
      webSearch: !!opts.webSearch,
      estUsd: textCost(model, u?.input_tokens, u?.output_tokens, u?.input_tokens_details?.cached_tokens),
      ms: Date.now() - started,
    });
    if (!res.output_parsed) throw new HttpError(502, "The AI reply was incomplete. Please retry.", "ai_malformed");
    const retrieved: { url: string; title?: string | null }[] = [];
    let searched = false;
    for (const item of res.output) {
      if (item.type === "web_search_call") {
        searched = true;
        const a = item.action;
        if (a.type === "search") for (const s of a.sources ?? []) retrieved.push({ url: s.url });
        if (a.type === "open_page" && a.url) retrieved.push({ url: a.url });
      }
      if (item.type === "message") {
        for (const c of item.content) {
          if (c.type === "output_text") for (const ann of c.annotations) if (ann.type === "url_citation") retrieved.push({ url: ann.url, title: ann.title });
        }
      }
    }
    return { parsed: res.output_parsed as T, retrieved, searched };
  } catch (e) {
    if (!(e instanceof HttpError)) pushUsage({ at: new Date().toISOString(), kind: "text", stage: name, model, ok: false, error: String((e as { status?: number }).status ?? (e as Error).name), estUsd: null, ms: Date.now() - started });
    mapError(e);
  }
}

/** Usage for one image call (gpt-image returns token usage; the cost estimate is per output image). */
function imageUsage(stage: string, size: string, quality: string, started: number, res: { usage?: { input_tokens?: number; output_tokens?: number; input_tokens_details?: { image_tokens?: number } } } | null, error?: string) {
  pushUsage({
    at: new Date().toISOString(),
    kind: "image",
    stage,
    model: config.imageModel,
    ok: !error,
    ...(error ? { error } : {}),
    size,
    quality,
    inputTokens: res?.usage?.input_tokens ?? null,
    outputTokens: res?.usage?.output_tokens ?? null,
    imageInputTokens: res?.usage?.input_tokens_details?.image_tokens ?? null,
    estUsd: error ? null : imageCost(config.imageModel, size, quality),
    ms: Date.now() - started,
  });
}

export const openAIProvider: StudioProvider = {
  mode: "live",

  async spark(t) {
    return (await run(sparkMessages(t), sparkSchema, "spark", "light", { images: t.images })).parsed;
  },

  async preview(t) {
    // Light model, no web search, one sentence: about a tenth of a cent per preview.
    return { preview: (await run(previewMessages(t), previewSchema, "preview", "light")).parsed.preview, ai: true };
  },

  async concepts(t) {
    return (await run(conceptsMessages(t), conceptsSchema, "concepts", "main")).parsed;
  },

  async develop(t) {
    return (await run(developMessages(t), developmentSchema, "develop", "main")).parsed;
  },

  async evaluate(t) {
    const r = await run(evaluateMessages(t), evaluationSchema2, "evaluate", "main", { webSearch: t.webSearch });
    return { out: r.parsed, retrieved: r.retrieved, searched: r.searched };
  },

  async refine(t) {
    return (await run(refineMessages(t), refineSchema, "refine", "main")).parsed;
  },

  async sketch(req: SketchRequest) {
    const started = Date.now();
    const stage = `sketch-${req.purpose}`;
    try {
      let b64: string | undefined;
      if (req.references.length > 0) {
        const files = await Promise.all(
          req.references.map((r, i) => toFile(Buffer.from(r.bytes), `${r.label.replace(/\W+/g, "_") || "ref"}_${i}.${r.contentType.split("/")[1] ?? "png"}`, { type: r.contentType })),
        );
        const res = await timed("ai.image", { kind: `sketch-${req.purpose}`, quality: req.quality, refs: files.length }, () => openai().images.edit({ model: config.imageModel, image: files, prompt: req.prompt, size: req.size, quality: req.quality, output_format: "png" }));
        b64 = res.data?.[0]?.b64_json;
        imageUsage(stage, req.size, req.quality, started, res, b64 ? undefined : "empty");
      } else {
        const res = await timed("ai.image", { kind: `sketch-${req.purpose}`, quality: req.quality, refs: 0 }, () => openai().images.generate({ model: config.imageModel, prompt: req.prompt, size: req.size, quality: req.quality, output_format: "png" }));
        b64 = res.data?.[0]?.b64_json;
        imageUsage(stage, req.size, req.quality, started, res, b64 ? undefined : "empty");
      }
      if (!b64) throw new HttpError(502, "The image service returned no sketch. Please retry.", "ai_malformed");
      return { bytes: new Uint8Array(Buffer.from(b64, "base64")), contentType: "image/png" };
    } catch (e) {
      if (!(e instanceof HttpError)) imageUsage(stage, req.size, req.quality, started, null, String((e as { status?: number }).status ?? (e as Error).name));
      mapError(e);
    }
  },

  async image(req: ImageRequest) {
    const size = req.size ?? ("1536x1024" as const);
    const output_format = req.kind === "concept_sheet" ? ("png" as const) : ("jpeg" as const);
    const quality = req.quality ?? (req.kind === "concept_sheet" ? config.sheetQuality : config.imageQuality);
    const started = Date.now();
    try {
      let b64: string | undefined;
      if (req.references.length > 0) {
        const files = await Promise.all(
          req.references.map((r, i) =>
            toFile(Buffer.from(r.bytes), `${r.label.replace(/\W+/g, "_") || "ref"}_${i}.${r.contentType.split("/")[1] ?? "png"}`, {
              type: r.contentType,
            }),
          ),
        );
        const res = await timed("ai.image", { kind: req.kind, refs: files.length }, () => openai().images.edit({ model: config.imageModel, image: files, prompt: req.prompt, size, quality, output_format }));
        b64 = res.data?.[0]?.b64_json;
        imageUsage(req.kind, size, quality, started, res, b64 ? undefined : "empty");
      } else {
        const res = await timed("ai.image", { kind: req.kind, refs: 0 }, () => openai().images.generate({ model: config.imageModel, prompt: req.prompt, size, quality, output_format }));
        b64 = res.data?.[0]?.b64_json;
        imageUsage(req.kind, size, quality, started, res, b64 ? undefined : "empty");
      }
      if (!b64) throw new HttpError(502, "The image service returned no image. Please retry.", "ai_malformed");
      return { bytes: new Uint8Array(Buffer.from(b64, "base64")), contentType: output_format === "png" ? "image/png" : "image/jpeg" };
    } catch (e) {
      if (!(e instanceof HttpError)) imageUsage(req.kind, size, String(quality), started, null, String((e as { status?: number }).status ?? (e as Error).name));
      mapError(e);
    }
  },
};
