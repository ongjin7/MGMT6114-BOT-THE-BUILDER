import "server-only";
import { siteRefs } from "@/lib/site-refs";
import { randomBytes, randomUUID } from "node:crypto";
import type { AiUsage } from "@/lib/project-types";
import type { Brief, ImageKind } from "@/lib/schemas";
import type {
  AssetRef,
  ClientProject,
  ImageAsset,
  ProjectData,
  ProjectRecord,
  ProjectSummary,
} from "@/lib/project-types";
import type { Session } from "../auth";
import { HttpError } from "../http";
import { aiModeFor } from "../env";
import { emptyV2 } from "@/lib/v2/logic";
import { stores } from "./store";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function emptyData(brief: Brief): ProjectData {
  return {
    brief,
    uploads: {},
    siteAnalysis: null,
    siteAnalysisMock: false,
    stage: 1,
    conceptVersion: 0,
    turns: [],
    decisions: [],
    concept: null,
    images: {},
    archive: [],
    pendingImages: {},
    pendingRequest: null,
    savedRevision: null,
  };
}

export async function createProject(session: Session, brief: Brief, base?: Partial<ProjectData>, forceMode?: "demo"): Promise<ProjectRecord> {
  const now = new Date().toISOString();
  const rec: ProjectRecord = {
    id: randomUUID(),
    owner: session.owner, // server-assigned owner
    name: null,
    status: "draft",
    revision: 1,
    createdAt: now,
    updatedAt: now,
    // V2 studio; the build's mode is fixed now and never switches or falls back.
    data: { ...emptyData(brief), ...base, v2: emptyV2(forceMode ?? aiModeFor(session)) },
  };
  await stores().projects.insert(rec);
  return rec;
}

/** Loads a project only if it belongs to the session owner; otherwise 404 (no existence leak). */
export async function loadOwned(session: Session, id: string): Promise<ProjectRecord> {
  if (!UUID.test(id)) throw new HttpError(404, "Project not found.");
  const rec = await stores().projects.get(id, session.owner);
  if (!rec) throw new HttpError(404, "Project not found.");
  return rec;
}

/**
 * Applies a change with optimistic concurrency. A stale or duplicate request
 * (expectedRevision ≠ stored revision) is rejected with 409.
 */
export async function commit(
  rec: ProjectRecord,
  expectedRevision: number,
  patch: Partial<Pick<ProjectRecord, "name" | "status" | "data">>,
): Promise<ProjectRecord> {
  const next: ProjectRecord = {
    ...rec,
    ...patch,
    revision: expectedRevision + 1,
    updatedAt: new Date().toISOString(),
  };
  const ok = await stores().projects.update(next, expectedRevision);
  if (!ok) {
    throw new HttpError(409, "This project changed in another tab or request. Reloading the latest version.", "stale");
  }
  return next;
}

export function assertRevision(rec: ProjectRecord, revision: number) {
  if (rec.revision !== revision) {
    throw new HttpError(409, "This view is out of date — another request already updated the project.", "stale");
  }
}

export function newAssetKey(projectId: string, label: string, contentType: string) {
  const ext = contentType === "image/png" ? "png" : contentType === "image/webp" ? "webp" : contentType === "image/svg+xml" ? "svg" : "jpg";
  return `projects/${projectId}/${label}-${randomBytes(6).toString("hex")}.${ext}`;
}

export async function putAsset(projectId: string, label: string, bytes: Uint8Array, contentType: string): Promise<AssetRef> {
  const key = newAssetKey(projectId, label, contentType);
  // The bytes are often a paid generation: retry the upload (same key, so a repeat is harmless)
  // instead of failing the request and making the architect pay to generate it again.
  for (let attempt = 1; ; attempt++) {
    try {
      await stores().assets.put(key, bytes, contentType);
      break;
    } catch (e) {
      if (attempt >= 3) throw e;
      await new Promise((r) => setTimeout(r, attempt * 1500));
    }
  }
  return { key, contentType, bytes: bytes.byteLength, createdAt: new Date().toISOString() };
}

