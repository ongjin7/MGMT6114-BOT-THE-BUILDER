import { NextResponse } from "next/server";
import { connection } from "next/server";
import { accessCode, aiMode } from "@/lib/server/env";

/** Public, non-sensitive: operating mode and whether sign-in needs a code (never the code itself). */
export async function GET() {
  await connection(); // evaluate per request, never at build time
  return NextResponse.json({ aiMode: aiMode(), codeRequired: accessCode() !== null }, { headers: { "Cache-Control": "no-store" } });
}
