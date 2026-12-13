import { NextResponse } from "next/server";
import { requireSession } from "@/lib/server/auth";
import { handle, HttpError, readJson } from "@/lib/server/http";
import { config } from "@/lib/server/env";
import { ai } from "@/lib/server/ai";
import { conversationMessages, ideationInstructions, stageNote } from "@/lib/server/ai/prompt";
import { ideateRequestSchema, type StageId } from "@/lib/schemas";
import type { ProjectData } from "@/lib/project-types";
import { verifyPrecedents } from "@/lib/precedents";
import { allowedReplyStages, applyUserTurn, resolveSelections, WorkflowError } from "@/lib/workflow";
import { stores } from "@/lib/server/projects/store";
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

/** Initialises and continues the six-stage co-creation session. */
export const POST = handle(async (req: Request) => {
  const session = await requireSession();
  const body = ideateRequestSchema.parse(await readJson(req, 16_000));
  const rec = await loadOwned(session, body.projectId);
  assertRevision(rec, body.revision);

  let allowed: StageId[];
  let selected: { id: string; title: string }[] = [];
  const hasTurns = rec.data.turns.some((t) => t.role === "assistant");
  try {
    allowed = allowedReplyStages(body, rec.data.stage, hasTurns);
    if (body.action === "respond") selected = resolveSelections(rec.data, body.selectedOptionIds);
  } catch (e) {
    if (e instanceof WorkflowError) throw new HttpError(400, e.message, "workflow");
    throw e;
  }

  await consumeQuota(session, "ideate");
  const locked = await acquireRequestLock(rec, body.revision);

  try {
    const provider = ai();
    let data: ProjectData = structuredClone(locked.data);

    // One-time vision analysis of the site references, kept separate as observed / inferred / unknown.
    if (body.action === "start" && !data.siteAnalysis && (data.uploads.site_plan || data.uploads.location_map)) {
      const refs = [];
      for (const kind of ["site_plan", "location_map"] as const) {
        const a = data.uploads[kind];
        if (!a) continue;
        const bytes = await stores().assets.getBytes(a.key);
        if (bytes) refs.push({ label: kind === "site_plan" ? "Site plan" : "Location map / surroundings", bytes, contentType: a.contentType });
      }
      if (refs.length) {
        data.siteAnalysis = await provider.analyseSite(JSON.stringify(data.brief), refs);
        data.siteAnalysisMock = provider.mock;
      }
    }

    const now = new Date().toISOString();
    data = applyUserTurn(data, body, selected, now);
    const webSearch = allowed.includes(5) && config.webSearch && !provider.mock;
    const messages = [...conversationMessages(data), { role: "developer" as const, content: stageNote(allowed, webSearch) }];

    let result = await provider.ideate(messages, ideationInstructions(), webSearch);
    if (!allowed.includes(result.reply.stage as StageId)) {
      // One corrective retry; the application, not the model, decides stage transitions.
      messages.push({
        role: "developer",
        content: `PLATFORM NOTE: Your previous reply used Stage ${result.reply.stage}, which is not allowed now. ${stageNote(allowed, webSearch)}`,
      });
      result = await provider.ideate(messages, ideationInstructions(), webSearch);
      if (!allowed.includes(result.reply.stage as StageId)) {
        throw new HttpError(502, "BOT's reply did not follow the stage rules. Please retry.", "ai_stage");
      }
    }

    const reply = result.reply;
    const stage = reply.stage as StageId;
    if (stage !== 6) reply.confirmationReady = false;
    reply.options = reply.options.slice(0, 5);
    const evaluation = reply.evaluation
      ? verifyPrecedents(reply.evaluation, result.retrieved, provider.mock ? "mock" : result.retrieval)
      : null;

    data.conceptVersion += 1;
    data.turns.push({ role: "assistant", stage, reply, evaluation, conceptVersion: data.conceptVersion, mock: provider.mock, at: new Date().toISOString() });
    data.stage = stage;
    data.pendingRequest = null;

    const saved = await commit(locked, locked.revision, { data });
    return NextResponse.json({ project: toClient(saved) });
  } catch (e) {
    await releaseRequestLock(session, rec.id);
    throw e;
  }
});
