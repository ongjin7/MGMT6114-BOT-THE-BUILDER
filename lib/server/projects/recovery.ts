import "server-only";
import { randomUUID } from "node:crypto";
import type { AiUsage, ImageAsset, ProjectData, ProjectRecord } from "@/lib/project-types";
import type { ImageKind } from "@/lib/schemas";
import type { SketchRecord } from "@/lib/v2/types";
import type { Session } from "@/lib/server/auth";
import { HttpError } from "@/lib/server/http";
import { stores } from "./store";
import { loadOwned, mutateWithRetry } from "./service";

/**
 * Paid images survive a database failure.
 *
 * A generated image is first uploaded (with retries). Before the database save that links it to the
 * project, a small RECEIPT is written next to it in asset storage: the generation id, the project, the
 * exact lock it ran under and the finished record (plus its usage). The save is then retried; if the
 * database stays down, the request answers 503 and deliberately leaves the project's "in progress" lock
 * in place. That lock is the pointer: the next time the project is read (page polling, a reload, or a
 * new request for the same image), the receipt whose lock matches is adopted — the stored image is
 * attached, the lock cleared, the usage recorded once. Nothing is generated or charged again.
 */

type ImageReceipt = { v: 1; target: "image"; generationId: string; projectId: string; slot: ImageKind; lockedAt: string; record: ImageAsset; usage: AiUsage[]; createdAt: string };
type SketchReceipt = { v: 1; target: "sketch"; generationId: string; projectId: string; slot: string; lockedAt: string; record: SketchRecord; usage: AiUsage[]; createdAt: string };
type Receipt = ImageReceipt | SketchReceipt;

const safe = (s: string) => s.replace(/[^a-z0-9_.-]/gi, "-").slice(0, 80);
const receiptKey = (projectId: string, target: Receipt["target"], slot: string) => `projects/${projectId}/recovery-${target}-${safe(slot)}.json`;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const newGenerationId = () => randomUUID();

async function writeReceipt(r: Receipt) {
  const bytes = new TextEncoder().encode(JSON.stringify(r));
  for (let attempt = 1; ; attempt++) {
    try {
      await stores().assets.put(receiptKey(r.projectId, r.target, r.slot), bytes, "application/json");
      return;
    } catch (e) {
      if (attempt >= 3) throw e;
      await sleep(attempt * 1000);
    }
  }
}

async function readReceipt(projectId: string, target: Receipt["target"], slot: string): Promise<Receipt | null> {
  try {
    const bytes = await stores().assets.getBytes(receiptKey(projectId, target, slot));
    return bytes ? (JSON.parse(new TextDecoder().decode(bytes)) as Receipt) : null;
  } catch {
    return null;
  }
}

export const imageReceipt = (r: Omit<ImageReceipt, "v" | "target" | "createdAt">) => writeReceipt({ v: 1, target: "image", createdAt: new Date().toISOString(), ...r });
export const sketchReceipt = (r: Omit<SketchReceipt, "v" | "target" | "createdAt">) => writeReceipt({ v: 1, target: "sketch", createdAt: new Date().toISOString(), ...r });

/** The final save of a finished generation: retried through short database outages (≈15 s). */
export async function persistResult(session: Session, id: string, fn: (data: ProjectData, rec: ProjectRecord) => ProjectData | null): Promise<ProjectRecord> {
  const waits = [500, 1000, 2000, 4000, 8000];
  for (let i = 0; ; i++) {
    try {
      return await mutateWithRetry(session, id, fn);
    } catch (e) {
      if (e instanceof HttpError || i >= waits.length) throw e;
      await sleep(waits[i]);
    }
  }
}

/** The database couldn't be reached after a successful generation: the work is kept, nothing is lost. */
export const savedForLater = () =>
  new HttpError(503, "Your image was generated and stored safely, but the project couldn't be updated just now. BOT will attach it automatically — no need to generate it again.", "saved_for_later");

/**
 * Attach any finished generations whose database save failed. Cheap: reads a receipt only for an
 * image or sketch still marked in progress, and adopts it only if it belongs to exactly that lock.
 */
export async function adoptReceipts(session: Session, rec: ProjectRecord): Promise<ProjectRecord> {
  const imgs = (Object.entries(rec.data.pendingImages) as [ImageKind, string][]).filter(([k]) => !rec.data.images[k]);
  const sks = Object.entries(rec.data.v2?.sketchPending ?? {}).filter(([sid]) => rec.data.v2?.sketches?.[sid]?.status !== "ready");
  if (!imgs.length && !sks.length) return rec;
  const found: Receipt[] = [];
  for (const [k, at] of imgs) {
    const r = await readReceipt(rec.id, "image", k);
    if (r && r.lockedAt === at) found.push(r);
  }
  for (const [sid, at] of sks) {
    const r = await readReceipt(rec.id, "sketch", sid);
    if (r && r.lockedAt === at) found.push(r);
  }
  if (!found.length) return rec;
  try {
    return await mutateWithRetry(session, rec.id, (d) => {
      let changed = false;
      const usage: AiUsage[] = [];
      for (const r of found) {
        if (r.target === "image") {
          if (d.pendingImages[r.slot] !== r.lockedAt) continue; // already adopted, or a newer request
          const p = { ...d.pendingImages };
          delete p[r.slot];
          d.pendingImages = p;
          // Only attach to the concept version it was drawn for.
          if (!d.images[r.slot] && d.concept?.conceptVersion === r.record.conceptVersion) d.images = { ...d.images, [r.slot]: r.record };
        } else {
          const v = d.v2;
          if (!v || v.sketchPending?.[r.slot] !== r.lockedAt) continue;
          const p = { ...(v.sketchPending ?? {}) };
          delete p[r.slot];
          d.v2 = { ...v, sketchPending: p, sketches: { ...(v.sketches ?? {}), [r.slot]: r.record } };
        }
        usage.push(...r.usage);
        changed = true;
      }
      if (!changed) return null;
      return { ...d, aiUsage: [...(d.aiUsage ?? []), ...usage] };
    });
  } catch {
    return rec; // still unreachable: try again on the next read
  }
}

/** loadOwned + adoption of anything a failed save left behind. */
export async function loadRecovered(session: Session, id: string) {
  return adoptReceipts(session, await loadOwned(session, id));
}
