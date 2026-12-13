"use client";
import type { ClientProject, ProjectSummary } from "@/lib/project-types";

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
    public issues?: { path: string; message: string }[],
  ) {
    super(message);
  }
}

async function request<T>(url: string, init?: RequestInit & { timeoutMs?: number }): Promise<T> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), init?.timeoutMs ?? 310_000);
  let res: Response;
  try {
    res = await fetch(url, { ...init, signal: ctrl.signal, credentials: "same-origin" });
  } catch (e) {
    throw new ApiError(
      (e as Error).name === "AbortError" ? "The request timed out. Please retry." : "Network error — check your connection and retry.",
      0,
    );
  } finally {
    clearTimeout(t);
  }
  if (res.status === 401 && typeof window !== "undefined" && !url.includes("/auth/")) {
    // Hard redirect: the session expired mid-request, outside any component.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = `/login?next=${encodeURIComponent(location.pathname + location.search)}`;
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(body.error ?? `Request failed (${res.status})`, res.status, body.code, body.issues);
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
  createProject: (brief: unknown, opts: { demo?: boolean; journey?: "A" | "B" | "C" } = {}) =>
    request<P>("/api/projects", json("POST", { brief, ...(opts.demo ? { demo: true } : {}), ...(opts.journey ? { journey: opts.journey } : {}) })),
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
  studio: (body: Record<string, unknown>) => request<P & { cached?: boolean }>("/api/studio", json("POST", body)),
  /** Final confirmation — no AI call; builds the package from the BUILD review. */
  confirm: (projectId: string, revision: number, developmentId: string) =>
    request<P>("/api/concept", json("POST", { projectId, revision, developmentId })),
  restartProject: (id: string, revision: number) => request<P>(`/api/projects/${id}`, json("PATCH", { action: "restart", revision })),
  unlockLive: (code: string) => request<{ ok: true }>("/api/auth/live", json("POST", { code })),
  lockLive: () => request<{ ok: true }>("/api/auth/live", { method: "DELETE" }),
  /** REMIX concept sketches (Live: one image request; Demo: captured journey sketch). */
  sketch: (projectId: string, target: "set" | "concept" | "dev", id: string, redraw = false) =>
    request<P & { cached?: boolean }>("/api/sketch", { ...json("POST", { projectId, target, id, redraw }), timeoutMs: 300_000 }),
  demoJourneys: () => request<{ journeys: DemoJourney[] }>("/api/demo-journeys"),
  removeJourney: (slot: "A" | "B" | "C") => request<{ ok: true; journeys: DemoJourney[] }>(`/api/demo-journeys?slot=${slot}`, { method: "DELETE" }),
  captureJourney: (projectId: string, slot: "A" | "B" | "C") =>
    request<{ ok: true; slot: string; images: number }>("/api/demo-journeys", { ...json("POST", { projectId, slot }), timeoutMs: 120_000 }),
  image: (projectId: string, kind: string, conceptVersion: number) =>
    request<P>("/api/images", json("POST", { projectId, kind, conceptVersion })),
};

export type DemoJourney = {
  slot: "A" | "B" | "C";
  ingredients: string[];
  concept: string | null;
  buildingType: string;
  moves: string[];
  views: string[];
  cover: string | null;
  capturedAt: string;
};

/** Keeps whichever project snapshot is newest (parallel requests can resolve out of order). */
export function newest(a: ClientProject | null, b: ClientProject): ClientProject {
  return !a || a.id !== b.id || b.revision >= a.revision ? b : a;
}