/** A stored image copied inside storage (Demo replays): no download and re-upload of multi-MB files. */
export async function copyAsset(projectId: string, label: string, fromKey: string, contentType: string, size: number): Promise<AssetRef> {
  const key = newAssetKey(projectId, label, contentType);
  for (let attempt = 1; ; attempt++) {
    try {
      await stores().assets.copy(fromKey, key);
      break;
    } catch (e) {
      if (attempt >= 3) throw e;
      await new Promise((r) => setTimeout(r, attempt * 1500));
    }
  }
  return { key, contentType, bytes: size, createdAt: new Date().toISOString() };
}

export function assetUrl(key: string) {
  // Authorised proxy URL; ownership is checked on every request.
  const [, projectId, file] = key.split("/");
  return `/api/assets/${projectId}/${encodeURIComponent(file)}`;
}

/** All asset keys a project legitimately references (used to authorise asset reads). */
export function referencedKeys(data: ProjectData): Set<string> {
  const keys = new Set<string>();
  for (const a of Object.values(data.uploads)) if (a) keys.add(a.key);
  for (const a of Object.values(data.images)) if (a) keys.add(a.key);
  for (const arc of data.archive) for (const a of Object.values(arc.images)) if (a) keys.add(a.key);
  for (const sk of Object.values(data.v2?.sketches ?? {})) if (sk.asset) keys.add(sk.asset.key);
  for (const h of data.imageHistory ?? []) keys.add(h.asset.key);
  return keys;
}

const withUrls = <T extends AssetRef>(m: Partial<Record<string, T>>) =>
  Object.fromEntries(
    Object.entries(m)
      .filter(([, v]) => !!v)
      .map(([k, v]) => [k, { ...(v as T), url: assetUrl((v as T).key) }]),
  );

export function toClient(rec: ProjectRecord, session?: Session | null): ClientProject {
  const { owner: _owner, data, ...rest } = rec;
  void _owner;
  return {
    ...rest,
    data: {
      ...data,
      // A request killed by the platform can leave its lock behind; once expired it is NOT "in progress".
      pendingRequest: isLocked(data.pendingRequest) ? data.pendingRequest : null,
      pendingImages: Object.fromEntries(Object.entries(data.pendingImages).filter(([, at]) => isLocked(at))) as typeof data.pendingImages,
      ...(data.v2 ? { v2: { ...data.v2, sketchPending: Object.fromEntries(Object.entries(data.v2.sketchPending ?? {}).filter(([, at]) => isLocked(at))) } } : {}),
      uploads: withUrls(data.uploads),
      images: withUrls(data.images) as ClientProject["data"]["images"],
      archive: data.archive.map((a) => ({ ...a, images: withUrls(a.images) as ClientProject["data"]["images"] })),
    },
    // Demo builds are never saved, so there is nothing "unsaved" to warn about.
    unsavedChanges: data.v2?.mode === "demo" ? false : rec.status !== "saved" || rec.data.savedRevision !== rec.revision,
    aiMode: aiModeFor(session ?? null),
    projectMode: data.v2?.mode ?? "legacy",
  };
}

export function toSummary(rec: ProjectRecord): ProjectSummary {
  const img: ImageAsset | undefined =
    rec.data.images.day ?? rec.data.images.concept_sheet ?? rec.data.archive.at(-1)?.images.day;
  // Otherwise the latest concept sketch (the version being developed, else any concept).
  const v2 = rec.data.v2;
  const sketch = v2 ? (v2.activeDevelopmentId ? v2.sketches?.[v2.activeDevelopmentId]?.asset : undefined) ?? Object.values(v2.sketches ?? {}).find((s) => s.asset)?.asset : undefined;
  const cover = img ?? sketch ?? siteRefs(rec.data.uploads)[0];
  return {
    id: rec.id,
    name: rec.name ?? "Untitled build",
    buildingType: rec.data.brief.buildingType,
    location: rec.data.brief.location,
    updatedAt: rec.updatedAt,
    stage: rec.data.stage,
    coverUrl: cover ? assetUrl(cover.key) : null,
    conceptName: rec.data.concept?.pkg.conceptName ?? null,
  };
}

