import { describe, expect, it } from "vitest";
import { lookupTagalog, shouldSkipTranslation } from "./i18n-tl";

describe("lookupTagalog", () => {
  it("translates known HRMS UI phrases and preserves outer whitespace", () => {
    expect(lookupTagalog("Documents Command Center")).toBe("Sentro ng mga Dokumento");
    expect(lookupTagalog("  Sign out ")).toBe("  Mag-sign out ");
    expect(lookupTagalog("company handbook")).toBe("Handbook ng Kumpanya");
  });

  it("returns null for unknown text", () => {
    expect(lookupTagalog("Completely unknown custom paragraph text")).toBeNull();
    expect(lookupTagalog("   ")).toBeNull();
  });
});

describe("shouldSkipTranslation", () => {
  it("skips numbers, dates, hashes, emails, URLs, and short codes", () => {
    expect(shouldSkipTranslation("12345")).toBe(true);
    expect(shouldSkipTranslation("2026-12-10")).toBe(true);
    expect(shouldSkipTranslation("08:30 AM")).toBe(true);
    expect(shouldSkipTranslation("juan@company.com")).toBe(true);
    expect(shouldSkipTranslation("https://example.com/docs")).toBe(true);
    expect(shouldSkipTranslation("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855")).toBe(true);
    expect(shouldSkipTranslation("EMP-0042")).toBe(true);
  });

  it("allows normal English prose and labels", () => {
    expect(shouldSkipTranslation("Employment Contracts")).toBe(false);
    expect(shouldSkipTranslation("Please review and sign this agreement.")).toBe(false);
  });
});
