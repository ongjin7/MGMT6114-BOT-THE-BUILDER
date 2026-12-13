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
