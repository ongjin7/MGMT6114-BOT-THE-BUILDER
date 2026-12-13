/**
 * HMAC-signed session tokens using Web Crypto, so they work in both the proxy
 * and Node route handlers. Format: v1.<owner>.<expiresAtMs>.<base64url sig>
 */
export const SESSION_COOKIE = "bot_session";
/** Live AI unlock after the shared access code (BOT_OWNER_CODE); signed like the session, owner field "live". */
export const LIVE_COOKIE = "bot_live";

type Env = Record<string, string | undefined>;

/** First non-empty value among exact names, then among names ending with a suffix (custom integration prefixes). */
function pick(env: Env, exact: string[], suffixes: string[]): { name: string; value: string } | null {
  for (const n of exact) if (env[n]) return { name: n, value: env[n]! };
  for (const n of Object.keys(env).sort()) {
    if (env[n] && suffixes.some((s) => n.endsWith(s))) return { name: n, value: env[n]! };
  }
  return null;
}

/**
 * Neon connection string, however the Vercel integration named it:
 * DATABASE_URL, POSTGRES_URL, or a prefixed variant (e.g. STORAGE_DATABASE_URL).
 */
export function findDatabaseUrl(env: Env = process.env) {
  return pick(env, ["DATABASE_URL", "POSTGRES_URL"], ["_DATABASE_URL", "_POSTGRES_URL"]);
}

/**
 * Vercel Blob credentials: a read-write token, or a store id used with
 * Vercel's built-in OIDC credentials (newer Blob connections), possibly prefixed.
 */
export function findBlobCredentials(env: Env = process.env): { token: string } | { storeId: string } | null {
  const token = pick(env, ["BLOB_READ_WRITE_TOKEN"], ["_BLOB_READ_WRITE_TOKEN"]);
  if (token) return { token: token.value };
  const store = pick(env, ["BLOB_STORE_ID"], ["_BLOB_STORE_ID"]);
  if (store) return { storeId: store.value };
  return null;
}

/**
 * Secret used to sign the session cookie, shared by the proxy and route handlers.
 *  1. SESSION_SECRET (32+ chars) if configured;
 *  2. otherwise derived from DATABASE_URL (a server-only secret Vercel already
 *     injects with Neon) via SHA-256, so no extra setup is needed;
 *  3. locally only, a fixed development secret.
 * Rotating either value signs everyone out, which is harmless here.
 */
export async function resolveSessionSecret(env: Record<string, string | undefined> = process.env): Promise<string | null> {
  if (env.SESSION_SECRET && env.SESSION_SECRET.length >= 32) return env.SESSION_SECRET;
  const db = findDatabaseUrl(env);
  if (db) {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`bot-the-builder/session/v1:${db.value}`));
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
  }
  if (!env.VERCEL) return "local-dev-only-session-secret-not-for-production-use";
  return null;
}
export const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 days

const enc = new TextEncoder();

function b64url(buf: ArrayBuffer) {
  let s = "";
  for (const b of new Uint8Array(buf)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function hmac(secret: string, data: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return b64url(await crypto.subtle.sign("HMAC", key, enc.encode(data)));
}

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

/** The Live AI unlock lasts a day; then the access code is asked for again. */
export const LIVE_TTL_MS = 1000 * 60 * 60 * 24;

export async function signSession(owner: string, secret: string, now = Date.now(), ttlMs = SESSION_TTL_MS) {
  const payload = `v1.${owner}.${now + ttlMs}`;
  return `${payload}.${await hmac(secret, payload)}`;
}

export async function verifySession(
  token: string | undefined,
  secret: string,
  now = Date.now(),
): Promise<{ owner: string } | null> {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 4 || parts[0] !== "v1") return null;
  const [v, owner, exp, sig] = parts;
  if (!/^[a-z0-9_-]{1,40}$/.test(owner)) return null;
  const expMs = Number(exp);
  if (!Number.isFinite(expMs) || expMs < now) return null;
  const expected = await hmac(secret, `${v}.${owner}.${exp}`);
  return safeEqual(sig, expected) ? { owner } : null;
}

export async function codesMatch(a: string, b: string, secret: string) {
  // Compare HMACs so the comparison time does not depend on the code.
  return safeEqual(await hmac(secret, `code:${a}`), await hmac(secret, `code:${b}`));
}
