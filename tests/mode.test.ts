import { afterEach, describe, expect, it, vi } from "vitest";
import { aiMode } from "@/lib/server/env";
import { ai } from "@/lib/server/ai";

afterEach(() => vi.unstubAllEnvs());

describe("Demo / Live AI mode", () => {
  it("is Demo Mode without OPENAI_API_KEY (locally and on Vercel)", () => {
    vi.stubEnv("OPENAI_API_KEY", "");
    expect(aiMode()).toBe("demo");
    vi.stubEnv("VERCEL", "1");
    expect(aiMode()).toBe("demo");
    expect(ai().mock).toBe(true);
  });
  it("switches to Live AI Mode as soon as the key exists — no code change", () => {
    vi.stubEnv("OPENAI_API_KEY", "sk-test-not-real");
    expect(aiMode()).toBe("live");
    expect(ai().mock).toBe(false);
  });
  it("BOT_MOCK_MODE=1 can force Demo Mode even with a key", () => {
    vi.stubEnv("OPENAI_API_KEY", "sk-test-not-real");
    vi.stubEnv("BOT_MOCK_MODE", "1");
    expect(aiMode()).toBe("demo");
  });
});
