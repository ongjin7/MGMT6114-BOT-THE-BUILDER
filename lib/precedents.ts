import type { ModelEvaluation } from "./schemas";
import type { Evaluation, Precedent } from "./project-types";

export function normaliseUrl(u: string): string | null {
  try {
    const url = new URL(u);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return `${url.hostname.replace(/^www\./, "")}${url.pathname.replace(/\/+$/, "")}`.toLowerCase();
  } catch {
    return null;
  }
}

/**
 * A precedent is "verified" only when its sourceUrl matches a page the web
 * search tool actually returned in this response. A URL the model wrote
 * without retrieval is dropped: no invented sources reach the architect.
 */
export function verifyPrecedents(
  evaluation: ModelEvaluation,
  retrieved: { url: string; title?: string | null }[],
  retrieval: Evaluation["retrieval"],
): Evaluation {
  const index = new Map<string, { url: string; title?: string | null }>();
  for (const r of retrieved) {
    const n = normaliseUrl(r.url);
    if (n) index.set(n, r);
  }
  const precedents: Precedent[] = evaluation.precedents.map((p) => {
    const n = p.sourceUrl ? normaliseUrl(p.sourceUrl) : null;
    const hit = n ? index.get(n) : undefined;
    if (hit && retrieval === "web_search") {
      return {
        name: p.name,
        location: p.location,
        resemblance: p.resemblance,
        difference: p.difference,
        status: "verified",
        sourceUrl: hit.url,
        sourceTitle: p.sourceTitle || hit.title || null,
      };
    }
    return {
      name: p.name,
      location: p.location,
      resemblance: p.resemblance,
      difference: p.difference,
      status: p.confidence === "checked" && !p.sourceUrl ? "unverified" : "uncertain",
      sourceUrl: null,
      sourceTitle: null,
    };
  });
  return { ...evaluation, precedents, retrieval };
}
