import "server-only";
import { resolveSessionSecret } from "@/lib/session-token";

/**
 * Server-side configuration. Secrets are read only here, only on the server.
 * Nothing in this module is ever serialised to the client.
 */

const isVercel = Boolean(process.env.VERCEL);
const isProd = process.env.NODE_ENV === "production";

function int(name: string, fallback: number) {
  const v = Number(process.env[name]);
  return Number.isFinite(v) && v > 0 ? Math.floor(v) : fallback;
}

export const config = {
  isVercel,
  isProd,
  textModel: process.env.OPENAI_TEXT_MODEL || "gpt-5.5",
  imageModel: process.env.OPENAI_IMAGE_MODEL || "gpt-image-2",
  imageQuality: (process.env.OPENAI_IMAGE_QUALITY || "medium") as
    | "low"
    | "medium"
    | "high"
    | "auto",
  /** Set OPENAI_WEB_SEARCH=off to disable Stage 5 retrieval. */
  webSearch: process.env.OPENAI_WEB_SEARCH !== "off",
  quotas: {
    ideate: int("QUOTA_IDEATE_PER_DAY", 300),
    concept: int("QUOTA_CONCEPT_PER_DAY", 30),
    images: int("QUOTA_IMAGES_PER_DAY", 40),
  },
};

export function hasOpenAIKey() {
  return Boolean(process.env.OPENAI_API_KEY);
}

export type AIMode = "demo" | "live";

/**
 * Operating mode, decided per request from the server environment only:
 *  - "live": OPENAI_API_KEY is configured → every AI call goes to OpenAI.
 *  - "demo": no key (or BOT_MOCK_MODE=1 forces it) → clearly labelled sample output.
 * Adding the key in Vercel and redeploying switches to live; no code changes.
 * A failed live call is reported as an error and is never replaced by a sample.
 */
export function aiMode(): AIMode {
  if (process.env.BOT_MOCK_MODE === "1") return "demo";
  return hasOpenAIKey() ? "live" : "demo";
}

export const isMockMode = () => aiMode() === "demo";

/** Durable storage is required on Vercel; the file store is for local dev only. */
export function storageMode(): "cloud" | "local" {
  const hasDb = Boolean(process.env.DATABASE_URL);
  const hasBlob = Boolean(process.env.BLOB_READ_WRITE_TOKEN);
  if (hasDb && hasBlob) return "cloud";
  if (isVercel) {
    throw new ConfigError(
      "Durable storage is not configured. Connect Neon Postgres (DATABASE_URL) and a private Vercel Blob store (BLOB_READ_WRITE_TOKEN).",
    );
  }
  return "local";
}

export class ConfigError extends Error {}

/** Cookie-signing secret: SESSION_SECRET if set, otherwise derived server-side (see session-token.ts). */
export async function sessionSecret(): Promise<string> {
  const s = await resolveSessionSecret();
  if (!s) {
    throw new ConfigError(
      "No session secret available. Connect Neon Postgres (DATABASE_URL) or set SESSION_SECRET (32+ characters).",
    );
  }
  return s;
}

/**
 * Optional access code. When BOT_ACCESS_CODE is set (6+ chars), sign-in needs it.
 * When it is not set, JO enters with one click ("Welcome back, JO"); daily quotas
 * still cap AI usage. Set a code before sharing a Live AI Mode link widely.
 */
export function accessCode(): string | null {
  const c = process.env.BOT_ACCESS_CODE;
  return c && c.length >= 6 ? c : null;
}

/** The single demo owner. Server-assigned; never taken from the browser. */
export const DEMO_OWNER = { id: "jo", displayName: "JO", initials: "JO" } as const;
