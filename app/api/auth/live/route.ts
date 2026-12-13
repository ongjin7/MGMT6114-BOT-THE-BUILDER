import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSession } from "@/lib/server/auth";
import { liveAvailable, ownerCode, sessionSecret } from "@/lib/server/env";
import { handle, HttpError, readJson } from "@/lib/server/http";
import { codesMatch, LIVE_COOKIE, SESSION_TTL_MS, signSession } from "@/lib/session-token";

/** Owner unlocks Live AI Mode for this browser with BOT_OWNER_CODE. */
export const POST = handle(async (req: Request) => {
  await requireSession();
  const { code } = z.object({ code: z.string().max(200) }).parse(await readJson(req, 2_000));
  if (!liveAvailable()) throw new HttpError(409, "Live AI is not available: no OpenAI API key is configured on the server.");
  const expected = ownerCode();
  if (!expected) throw new HttpError(409, "Live AI unlock is not set up. The owner must set BOT_OWNER_CODE in Vercel.");
  const secret = await sessionSecret();
  await new Promise((r) => setTimeout(r, 400));
  if (!(await codesMatch(code.trim(), expected, secret))) throw new HttpError(401, "That owner code is not correct.");
  const res = NextResponse.json({ ok: true, aiMode: "live" });
  res.cookies.set(LIVE_COOKIE, await signSession("live", secret), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_MS / 1000,
  });
  return res;
});

/** Return this browser to Demo Mode. */
export async function DELETE() {
  const res = NextResponse.json({ ok: true, aiMode: "demo" });
  res.cookies.set(LIVE_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
  return res;
}
