import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSession } from "@/lib/server/auth";
import { handle, HttpError, readJson } from "@/lib/server/http";
import { ai } from "@/lib/server/ai";
import { conceptInstructions, conversationMessages } from "@/lib/server/ai/prompt";
import { assertCanConfirm, humanIdeas, WorkflowError } from "@/lib/workflow";
import type { Evaluation } from "@/lib/project-types";
import {
  acquireRequestLock,
  assertRevision,
  commit,
  consumeQuota,
  loadOwned,
  releaseRequestLock,
  toClient,
} from "@/lib/server/projects/service";

export const maxDuration = 300;

const bodySchema = z.object({
  projectId: z.string().uuid(),
  revision: z.number().int(),
  conceptVersion: z.number().int(),
});

/** Produces the final text package — only after explicit confirmation of the current concept version. */
export const POST = handle(async (req: Request) => {
  const session = await requireSession();
  const body = bodySchema.parse(await readJson(req, 2_000));
  const rec = await loadOwned(session, body.projectId);

  // Idempotent: the same confirmed version is never regenerated.
  if (rec.data.concept && rec.data.concept.conceptVersion === body.conceptVersion) {
    return NextResponse.json({ project: toClient(rec) });
  }
  assertRevision(rec, body.revision);
  try {
    assertCanConfirm(rec.data, body.conceptVersion);
  } catch (e) {
    if (e instanceof WorkflowError) throw new HttpError(409, e.message, "workflow");
    throw e;
  }

  await consumeQuota(session, "concept");
  const locked = await acquireRequestLock(rec, body.revision);
  try {
    const provider = ai();
    const data = structuredClone(locked.data);
    const now = new Date().toISOString();
    data.turns.push({ role: "user", stage: 6, action: "confirm", selected: [{ id: "A", title: "Confirm and produce the final concept package" }], customInput: "", at: now });
    const messages = [
      ...conversationMessages(data),
      { role: "user" as const, content: `<architect_turn>\n${JSON.stringify({ action: "A. Confirm and produce the final concept package", at_stage: 6, selected_options: [{ id: "A", title: "Confirm and produce the final concept package" }], own_input: null })}\n</architect_turn>` },
    ];
    const pkg = await provider.conceptPackage(messages, conceptInstructions());

    // Precedents & verification come from the recorded Stage 5 evaluation, never re-invented here.
    let evaluation: Evaluation | null = null;
    for (let i = data.turns.length - 1; i >= 0; i--) {
      const t = data.turns[i];
      if (t.role === "assistant" && t.evaluation) {
        evaluation = t.evaluation;
        break;
      }
    }
    const decisions = data.decisions.filter((d) => !d.superseded);
    data.concept = {
      conceptVersion: data.conceptVersion,
      confirmedAt: now,
      pkg,
      evaluation,
      humanIdeas: humanIdeas(decisions),
      decisions,
      mock: provider.mock,
    };
    data.images = {};
    data.pendingImages = {};
    data.pendingRequest = null;
    const saved = await commit(locked, locked.revision, { data });
    return NextResponse.json({ project: toClient(saved) });
  } catch (e) {
    await releaseRequestLock(session, rec.id);
    throw e;
  }
});
