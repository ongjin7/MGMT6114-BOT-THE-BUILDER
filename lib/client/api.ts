"use client";
import type { ClientProject, ProjectSummary } from "@/lib/project-types";
import type { Ingredient } from "@/lib/v2/types";

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
    public issues?: { path: string; message: string }[],
    /** Server request reference for tracing a failure in the logs. */
    public ref?: string,
  ) {
    super(message);
  }
}

/** Demo and no-AI requests are quick; Live AI requests may take minutes but never longer than the server allows. */
export const TIMEOUT = { quick: 45_000, live: 295_000 };

async function request<T>(url: string, init?: RequestInit & { timeoutMs?: number }): Promise<T> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), init?.timeoutMs ?? TIMEOUT.quick);
  const ref = (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}${Math.random()}`).replace(/[^\w-]/g, "").slice(0, 12);
  const headers = new Headers(init?.headers);
  headers.set("x-request-id", ref);
  let res: Response;
  try {
    res = await fetch(url, { ...init, headers, signal: ctrl.signal, credentials: "same-origin" });
  } catch (e) {
    throw new ApiError(
      (e as Error).name === "AbortError"
        ? "This is taking longer than it should, so BOT stopped waiting. Your earlier work is safe — check back or retry."
        : "Network error — check your connection and retry. Your earlier work is safe.",
      0,
      (e as Error).name === "AbortError" ? "client_timeout" : "network",
      undefined,
      ref,
    );
  } finally {
    clearTimeout(t);
  }
  if (res.status === 401 && typeof window !== "undefined" && !url.includes("/auth/")) {
    // Hard redirect: the session expired mid-request, outside any component.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = `/login?next=${encodeURIComponent(location.pathname + location.search)}`;
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    // Platform errors (e.g. a function time-out) arrive without our JSON body.
    const fallback =
      res.status === 504 ? "The server ran out of time on this step. Your earlier work is safe — you can retry just this step." : `The server could not complete this step (${res.status}). Please retry.`;
    throw new ApiError(body?.error ?? fallback, res.status, body?.code ?? (res.status === 504 ? "gateway_timeout" : undefined), body?.issues, body?.ref ?? ref);
  }
  if (body === null) throw new ApiError("The server's reply could not be read. Please retry.", res.status, "bad_response", undefined, ref);
  return body as T;
}

const json = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

type P = { project: ClientProject };

export const api = {
  session: () =>
    request<{ user: { displayName: string; initials: string }; demoAccount: boolean; aiMode: "demo" | "live"; liveUnlockable: boolean; storage: "cloud" | "local" }>(
      "/api/session",
    ),
  status: () => request<{ aiMode: "demo" | "live"; codeRequired: boolean; liveAvailable: boolean; liveUnlockable: boolean }>("/api/status"),
  login: (code?: string) => request<{ ok: true }>("/api/auth/login", json("POST", code ? { code } : {})),
  logout: () => request<{ ok: true }>("/api/auth/logout", { method: "POST" }),
  listProjects: () => request<{ projects: ProjectSummary[] }>("/api/projects"),
  deleteProject: (id: string) => request<{ deleted: string; images: number }>(`/api/projects/${id}`, { method: "DELETE" }),
  createProject: (brief: unknown, opts: { demo?: boolean; journey?: "A" | "B" | "C" | "D"; mode?: "demo" | "live" } = {}) =>
    request<P>("/api/projects", json("POST", { brief, ...(opts.demo ? { demo: true } : {}), ...(opts.journey ? { journey: opts.journey } : {}), ...(opts.mode ? { mode: opts.mode } : {}) })),
  getProject: (id: string) => request<P>(`/api/projects/${id}`),
  saveProject: (id: string, revision: number, name: string) =>
    request<P>(`/api/projects/${id}`, json("PATCH", { action: "save", revision, name })),
  renameProject: (id: string, revision: number, name: string) =>
    request<P>(`/api/projects/${id}`, json("PATCH", { action: "rename", revision, name })),
  forkProject: (id: string, revision: number) => request<P>(`/api/projects/${id}`, json("PATCH", { action: "fork", revision })),
  upload: (id: string, kind: string, file: Blob, width: number, height: number, refType?: string) => {
    const fd = new FormData();
    fd.set("kind", kind);
    if (refType) fd.set("refType", refType);
    fd.set("file", file, `${kind}.jpg`);
    fd.set("width", String(width));
    fd.set("height", String(height));
    return request<P>(`/api/projects/${id}/uploads`, { method: "POST", body: fd, timeoutMs: 60_000 });
  },
  /** V2 studio actions. Returns cached:true when no AI call was needed. */
  studio: (body: Record<string, unknown>, live = false) => request<P & { cached?: boolean }>("/api/studio", { ...json("POST", body), timeoutMs: live ? TIMEOUT.live : TIMEOUT.quick }),
  /** Before blending: one sentence on what the selected ingredients could become (Live: light model). */
  blendPreview: (projectId: string, ingredients: unknown[]) =>
    request<{ preview: string; ai: boolean }>("/api/blend-preview", { ...json("POST", { projectId, ingredients }), timeoutMs: 45_000 }),
  /** Final confirmation — no AI call; builds the package from the BUILD review. */
  confirm: (projectId: string, revision: number, developmentId: string) =>
    request<P>("/api/concept", json("POST", { projectId, revision, developmentId })),
  restartProject: (id: string, revision: number) => request<P>(`/api/projects/${id}`, json("PATCH", { action: "restart", revision })),
  unlockLive: (code: string) => request<{ ok: true }>("/api/auth/live", json("POST", { code })),
  lockLive: () => request<{ ok: true }>("/api/auth/live", { method: "DELETE" }),
  /** REMIX concept sketches (Live: one image request; Demo: captured journey sketch). */
  sketch: (projectId: string, target: "set" | "concept" | "dev", id: string, redraw = false) =>
    request<P & { cached?: boolean }>("/api/sketch", { ...json("POST", { projectId, target, id, redraw }), timeoutMs: TIMEOUT.live }),
  demoJourneys: () => request<{ journeys: DemoJourney[]; all?: DemoJourney[] }>("/api/demo-journeys"),
  updateJourney: (slot: "A" | "B" | "C" | "D", change: { publish?: boolean; name?: string; subtitle?: string }) =>
    request<{ ok: true; journeys: DemoJourney[]; all: DemoJourney[] }>("/api/demo-journeys", json("PATCH", { slot, ...change })),
  removeJourney: (slot: "A" | "B" | "C" | "D") => request<{ ok: true; journeys: DemoJourney[]; all?: DemoJourney[] }>(`/api/demo-journeys?slot=${slot}`, { method: "DELETE" }),
  captureJourney: (projectId: string, slot: "A" | "B" | "C" | "D") =>
    request<{ ok: true; slot: string; images: number }>("/api/demo-journeys", { ...json("POST", { projectId, slot }), timeoutMs: 120_000 }),
  image: (projectId: string, kind: string, conceptVersion: number, live = false) =>
    request<P>("/api/images", { ...json("POST", { projectId, kind, conceptVersion }), timeoutMs: live ? TIMEOUT.live : TIMEOUT.quick }),
};

export type DemoJourney = {
  slot: "A" | "B" | "C" | "D";
  ingredients: string[];
  concept: string | null;
  buildingType: string;
  moves: string[];
  views: string[];
  cover: string | null;
  capturedAt: string;
  name: string | null;
  published: boolean;
  operator: string | null;
  corrections: number;
  subtitle: string | null;
  brief: Record<string, unknown>;
  siteReferences: number;
  siteRefs?: { url: string; label: string }[];
  path: { ingredients: string[]; ingredientCards?: Ingredient[]; concepts: string[]; powerUps: string[]; twist?: string | null; borrowDomain?: string | null; result: string | null; refinement?: string | null; refined?: string | null };
};

/** Keeps whichever project snapshot is newest (parallel requests can resolve out of order). */
export function newest(a: ClientProject | null, b: ClientProject): ClientProject {
  return !a || a.id !== b.id || b.revision >= a.revision ? b : a;
}
