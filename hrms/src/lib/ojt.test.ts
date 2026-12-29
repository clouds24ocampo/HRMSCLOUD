import { expect, it } from "vitest";
import { ojtPct } from "./ojt";

it("ojtPct is hours done over goal, capped at 100", () => {
  expect(ojtPct(240 * 60, 480)).toBe(50);
  expect(ojtPct(600 * 60, 480)).toBe(100);
  expect(ojtPct(0, 0)).toBe(0);
});
