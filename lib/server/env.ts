import "server-only";
import { findBlobCredentials, findDatabaseUrl, resolveSessionSecret } from "@/lib/session-token";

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
  /** Main model: REMIX development and BUILD evaluation (quality-critical). */
  textModel: process.env.OPENAI_TEXT_MODEL || "gpt-5.5",
  /** Cost-efficient model: SPARK inspirations and REMIX concept options. */
  lightTextModel: process.env.OPENAI_TEXT_MODEL_LIGHT || "gpt-5.4-mini",
  /** Reasoning effort for the main/light models (lower = cheaper, faster). */
  reasoningMain: (process.env.OPENAI_REASONING_MAIN || "medium") as "minimal" | "low" | "medium" | "high",
  reasoningLight: (process.env.OPENAI_REASONING_LIGHT || "low") as "minimal" | "low" | "medium" | "high",
  imageModel: process.env.OPENAI_IMAGE_MODEL || "gpt-image-2",
  imageQuality: (process.env.OPENAI_IMAGE_QUALITY || "medium") as
    | "low"
    | "medium"
    | "high"
    | "auto",
  /** REMIX concept sketches (exploration sheet, single concepts, transformations). */
  sketchQuality: (process.env.OPENAI_SKETCH_QUALITY || "medium") as "low" | "medium" | "high",
  /** The final architectural concept sheet (the payoff). */
  sheetQuality: (process.env.OPENAI_SHEET_QUALITY || "high") as "low" | "medium" | "high" | "auto",
  /** Set OPENAI_WEB_SEARCH=off to disable Stage 5 retrieval. */
  webSearch: process.env.OPENAI_WEB_SEARCH !== "off",
  quotas: {
    ideate: int("QUOTA_IDEATE_PER_DAY", 120),
    concept: int("QUOTA_CONCEPT_PER_DAY", 30),
    images: int("QUOTA_IMAGES_PER_DAY", 40),
    sketches: int("QUOTA_SKETCHES_PER_DAY", 60),
  },
};

export function hasOpenAIKey() {
  return Boolean(process.env.OPENAI_API_KEY);
}

export type AIMode = "demo" | "live";

/** Live AI is possible on this deployment (key present and not force-disabled). */
export function liveAvailable() {
  return hasOpenAIKey() && process.env.BOT_MOCK_MODE !== "1";
}

/** Owner code that unlocks Live AI Mode for a session (optional). */
export function ownerCode(): string | null {
  const c = process.env.BOT_OWNER_CODE;
  return c && c.length >= 6 ? c : null;
}

/** BOT_DEFAULT_MODE=live makes every session live; default is demo (safe for shared demos). */
export function defaultModeIsLive() {
  return process.env.BOT_DEFAULT_MODE === "live";
}

/**
 * Mode for a session:
 *  - "demo" (default): pre-generated responses and images, no paid calls.
 *  - "live": only if the key exists AND (BOT_DEFAULT_MODE=live OR the owner
 *    unlocked Live AI with BOT_OWNER_CODE for this browser).
 * A build keeps the mode it was created in. Live failures are errors; they
 * are never replaced by demo output, and demo builds never call OpenAI.
 */
export function aiModeFor(session: { live: boolean } | null): AIMode {
  if (!liveAvailable()) return "demo";
  return defaultModeIsLive() || session?.live ? "live" : "demo";
}

/** Durable storage is required on Vercel; the file store is for local dev only. */
export function storageMode(): "cloud" | "local" {
  const db = findDatabaseUrl();
  const blob = findBlobCredentials();
  if (db && blob) return "cloud";
  if (process.env.VERCEL) {
    const missing = [
      !db && "Neon Postgres (no DATABASE_URL / POSTGRES_URL found)",
      !blob && "a private Vercel Blob store (no BLOB_READ_WRITE_TOKEN / BLOB_STORE_ID found)",
    ].filter(Boolean);
    // Names only — never values — to help diagnose integration prefixes.
    const seen = Object.keys(process.env)
      .filter((k) => /DATABASE|POSTGRES|BLOB|^PG/.test(k))
      .sort();
    throw new ConfigError(
      `Durable storage is not configured: missing ${missing.join(" and ")}. Connect it to this project in Vercel → Storage, then redeploy.${
        seen.length ? ` Storage-related variables present: ${seen.join(", ")}.` : " No storage-related variables are present in this deployment."
      }`,
    );
  }
  return "local";
}

export function databaseUrl(): string {
  const db = findDatabaseUrl();
  if (!db) throw new ConfigError("Neon Postgres is not connected (no DATABASE_URL / POSTGRES_URL).");
  return db.value;
}

/** Options for @vercel/blob calls: explicit token, or store id for Vercel OIDC auth. */
export function blobAuth(): { token: string } | { storeId: string } {
  const b = findBlobCredentials();
  if (!b) throw new ConfigError("Vercel Blob is not connected (no BLOB_READ_WRITE_TOKEN / BLOB_STORE_ID).");
  return b;
}

export class ConfigError extends Error {}

/** Cookie-signing secret: SESSION_SECRET if set, otherwise derived server-side (see session-token.ts). */
export async function sessionSecret(): Promise<string> {
  const s = await resolveSessionSecret();
  if (!s) {
    throw new ConfigError(
      "No session secret available. Connect Neon Postgres to this project (Vercel → Storage) and redeploy, or set SESSION_SECRET (32+ characters).",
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
export const DEMO_OWNER = { id: "jo", displayName: "Jin", initials: "JO" } as const; // id stays "jo" so saved projects keep their owner
