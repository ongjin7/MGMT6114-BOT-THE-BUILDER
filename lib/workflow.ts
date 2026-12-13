/**
 * Pure, application-enforced workflow rules (no I/O; unit tested).
 * The model proposes; these rules decide what is allowed.
 */
import type { IdeateRequest, StageId } from "./schemas";
import type { ConversationTurn, Decision, ProjectData } from "./project-types";

export class WorkflowError extends Error {}

const clamp = (n: number): StageId => Math.min(6, Math.max(1, n)) as StageId;

/** Which stage(s) the AI reply may be at, given the architect's action. */
export function allowedReplyStages(req: IdeateRequest, current: StageId, hasTurns: boolean): StageId[] {
  switch (req.action) {
    case "start":
      if (hasTurns) throw new WorkflowError("This session has already started.");
      return [1];
    case "respond":
      if (!hasTurns) throw new WorkflowError("Start the session first.");
      if (!req.customInput && req.selectedOptionIds.length === 0) {
        throw new WorkflowError("Choose an option or write your own idea.");
      }
      // Stage 5 refinements stay in Stage 5; advancing uses keep_concept.
      if (current === 5) return [5];
      if (current === 6) return [5, 6];
      return Array.from(new Set([current, clamp(current + 1)]));
    case "keep_concept":
      if (current !== 5) throw new WorkflowError("You can keep the concept only during Evaluate & Refine.");
      return [6];
    case "refine_again":
      if (current !== 6) throw new WorkflowError("Refinement from confirmation is only available in Stage 6.");
      return [5];
    case "revisit":
      if (req.targetStage >= current) throw new WorkflowError("You can only revisit an earlier stage.");
      return [req.targetStage as StageId];
  }
}

/** Records the user's turn: decisions, superseding later decisions on revisit, archiving a confirmed concept. */
export function applyUserTurn(
  data: ProjectData,
  req: IdeateRequest,
  selected: { id: string; title: string }[],
  now: string,
): ProjectData {
  const next: ProjectData = structuredClone(data);
  const customInput = "customInput" in req ? req.customInput : "";
  const targetStage = req.action === "revisit" ? (req.targetStage as StageId) : undefined;

  const turn: ConversationTurn = {
    role: "user",
    stage: next.stage,
    action: req.action,
    selected,
    customInput,
    targetStage,
    at: now,
  };
  next.turns.push(turn);

  if (req.action === "revisit") {
    // Earlier decision reopened: later decisions no longer stand.
    next.decisions = next.decisions.map((d) =>
      d.stage >= req.targetStage ? { ...d, superseded: true } : d,
    );
  }
  if (req.action === "respond" || (req.action === "revisit" && customInput)) {
    const decision: Decision = {
      stage: req.action === "revisit" ? (req.targetStage as StageId) : next.stage,
      selected,
      customInput,
      at: now,
      superseded: false,
    };
    next.decisions.push(decision);
  }
  if (req.action === "keep_concept") {
    next.decisions.push({ stage: 5, selected: [{ id: "KEEP", title: "Keep the current concept" }], customInput: "", at: now, superseded: false });
  }

  // Any further co-creation invalidates a previously confirmed package. It is archived, not discarded.
  if (req.action !== "start" && next.concept) {
    next.archive.push({ ...next.concept, archivedAt: now, images: next.images });
    next.concept = null;
    next.images = {};
    next.pendingImages = {};
  }
  return next;
}

export function humanIdeas(decisions: Decision[]): string[] {
  return decisions.filter((d) => !d.superseded && d.customInput.trim()).map((d) => d.customInput.trim());
}

export function latestAssistant(data: ProjectData) {
  for (let i = data.turns.length - 1; i >= 0; i--) {
    const t = data.turns[i];
    if (t.role === "assistant") return t;
  }
  return null;
}

/** Confirmation is valid only for the current concept version, at Stage 6, when BOT marked it ready. */
export function assertCanConfirm(data: ProjectData, conceptVersion: number) {
  const last = latestAssistant(data);
  if (data.stage !== 6 || !last || last.stage !== 6) {
    throw new WorkflowError("Reach Stage 6 (Confirm) before generating the package.");
  }
  if (!last.reply.confirmationReady) {
    throw new WorkflowError("BOT has not presented a final summary to confirm yet.");
  }
  if (conceptVersion !== data.conceptVersion) {
    throw new WorkflowError("This confirmation is out of date. Review the latest concept summary.");
  }
}

/** Resolve selected option ids against the options BOT actually offered. */
export function resolveSelections(data: ProjectData, ids: string[]) {
  const last = latestAssistant(data);
  const offered = last?.reply.options ?? [];
  const unique = Array.from(new Set(ids.map((i) => i.trim().toUpperCase())));
  const selected = unique.map((id) => {
    const opt = offered.find((o) => o.id.trim().toUpperCase() === id);
    if (!opt) throw new WorkflowError(`Option ${id} is not available any more.`);
    return { id: opt.id, title: opt.title };
  });
  // The master prompt lets the architect combine options (e.g. A + C), so
  // multiple selections are always accepted; selectionMode is a UI hint.
  return selected;
}
