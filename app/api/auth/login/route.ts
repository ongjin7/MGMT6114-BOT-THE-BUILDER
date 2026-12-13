import { NextResponse } from "next/server";
import { z } from "zod";
import { accessCode, DEMO_OWNER, sessionSecret } from "@/lib/server/env";
import { handle, HttpError, readJson } from "@/lib/server/http";
import { codesMatch, SESSION_COOKIE, SESSION_TTL_MS, signSession } from "@/lib/session-token";

export const POST = handle(async (req: Request) => {
  const { code } = z.object({ code: z.string().max(200).optional() }).parse(await readJson(req, 2_000));
  const secret = await sessionSecret();
  const required = accessCode();
  // Without BOT_ACCESS_CODE, JO re-enters with one click. With it, the code must match.
  if (required) {
    // Small fixed delay slows brute-force attempts.
    await new Promise((r) => setTimeout(r, 400));
    if (!(await codesMatch((code ?? "").trim(), required, secret))) {
      throw new HttpError(401, "That access code is not correct.");
    }
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, await signSession(DEMO_OWNER.id, secret), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_MS / 1000,
  });
  return res;
});
