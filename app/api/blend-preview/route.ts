import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSession } from "@/lib/server/auth";
import { handle, HttpError, readJson } from "@/lib/server/http";
import { aiModeFor } from "@/lib/server/env";
import { resolveProvider } from "@/lib/server/ai";
import { composePreview } from "@/lib/server/ai/studio";
import { loadOwned } from "@/lib/server/projects/service";
import { tagTrace, takeUsage } from "@/lib/server/trace";
import { stores } from "@/lib/server/projects/store";
import { ICONS, DISTANCES } from "@/lib/v2/types";
import type { Ingredient } from "@/lib/v2/types";

export const maxDuration = 60;

const body = z.object({
  projectId: z.string().uuid(),
  ingredients: z
    .array(
      z.object({
        id: z.string().max(40),
        name: z.string().trim().min(1).max(60),
        principle: z.string().trim().max(120).default(""),
        icon: z.enum(ICONS).default("spark"),
        distance: z.enum(DISTANCES).default("middle"),
        origin: z.enum(["human", "ai", "library"]),
        means: z.string().trim().max(240).optional(),
        adds: z.string().trim().max(120).optional(),
      }),
    )
    .min(1)
    .max(8),
});

/**
 * "What could this blend become?" before LET'S CREATE. Read-only: never changes the project.
 * Live builds (with Live AI unlocked) ask the light model for one sentence; one ingredient and every
 * Demo build use the ingredients' own saved copy — no AI call.
 */
export const POST = handle(async (req: Request) => {
  const session = await requireSession();
  const b = body.parse(await readJson(req, 8_000));
  const rec = await loadOwned(session, b.projectId);
  const mode = rec.data.v2?.mode ?? "demo";
  tagTrace({ projectId: rec.id, mode });
  const ings = b.ingredients as Ingredient[];
  if (ings.length < 2) return NextResponse.json({ preview: composePreview(ings), ai: false });
  if (mode === "live" && aiModeFor(session) !== "live") throw new HttpError(403, "Live AI is locked on this browser.", "live_locked");
  const provider = await resolveProvider(mode, rec.data.v2?.demoJourney);
  try {
    return NextResponse.json(await provider.preview({ brief: rec.data.brief, ingredients: ings }));
  } finally {
    // Its cost goes to the separate spend log, never into the project (no revision change).
    for (const u of takeUsage())
      await stores()
        .spend.record({ at: u.at, owner: session.owner, projectId: rec.id, operation: "blend_preview", model: u.model, ok: u.ok, inputTokens: u.inputTokens, outputTokens: u.outputTokens, estUsd: u.estUsd })
        .catch((e) => console.error("[spend-log] could not record blend preview usage", e));
  }
});
