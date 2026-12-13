import "server-only";
import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySession } from "@/lib/session-token";
import { DEMO_OWNER, sessionSecret } from "./env";
import { HttpError } from "./http";

export type Session = { owner: string; displayName: string; initials: string };

/** Validates the signed HttpOnly session cookie. Throws 401 if absent/invalid. */
export async function requireSession(): Promise<Session> {
  const jar = await cookies();
  const result = await verifySession(jar.get(SESSION_COOKIE)?.value, await sessionSecret());
  if (!result || result.owner !== DEMO_OWNER.id) {
    throw new HttpError(401, "Please sign in to continue.");
  }
  return { owner: DEMO_OWNER.id, displayName: DEMO_OWNER.displayName, initials: DEMO_OWNER.initials };
}
