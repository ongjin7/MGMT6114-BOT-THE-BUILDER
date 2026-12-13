import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSession } from "@/lib/server/auth";
import { liveAvailable, ownerCode, sessionSecret } from "@/lib/server/env";
import { handle, HttpError, readJson } from "@/lib/server/http";
import { codesMatch, LIVE_COOKIE, LIVE_TTL_MS, signSession } from "@/lib/session-token";

/** Anyone with the shared access code (BOT_OWNER_CODE) unlocks Live AI for this browser for 24 hours. */
export const POST = handle(async (req: Request) => {
  await requireSession();
  const { code } = z.object({ code: z.string().max(200) }).parse(await readJson(req, 2_000));
  if (!liveAvailable()) throw new HttpError(409, "Live AI is not available: no OpenAI API key is configured on the server.");
  const expected = ownerCode();
  if (!expected) throw new HttpError(409, "Live AI isn't set up on this server yet (no access code configured). Demo Mode is available.", "live_unconfigured");
  const secret = await sessionSecret();
  await new Promise((r) => setTimeout(r, 400));
  if (!(await codesMatch(code.trim(), expected, secret))) throw new HttpError(401, "That access code isn't right — check it and try again.", "bad_code");
  const res = NextResponse.json({ ok: true, aiMode: "live" });
  res.cookies.set(LIVE_COOKIE, await signSession("live", secret, Date.now(), LIVE_TTL_MS), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: LIVE_TTL_MS / 1000,
  });
  return res;
});

/** Return this browser to Demo Mode. */
export async function DELETE() {
  const res = NextResponse.json({ ok: true, aiMode: "demo" });
  res.cookies.set(LIVE_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
  return res;
}
