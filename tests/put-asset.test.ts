import { beforeEach, describe, expect, it, vi } from "vitest";

const put = vi.fn();
vi.mock("@/lib/server/projects/store", () => ({ stores: () => ({ assets: { put } }) }));

describe("putAsset — a paid image is never lost to one failed upload", () => {
  beforeEach(() => {
    put.mockReset();
    vi.useFakeTimers();
  });

  it("retries a failed upload with the same key and succeeds", async () => {
    const { putAsset } = await import("@/lib/server/projects/service");
    put.mockRejectedValueOnce(new Error("blob 503")).mockResolvedValueOnce(undefined);
    const run = putAsset("p1", "concept_sheet", new Uint8Array([1, 2, 3]), "image/png");
    await vi.runAllTimersAsync();
    const ref = await run;
    expect(put).toHaveBeenCalledTimes(2);
    expect(put.mock.calls[0][0]).toBe(put.mock.calls[1][0]);
    expect(ref.bytes).toBe(3);
  });

  it("gives up after three attempts with the storage error", async () => {
    const { putAsset } = await import("@/lib/server/projects/service");
    put.mockRejectedValue(new Error("blob down"));
    const run = putAsset("p1", "day", new Uint8Array([1]), "image/png");
    const settled = run.catch((e: Error) => e);
    await vi.runAllTimersAsync();
    expect(((await settled) as Error).message).toBe("blob down");
    expect(put).toHaveBeenCalledTimes(3);
  });
});
