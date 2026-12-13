import { afterEach, describe, expect, it, vi } from "vitest";
import { findBlobCredentials, findDatabaseUrl } from "@/lib/session-token";
import { storageMode } from "@/lib/server/env";

afterEach(() => vi.unstubAllEnvs());

describe("storage credential discovery", () => {
  it("finds Neon under DATABASE_URL, POSTGRES_URL or a prefixed name", () => {
    expect(findDatabaseUrl({ DATABASE_URL: "a" })?.value).toBe("a");
    expect(findDatabaseUrl({ POSTGRES_URL: "b" })?.value).toBe("b");
    expect(findDatabaseUrl({ STORAGE_DATABASE_URL: "c" })?.value).toBe("c");
    expect(findDatabaseUrl({ DATABASE_URL_UNPOOLED: "x" })).toBeNull();
  });
  it("finds Blob as a read-write token or an OIDC store id, prefixed or not", () => {
    expect(findBlobCredentials({ BLOB_READ_WRITE_TOKEN: "t" })).toEqual({ token: "t" });
    expect(findBlobCredentials({ IMAGES_BLOB_READ_WRITE_TOKEN: "t2" })).toEqual({ token: "t2" });
    expect(findBlobCredentials({ BLOB_STORE_ID: "store_1" })).toEqual({ storeId: "store_1" });
    expect(findBlobCredentials({})).toBeNull();
  });
  it("on Vercel, names exactly what is missing and lists variable names only", () => {
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("DATABASE_URL", "postgres://user:SECRETPW@host/db");
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "");
    vi.stubEnv("BLOB_STORE_ID", "");
    expect(() => storageMode()).toThrow(/Vercel Blob/);
    try {
      storageMode();
    } catch (e) {
      expect(String(e)).toContain("DATABASE_URL");
      expect(String(e)).not.toContain("SECRETPW");
      expect(String(e)).not.toMatch(/missing Neon/);
    }
    vi.stubEnv("BLOB_STORE_ID", "store_1");
    expect(storageMode()).toBe("cloud");
  });
});
