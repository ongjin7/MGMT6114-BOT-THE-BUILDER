import { NextResponse } from "next/server";
import { connection } from "next/server";
import { optionalSession } from "@/lib/server/auth";
import { accessCode, aiModeFor, defaultModeIsLive, liveAvailable, ownerCode } from "@/lib/server/env";

/** Public, non-sensitive: mode for this browser and which gates exist (never any secret). */
export async function GET() {
  await connection(); // evaluate per request, never at build time
  const session = await optionalSession();
  return NextResponse.json(
    {
      aiMode: aiModeFor(session),
      codeRequired: accessCode() !== null,
      liveAvailable: liveAvailable(),
      liveUnlockable: liveAvailable() && !defaultModeIsLive() && ownerCode() !== null,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
