import { NextResponse } from "next/server";
import { requireSession } from "@/lib/server/auth";
import { aiMode, storageMode } from "@/lib/server/env";
import { handle } from "@/lib/server/http";

export const GET = handle(async () => {
  const s = await requireSession();
  return NextResponse.json({
    user: { displayName: s.displayName, initials: s.initials },
    demoAccount: true,
    aiMode: aiMode(),
    storage: storageMode(),
  });
});
