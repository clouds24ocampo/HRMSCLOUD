import { describe, expect, it } from "vitest";
import { mapLimit } from "./pool";

describe("mapLimit", () => {
  it("keeps the order of the items, whatever order the work finishes in", async () => {
    const r = await mapLimit([30, 5, 20, 1], 3, async (ms) => { await new Promise((x) => setTimeout(x, ms)); return ms * 2; });
    expect(r).toEqual([60, 10, 40, 2]);
  });
  it("never runs more than the limit at once", async () => {
    let running = 0, peak = 0;
    await mapLimit(Array.from({ length: 20 }, (_, i) => i), 4, async () => { running++; peak = Math.max(peak, running); await new Promise((x) => setTimeout(x, 3)); running--; });
    expect(peak).toBeLessThanOrEqual(4);
    expect(peak).toBeGreaterThan(1);
  });
  it("handles nothing to do", async () => {
    expect(await mapLimit([], 5, async (x) => x)).toEqual([]);
  });
});
