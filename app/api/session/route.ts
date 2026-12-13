import { NextResponse } from "next/server";
import { requireSession } from "@/lib/server/auth";
import { isMockMode, storageMode } from "@/lib/server/env";
import { handle } from "@/lib/server/http";

export const GET = handle(async () => {
  const s = await requireSession();
  return NextResponse.json({
    user: { displayName: s.displayName, initials: s.initials },
    demoAccount: true,
    mockMode: isMockMode(),
    storage: storageMode(),
  });
});
