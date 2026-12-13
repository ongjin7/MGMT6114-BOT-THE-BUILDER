import { describe, expect, it } from "vitest";
import { verifyPrecedents } from "@/lib/precedents";
import type { ModelEvaluation } from "@/lib/schemas";

const ev = (precedents: ModelEvaluation["precedents"]): ModelEvaluation => ({
  originality: "", interestingness: "", usefulness: "", integrativeDepth: "", preliminaryFeasibility: "",
  strongestFeature: "", unresolvedWeakness: "", noveltyScore: 3, noveltyReasoning: "",
  precedents,
  fitWithPractice: { verdict: "deliverable", explanation: "", assumptions: "" },
});
const p = (sourceUrl: string | null, confidence: "checked" | "uncertain" = "checked") => ({
  name: "X", location: null, resemblance: "", difference: "", sourceUrl, sourceTitle: null, confidence,
});

describe("verifyPrecedents", () => {
  it("marks verified only when the URL was actually retrieved by web search", () => {
    const out = verifyPrecedents(ev([p("https://www.example.org/a/")]), [{ url: "https://example.org/a" }], "web_search");
    expect(out.precedents[0].status).toBe("verified");
    expect(out.precedents[0].sourceUrl).toBe("https://example.org/a");
  });
  it("drops URLs the model wrote without retrieval", () => {
    const out = verifyPrecedents(ev([p("https://invented.example/x")]), [{ url: "https://other.org" }], "web_search");
    expect(out.precedents[0].status).toBe("uncertain");
    expect(out.precedents[0].sourceUrl).toBeNull();
  });
  it("never verifies without live retrieval", () => {
    const out = verifyPrecedents(ev([p("https://example.org/a")]), [{ url: "https://example.org/a" }], "unavailable");
    expect(out.precedents[0].status).not.toBe("verified");
  });
  it("rejects non-http URLs", () => {
    const out = verifyPrecedents(ev([p("javascript:alert(1)")]), [{ url: "javascript:alert(1)" }], "web_search");
    expect(out.precedents[0].sourceUrl).toBeNull();
  });
});
