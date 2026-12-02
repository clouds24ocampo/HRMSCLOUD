import { describe, expect, it } from "vitest";
import { newPenaltyRows } from "./attendance-penalties";

const day = (over: Partial<{ day: string; status: string; lateMinutes: number; undertimeMinutes: number; workedMinutes: number }> = {}) => ({ day: "2026-03-02", status: "PRESENT", lateMinutes: 0, undertimeMinutes: 0, workedMinutes: 480, ...over });
const rates = new Map([["a", 48_000]]); // ₱480 a day = 100 centavos a minute

describe("attendance penalty deductions", () => {
  const activity = new Map([["a", [day({ lateMinutes: 30 }), day({ day: "2026-03-03", status: "ABSENT" })]]]);

  it("running it a second time adds nothing, so nobody is charged twice", () => {
    const first = newPenaltyRows(["a"], rates, activity, [], 8);
    expect(first.map((r) => r.amountCents)).toEqual([3_000, 48_000]);
    expect(newPenaltyRows(["a"], rates, activity, first, 8)).toEqual([]);
  });
  it("charges only what is new", () => {
    const first = newPenaltyRows(["a"], rates, activity, [], 8);
    expect(newPenaltyRows(["a"], rates, activity, first.slice(0, 1), 8)).toEqual(first.slice(1));
  });
  it("never guesses a pay rate", () => {
    expect(newPenaltyRows(["b"], rates, new Map([["b", [day({ status: "ABSENT" })]]]), [], 8)).toEqual([]);
  });
  it("ignores lateness under 15 minutes", () => {
    expect(newPenaltyRows(["a"], rates, new Map([["a", [day({ lateMinutes: 14 })]]]), [], 8)).toEqual([]);
  });
});
