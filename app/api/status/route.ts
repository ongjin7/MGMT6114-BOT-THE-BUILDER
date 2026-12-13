import { NextResponse } from "next/server";
import { connection } from "next/server";
import { aiMode } from "@/lib/server/env";

/** Public, non-sensitive: which mode the server is in (shown on the sign-in page). */
export async function GET() {
  await connection(); // evaluate per request, never at build time
  return NextResponse.json({ aiMode: aiMode() }, { headers: { "Cache-Control": "no-store" } });
}
