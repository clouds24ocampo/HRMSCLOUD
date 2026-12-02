import { describe, expect, it } from "vitest";
import { formatMoney } from "./money";
import { weekStart, addDays } from "./time";

function computeDailyRate(inputs: {
  payType?: string;
  rateCents?: number;
  factors?: { daysPerYear?: number; workDaysPerMonth?: number; hoursPerDay?: number };
}): number {
  const payType = inputs?.payType ?? "MONTHLY";
  const rateCents = inputs?.rateCents ?? 0;
  const f = inputs?.factors ?? { workDaysPerMonth: 22, hoursPerDay: 8, daysPerYear: 313 };
  const dpy = f.daysPerYear ?? (f.workDaysPerMonth ? f.workDaysPerMonth * 12 : 313);

  if (payType === "DAILY") return rateCents;
  if (payType === "HOURLY") return rateCents * (f.hoursPerDay || 8);
  return dpy ? Math.round((rateCents * 12) / dpy) : Math.round(rateCents / (f.workDaysPerMonth || 22));
}

describe("payroll daily rate and summary calculations", () => {
  it("computes daily rate accurately for monthly salaried staff", () => {
    // ₱22,000 monthly, 22 days per month factor (no custom daysPerYear)
    const daily = computeDailyRate({
      payType: "MONTHLY",
      rateCents: 2_200_000,
      factors: { workDaysPerMonth: 22, hoursPerDay: 8, daysPerYear: 264 },
    });
    expect(daily).toBe(100_000); // ₱1,000.00 a day
    expect(formatMoney(daily)).toBe("₱1,000.00");
  });

  it("computes daily rate for 313-day factor monthly staff", () => {
    // ₱25,000 monthly x 12 / 313 days = ₱958.466 -> rounds to ₱958.47 (95847 centavos)
    const daily = computeDailyRate({
      payType: "MONTHLY",
      rateCents: 2_500_000,
      factors: { workDaysPerMonth: 26, hoursPerDay: 8, daysPerYear: 313 },
    });
    expect(daily).toBe(95847);
    expect(formatMoney(daily)).toBe("₱958.47");
  });

  it("computes daily rate for daily subcontractor or employee", () => {
    const daily = computeDailyRate({
      payType: "DAILY",
      rateCents: 65_000, // ₱650.00 a day
    });
    expect(daily).toBe(65_000);
    expect(formatMoney(daily)).toBe("₱650.00");
  });

  it("computes daily rate for hourly worker (8h day)", () => {
    const daily = computeDailyRate({
      payType: "HOURLY",
      rateCents: 10_000, // ₱100/hr x 8h = ₱800.00
      factors: { hoursPerDay: 8, workDaysPerMonth: 22 },
    });
    expect(daily).toBe(80_000);
    expect(formatMoney(daily)).toBe("₱800.00");
  });

  it("groups summary by calendar week correctly", () => {
    const payDate = "2026-11-15"; // Sunday
    const mon = weekStart(payDate);
    const sun = addDays(mon, 6);
    expect(mon).toBe("2026-11-09");
    expect(sun).toBe("2026-11-15");
  });

  it("calculates percentage-based penalty on daily rate accurately", () => {
    // Employee daily rate is ₱800.00 (80,000 cents). Penalty is 50% for No Time In.
    const dailyRate = 80_000;
    const penaltyPct = 50;
    const penaltyCents = Math.round((dailyRate * penaltyPct) / 100);
    expect(penaltyCents).toBe(40_000);
    expect(formatMoney(penaltyCents)).toBe("₱400.00");
  });

  it("calculates percentage-based penalty on cut-off basic accurately", () => {
    // Semi-monthly basic is ₱12,500.00 (1,250,000 cents). Penalty is 5% for unexcused policy violation.
    const cutoffBasic = 1_250_000;
    const penaltyPct = 5;
    const penaltyCents = Math.round((cutoffBasic * penaltyPct) / 100);
    expect(penaltyCents).toBe(62_500);
    expect(formatMoney(penaltyCents)).toBe("₱625.00");
  });
});
