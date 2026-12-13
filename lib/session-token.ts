/**
 * HMAC-signed session tokens using Web Crypto, so they work in both the proxy
 * and Node route handlers. Format: v1.<owner>.<expiresAtMs>.<base64url sig>
 */
export const SESSION_COOKIE = "bot_session";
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

export async function signSession(owner: string, secret: string, now = Date.now()) {
  const payload = `v1.${owner}.${now + SESSION_TTL_MS}`;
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
