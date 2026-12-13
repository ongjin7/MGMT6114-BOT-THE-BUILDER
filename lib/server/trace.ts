import "server-only";
import type { AiUsage } from "@/lib/project-types";
import { AsyncLocalStorage } from "node:async_hooks";

/**
 * Request correlation + structured operation logs. The browser sends an x-request-id;
 * every log line of that request carries it, and error responses return it as `ref`,
 * so a stuck screen can be traced to its server request. Never logs keys or brief text.
 */
type Ctx = { reqId: string; route: string; projectId?: string; mode?: "demo" | "live"; usage?: AiUsage[] };
const store = new AsyncLocalStorage<Ctx>();

export const runWithTrace = <T>(ctx: Ctx, fn: () => Promise<T>) => store.run(ctx, fn);
export const traceCtx = () => store.getStore();
/** Record one AI call's usage for this request; routes save it with the project. */
export function pushUsage(u: AiUsage) {
  const c = store.getStore();
  if (c) (c.usage ??= []).push(u);
}
/** Usage recorded so far in this request (cleared after reading, so it is saved once). */
export function takeUsage(): AiUsage[] {
  const c = store.getStore();
  const out = c?.usage ?? [];
  if (c) c.usage = [];
  return out;
}
export function tagTrace(fields: Partial<Pick<Ctx, "projectId" | "mode">>) {
  const c = store.getStore();
  if (c) Object.assign(c, fields);
}

export function logEvent(event: string, fields: Record<string, string | number | boolean | null | undefined> = {}) {
  const c = store.getStore();
  console.log(JSON.stringify({ t: new Date().toISOString(), event, reqId: c?.reqId, route: c?.route, projectId: c?.projectId, mode: c?.mode, ...fields }));
}

/** Time one operation (text call, image call, storage write…) and log its outcome. */
export async function timed<T>(op: string, fields: Record<string, string | number | boolean | null | undefined>, fn: () => Promise<T>): Promise<T> {
  const start = Date.now();
  try {
    const out = await fn();
    logEvent("op", { op, ...fields, ok: true, ms: Date.now() - start });
    return out;
  } catch (e) {
    const code = (e as { code?: string; status?: number }).code ?? (e as { status?: number }).status ?? "error";
    logEvent("op", { op, ...fields, ok: false, ms: Date.now() - start, error: String(code) });
    throw e;
  }
}
