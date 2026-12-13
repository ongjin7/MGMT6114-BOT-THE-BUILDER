import "server-only";
import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { ZodError } from "zod";
import { ConfigError } from "./env";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
  ) {
    super(message);
  }
}

/** Wraps a route handler: maps known errors to safe JSON; never leaks stack traces. */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (err) {
      // Let Next.js framework signals (e.g. dynamic-rendering bailouts) propagate.
      unstable_rethrow(err);
      if (err instanceof HttpError) {
        return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
      }
      if (err instanceof ZodError) {
        return NextResponse.json(
          {
            error: "Some fields are invalid.",
            code: "invalid_request",
            issues: err.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
          },
          { status: 400 },
        );
      }
      if (err instanceof ConfigError) {
        console.error("[config]", err.message);
        return NextResponse.json(
          { error: `Server configuration: ${err.message}`, code: "config" },
          { status: 503 },
        );
      }
      console.error("[api] unexpected error:", err instanceof Error ? err.message : err);
      return NextResponse.json(
        { error: "Something went wrong on the server. Please retry.", code: "server_error" },
        { status: 500 },
      );
    }
  };
}

export async function readJson(req: Request, maxBytes = 64_000): Promise<unknown> {
  const len = Number(req.headers.get("content-length") || 0);
  if (len > maxBytes) throw new HttpError(413, "Request is too large.");
  const text = await req.text();
  if (text.length > maxBytes) throw new HttpError(413, "Request is too large.");
  try {
    return JSON.parse(text || "{}");
  } catch {
    throw new HttpError(400, "Malformed JSON body.");
  }
}
