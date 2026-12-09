import { afterEach, describe, expect, it, vi } from "vitest";
import { parseGoogle, splitIntoChunks, translateBatchToTagalog } from "./translate";

describe("parseGoogle", () => {
  it("joins the sentence pieces of a translation", () => {
    expect(parseGoogle([[["Aling index? ", "Which index? "], ["Mabilis.", "Fast."]], null, "en"])).toBe("Aling index? Mabilis.");
  });
  it("returns null for anything unexpected", () => {
    expect(parseGoogle(null)).toBeNull();
    expect(parseGoogle({ error: 1 })).toBeNull();
    expect(parseGoogle([[]])).toBeNull();
  });
});

describe("splitIntoChunks", () => {
  it("keeps short text as a single chunk", () => {
    expect(splitIntoChunks("Short contract paragraph.", 500)).toEqual(["Short contract paragraph."]);
  });

  it("splits long multi-paragraph documents at paragraph boundaries", () => {
    const p1 = "Paragraph one. ".repeat(30).trim();
    const p2 = "Paragraph two. ".repeat(30).trim();
    const chunks = splitIntoChunks(`${p1}\n\n${p2}`, 500);
    expect(chunks.length).toBeGreaterThanOrEqual(2);
    expect(chunks.every((c) => c.length <= 500)).toBe(true);
  });
});

describe("translateBatchToTagalog", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("falls back gracefully to English when offline or fetch fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    const res = await translateBatchToTagalog(["Unique offline test phrase 12345"]);
    expect(res.anyTranslated).toBe(false);
    expect(res.translations).toEqual(["Unique offline test phrase 12345"]);
  });

  it("translates and caches repeated phrases across calls", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [[["Magandang araw", "Good day test phrase"]], null, "en"],
    });
    vi.stubGlobal("fetch", fetchMock);

    const first = await translateBatchToTagalog(["  Good day test phrase  "]);
    expect(first.anyTranslated).toBe(true);
    expect(first.translations).toEqual(["  Magandang araw  "]);

    const second = await translateBatchToTagalog(["Good day test phrase"]);
    expect(second.anyTranslated).toBe(true);
    expect(second.translations).toEqual(["Magandang araw"]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
