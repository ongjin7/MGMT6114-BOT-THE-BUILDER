import { describe, expect, it } from "vitest";
import { codesMatch, signSession, verifySession } from "@/lib/session-token";

const secret = "x".repeat(40);

describe("session tokens", () => {
  it("round-trips", async () => {
    expect(await verifySession(await signSession("jo", secret), secret)).toEqual({ owner: "jo" });
  });
  it("rejects tampering, wrong secrets and expiry", async () => {
    const t = await signSession("jo", secret);
    expect(await verifySession(t.replace("v1.jo.", "v1.al."), secret)).toBeNull();
    expect(await verifySession(t, "y".repeat(40))).toBeNull();
    expect(await verifySession(t, secret, Date.now() + 1000 * 60 * 60 * 24 * 30)).toBeNull();
    expect(await verifySession(undefined, secret)).toBeNull();
  });
  it("compares access codes", async () => {
    expect(await codesMatch("abc123", "abc123", secret)).toBe(true);
    expect(await codesMatch("abc124", "abc123", secret)).toBe(false);
  });
});

describe("session secret resolution", async () => {
  const { resolveSessionSecret } = await import("@/lib/session-token");
  it("prefers SESSION_SECRET when long enough", async () => {
    expect(await resolveSessionSecret({ SESSION_SECRET: "s".repeat(40), DATABASE_URL: "postgres://x" })).toBe("s".repeat(40));
  });
  it("derives a stable secret from DATABASE_URL without exposing it", async () => {
    const a = await resolveSessionSecret({ DATABASE_URL: "postgres://user:pw@host/db", VERCEL: "1" });
    const b = await resolveSessionSecret({ DATABASE_URL: "postgres://user:pw@host/db", VERCEL: "1" });
    expect(a).toBe(b);
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(a).not.toContain("pw");
    expect(await resolveSessionSecret({ DATABASE_URL: "postgres://other", VERCEL: "1" })).not.toBe(a);
  });
  it("has no secret on Vercel without SESSION_SECRET or DATABASE_URL", async () => {
    expect(await resolveSessionSecret({ VERCEL: "1" })).toBeNull();
  });
});
