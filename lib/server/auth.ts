import "server-only";
import { cookies } from "next/headers";
import { LIVE_COOKIE, SESSION_COOKIE, verifySession } from "@/lib/session-token";
import { DEMO_OWNER, sessionSecret } from "./env";
import { HttpError } from "./http";

export type Session = { owner: string; displayName: string; initials: string; live: boolean };

async function read(): Promise<Session | null> {
  const jar = await cookies();
  const secret = await sessionSecret();
  const result = await verifySession(jar.get(SESSION_COOKIE)?.value, secret);
  if (!result || result.owner !== DEMO_OWNER.id) return null;
  // Separate signed cookie set only after the owner enters BOT_OWNER_CODE.
  const live = (await verifySession(jar.get(LIVE_COOKIE)?.value, secret))?.owner === "live";
  return { owner: DEMO_OWNER.id, displayName: DEMO_OWNER.displayName, initials: DEMO_OWNER.initials, live };
}

/** Validates the signed HttpOnly session cookie. Throws 401 if absent/invalid. */
export async function requireSession(): Promise<Session> {
  const s = await read();
  if (!s) throw new HttpError(401, "Please sign in to continue.");
  return s;
}

/** Session if present, else null (for public status). */
export async function optionalSession(): Promise<Session | null> {
  try {
    return await read();
  } catch {
    return null;
  }
}
