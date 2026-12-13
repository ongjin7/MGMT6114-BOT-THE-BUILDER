import "server-only";
import { timed } from "../trace";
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
    mapError(e);
  }
}

export const openAIProvider: StudioProvider = {
  mode: "live",

  async spark(t) {
    return (await run(sparkMessages(t), sparkSchema, "spark", "light", { images: t.images })).parsed;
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
    try {
      let b64: string | undefined;
      if (req.references.length > 0) {
        const files = await Promise.all(
          req.references.map((r, i) => toFile(Buffer.from(r.bytes), `${r.label.replace(/\W+/g, "_") || "ref"}_${i}.${r.contentType.split("/")[1] ?? "png"}`, { type: r.contentType })),
        );
        const res = await timed("ai.image", { kind: `sketch-${req.purpose}`, quality: req.quality, refs: files.length }, () => openai().images.edit({ model: config.imageModel, image: files, prompt: req.prompt, size: req.size, quality: req.quality, output_format: "png" }));
        b64 = res.data?.[0]?.b64_json;
      } else {
        const res = await timed("ai.image", { kind: `sketch-${req.purpose}`, quality: req.quality, refs: 0 }, () => openai().images.generate({ model: config.imageModel, prompt: req.prompt, size: req.size, quality: req.quality, output_format: "png" }));
        b64 = res.data?.[0]?.b64_json;
      }
      if (!b64) throw new HttpError(502, "The image service returned no sketch. Please retry.", "ai_malformed");
      return { bytes: new Uint8Array(Buffer.from(b64, "base64")), contentType: "image/png" };
    } catch (e) {
      mapError(e);
    }
  },

  async image(req: ImageRequest) {
    const size = "1536x1024" as const;
    const output_format = req.kind === "concept_sheet" ? ("png" as const) : ("jpeg" as const);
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
        const res = await timed("ai.image", { kind: req.kind, refs: files.length }, () => openai().images.edit({ model: config.imageModel, image: files, prompt: req.prompt, size, quality: req.kind === "concept_sheet" ? config.sheetQuality : config.imageQuality, output_format }));
        b64 = res.data?.[0]?.b64_json;
      } else {
        const res = await timed("ai.image", { kind: req.kind, refs: 0 }, () => openai().images.generate({ model: config.imageModel, prompt: req.prompt, size, quality: req.kind === "concept_sheet" ? config.sheetQuality : config.imageQuality, output_format }));
        b64 = res.data?.[0]?.b64_json;
      }
      if (!b64) throw new HttpError(502, "The image service returned no image. Please retry.", "ai_malformed");
      return { bytes: new Uint8Array(Buffer.from(b64, "base64")), contentType: output_format === "png" ? "image/png" : "image/jpeg" };
    } catch (e) {
      mapError(e);
    }
  },
};
