import { describe, expect, it } from "vitest";
import { allowedReplyStages, applyUserTurn, assertCanConfirm, humanIdeas, resolveSelections, WorkflowError } from "@/lib/workflow";
import { ideateRequestSchema } from "@/lib/schemas";
import { data } from "./fixtures";

const req = (o: object) => ideateRequestSchema.parse({ projectId: "6f1c2b0e-8a3e-4c55-9f1e-2a1b3c4d5e6f", revision: 1, ...o });

describe("stage transitions", () => {
  it("start only once, at stage 1", () => {
    expect(allowedReplyStages(req({ action: "start" }), 1, false)).toEqual([1]);
    expect(() => allowedReplyStages(req({ action: "start" }), 1, true)).toThrow(WorkflowError);
  });
  it("respond may stay or advance one stage, never skip", () => {
    expect(allowedReplyStages(req({ action: "respond", selectedOptionIds: ["A"] }), 2, true)).toEqual([2, 3]);
  });
  it("respond needs a selection or custom input", () => {
    expect(() => allowedReplyStages(req({ action: "respond" }), 2, true)).toThrow(/Choose an option/);
  });
  it("Stage 5 refinements stay in Stage 5; keep_concept advances to 6", () => {
    expect(allowedReplyStages(req({ action: "respond", customInput: "x" }), 5, true)).toEqual([5]);
    expect(allowedReplyStages(req({ action: "keep_concept" }), 5, true)).toEqual([6]);
    expect(() => allowedReplyStages(req({ action: "keep_concept" }), 3, true)).toThrow();
  });
  it("revisit must target an earlier stage", () => {
    expect(allowedReplyStages(req({ action: "revisit", targetStage: 2 }), 6, true)).toEqual([2]);
    expect(() => allowedReplyStages(req({ action: "revisit", targetStage: 6 }), 6, true)).toThrow();
  });
});

describe("applyUserTurn", () => {
  it("records custom input verbatim as a human idea", () => {
    const d = applyUserTurn(data(2), req({ action: "respond", customInput: "a lung that breathes" }), [], "now");
    expect(humanIdeas(d.decisions)).toEqual(["a lung that breathes"]);
  });
  it("revisiting supersedes decisions from that stage onward", () => {
    let d = data(4);
    d.decisions = [
      { stage: 2, selected: [{ id: "A", title: "x" }], customInput: "", at: "1", superseded: false },
      { stage: 3, selected: [], customInput: "idea", at: "2", superseded: false },
    ];
    d = applyUserTurn(d, req({ action: "revisit", targetStage: 3 }), [], "3");
    expect(d.decisions.map((x) => x.superseded)).toEqual([false, true]);
    expect(humanIdeas(d.decisions)).toEqual([]);
  });
  it("archives (never discards) a confirmed package when the concept changes", () => {
    const d0 = data(6);
    d0.concept = { conceptVersion: 1, confirmedAt: "t", pkg: {} as never, evaluation: null, humanIdeas: [], decisions: [], mock: true };
    d0.images = { day: { key: "projects/x/day.jpg", contentType: "image/jpeg", bytes: 1, createdAt: "t", kind: "day", conceptVersion: 1, mock: true } };
    const d = applyUserTurn(d0, req({ action: "refine_again" }), [], "now");
    expect(d.concept).toBeNull();
    expect(d.images).toEqual({});
    expect(d.archive).toHaveLength(1);
    expect(d.archive[0].images.day?.key).toBe("projects/x/day.jpg");
  });
});

describe("confirmation", () => {
  it("requires Stage 6, a ready summary and the current concept version", () => {
    expect(() => assertCanConfirm(data(6, 7), 7)).not.toThrow();
    expect(() => assertCanConfirm(data(6, 7), 6)).toThrow(/out of date/);
    expect(() => assertCanConfirm(data(5, 7), 7)).toThrow(/Stage 6/);
  });
});

describe("resolveSelections", () => {
  it("accepts only offered options and allows combinations", () => {
    expect(resolveSelections(data(2), ["a", "B"])).toEqual([
      { id: "A", title: "Alpha" },
      { id: "B", title: "Beta" },
    ]);
    expect(() => resolveSelections(data(2), ["Z"])).toThrow(/not available/);
  });
});
