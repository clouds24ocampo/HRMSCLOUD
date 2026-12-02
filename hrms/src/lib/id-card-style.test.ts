import { describe, expect, it } from "vitest";
import { initialsOf, readableOn, ANNUAL_ID_THEMES, DEFAULT_DEPARTMENT_COLORS } from "./id-card-style";

describe("readableOn", () => {
  it("uses white on dark colors and dark text on light ones", () => {
    expect(readableOn("#2563eb")).toBe("#ffffff");
    expect(readableOn("#111827")).toBe("#ffffff");
    expect(readableOn("#fde047")).toBe("#0f172a");
    expect(readableOn("#ffffff")).toBe("#0f172a");
  });
  it("falls back to white text for something that is not a color", () => {
    expect(readableOn("blue")).toBe("#ffffff");
  });
});

describe("initialsOf", () => {
  it("takes the first letters of the first two words", () => {
    expect(initialsOf("Quantum Cloud Corporation")).toBe("QC");
    expect(initialsOf("jay")).toBe("J");
    expect(initialsOf("  ")).toBe("?");
  });
});

describe("departmentTextColor", () => {
  it("chooses dark text for light department colors and white for dark ones", () => {
    // Executive Yellow: #ffcf33 -> lum > 0.55 -> #06122e
    expect(readableOn("#ffcf33")).toBe("#0f172a");
    // Engineering Cyan: #35d0ff -> lum > 0.55 -> #06122e
    expect(readableOn("#35d0ff")).toBe("#0f172a");
    // Deep Navy / Midnight: #06122e -> #ffffff
    expect(readableOn("#06122e")).toBe("#ffffff");
  });
});

describe("ANNUAL_ID_THEMES", () => {
  it("provides valid annual theme presets with 6-digit hex colors", () => {
    expect(ANNUAL_ID_THEMES.length).toBeGreaterThanOrEqual(4);
    for (const t of ANNUAL_ID_THEMES) {
      expect(t.year).toBeGreaterThanOrEqual(2026);
      expect(/^#[0-9a-fA-F]{6}$/.test(t.c1)).toBe(true);
      expect(/^#[0-9a-fA-F]{6}$/.test(t.c2)).toBe(true);
      expect(/^#[0-9a-fA-F]{6}$/.test(t.ac)).toBe(true);
    }
  });
});

describe("DEFAULT_DEPARTMENT_COLORS", () => {
  it("includes all core organizational departments with valid colors", () => {
    const names = DEFAULT_DEPARTMENT_COLORS.map(([name]) => name);
    expect(names).toContain("Engineering");
    expect(names).toContain("Human Resources");
    expect(names).toContain("Executive / Management");
    for (const [, color] of DEFAULT_DEPARTMENT_COLORS) {
      expect(/^#[0-9a-fA-F]{6}$/.test(color)).toBe(true);
    }
  });
});