/** Creates an independent copy (new stable id, copied assets) for "Save as new project". */
export async function duplicateProject(session: Session, rec: ProjectRecord, name: string): Promise<ProjectRecord> {
  const id = randomUUID();
  const { assets, projects } = stores();
  const data: ProjectData = structuredClone(rec.data);
  const remap = async <T extends AssetRef>(a: T | undefined): Promise<T | undefined> => {
    if (!a) return a;
    const file = a.key.split("/")[2];
    const key = `projects/${id}/${file}`;
    await assets.copy(a.key, key);
    return { ...a, key };
  };
  for (const k of Object.keys(data.uploads) as (keyof ProjectData["uploads"])[]) data.uploads[k] = await remap(data.uploads[k]);
  for (const k of Object.keys(data.images) as ImageKind[]) data.images[k] = await remap(data.images[k]);
  for (const arc of data.archive) for (const k of Object.keys(arc.images) as ImageKind[]) arc.images[k] = await remap(arc.images[k]);
  data.pendingImages = {};
  const now = new Date().toISOString();
  data.savedRevision = 1;
  const copy: ProjectRecord = { id, owner: session.owner, name, status: "saved", revision: 1, createdAt: now, updatedAt: now, data };
  await projects.insert(copy);
  return copy;
}

/**
 * Re-reads and re-applies a change until it lands (for server-internal updates
 * such as parallel image results that must not clobber each other).
 */
/**
 * Wraps a change that adds or replaces images (views on request, approved regenerations): a project that
 * was saved and unchanged stays saved — new pictures of the same design are not an edit to save again.
 */
export function keepingSaved(fn: (data: ProjectData, rec: ProjectRecord) => ProjectData | null) {
  return (d: ProjectData, rec: ProjectRecord) => {
    const out = fn(d, rec);
    if (out && rec.status === "saved" && rec.data.savedRevision === rec.revision) out.savedRevision = rec.revision + 1;
    return out;
  };
}

export async function mutateWithRetry(
  session: Session,
  id: string,
  fn: (data: ProjectData, rec: ProjectRecord) => ProjectData | null,
  attempts = 6,
): Promise<ProjectRecord> {
  for (let i = 0; i < attempts; i++) {
    const rec = await loadOwned(session, id);
    const data = fn(structuredClone(rec.data), rec);
    if (!data) return rec;
    const next: ProjectRecord = { ...rec, data, revision: rec.revision + 1, updatedAt: new Date().toISOString() };
    if (await stores().projects.update(next, rec.revision)) return next;
    await new Promise((r) => setTimeout(r, 60 + Math.random() * 140));
  }
  throw new HttpError(409, "The project is busy. Please retry.", "stale");
}

/** Longer than the 300 s function limit, so a lock is never taken over while its request can still be running. */
const LOCK_MS = 6 * 60 * 1000;
export const isLocked = (iso: string | null | undefined) => !!iso && Date.now() - Date.parse(iso) < LOCK_MS;

/** Marks a long AI request as running; a duplicate submission gets 409 before any paid call. */
export async function acquireRequestLock(rec: ProjectRecord, expectedRevision: number): Promise<ProjectRecord> {
  if (isLocked(rec.data.pendingRequest)) {
    throw new HttpError(409, "BOT is already working on this project. Please wait.", "busy");
  }
  return commit(rec, expectedRevision, { data: { ...rec.data, pendingRequest: new Date().toISOString() } });
}

export async function releaseRequestLock(session: Session, id: string) {
  await mutateWithRetry(session, id, (d) => (d.pendingRequest ? { ...d, pendingRequest: null } : null)).catch(() => {});
}

/** Save AI usage recorded during a request that failed after the call (best effort, never throws). */
export async function appendUsage(session: Session, id: string, usage: AiUsage[]) {
  if (!usage.length) return;
  await mutateWithRetry(session, id, (d) => ({ ...d, aiUsage: [...(d.aiUsage ?? []), ...usage] })).catch(() => {});
}
