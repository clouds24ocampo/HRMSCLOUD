import { describe, expect, it } from "vitest";
import { buildStandingPayBreakdown, type StandingEmployeeSlip } from "./standing-pay-breakdown";

describe("buildStandingPayBreakdown", () => {
  const sampleSlips: StandingEmployeeSlip[] = [
    {
      payslipId: "ps_1",
      employeeId: "emp_1",
      employeeNo: "QCC-001",
      employeeName: "Dela Cruz, Juan",
      department: "Engineering",
      grossCents: 2_500_000,
      deductionsCents: 280_000,
      netCents: 2_220_000,
      employerCostCents: 250_000,
      taxableCents: 2_300_000,
      taxWithheldCents: 100_000,
      mandatoryEeCents: 180_000,
      payoutStatus: "CONFIRMED",
      lines: [
        { id: "l1", kind: "EARNING", code: "BASIC", label: "Basic pay", amountCents: 2_000_000, detail: "80h regular" },
        { id: "l2", kind: "EARNING", code: "OT", label: "Overtime pay", amountCents: 500_000, detail: "10h approved OT" },
        { id: "l3", kind: "DEDUCTION", code: "SSS_EE", label: "SSS (Employee)", amountCents: 180_000, detail: "2026 table" },
        { id: "l4", kind: "DEDUCTION", code: "TAX", label: "Withholding tax", amountCents: 100_000, detail: "TRAIN bracket" },
        { id: "l5", kind: "EMPLOYER", code: "SSS_ER", label: "SSS (Employer)", amountCents: 250_000, detail: "Employer share" },
      ],
    },
    {
      payslipId: "ps_2",
      employeeId: "emp_2",
      employeeNo: "QCC-002",
      employeeName: "Santos, Maria",
      department: "Finance",
      grossCents: 1_500_000,
      deductionsCents: 150_000,
      netCents: 1_350_000,
      employerCostCents: 150_000,
      taxableCents: 1_350_000,
      taxWithheldCents: 50_000,
      mandatoryEeCents: 100_000,
      payoutStatus: "UNPAID",
      lines: [
        { id: "l6", kind: "EARNING", code: "BASIC", label: "Basic pay", amountCents: 1_500_000, detail: "80h regular" },
        { id: "l7", kind: "DEDUCTION", code: "SSS_EE", label: "SSS (Employee)", amountCents: 100_000, detail: "2026 table" },
        { id: "l8", kind: "DEDUCTION", code: "CASH_ADV", label: "Cash advance", amountCents: 50_000, detail: "Installment 1/2" },
        { id: "l9", kind: "EMPLOYER", code: "SSS_ER", label: "SSS (Employer)", amountCents: 150_000, detail: "Employer share" },
      ],
    },
    {
      payslipId: null,
      employeeId: "emp_3",
      employeeNo: "QCC-003",
      employeeName: "Reyes, Ana",
      department: "Finance",
      grossCents: 0,
      deductionsCents: 0,
      netCents: 0,
      employerCostCents: 0,
      taxableCents: 0,
      taxWithheldCents: 0,
      mandatoryEeCents: 0,
      payoutStatus: "UNPAID",
      lines: [],
    },
  ];

  it("reconciles totals, earning categories, deduction categories, departments, and payout status", () => {
    const res = buildStandingPayBreakdown(sampleSlips);

    expect(res.totals.employeeCount).toBe(2);
    expect(res.totals.grossCents).toBe(4_000_000);
    expect(res.totals.deductionsCents).toBe(430_000);
    expect(res.totals.netCents).toBe(3_570_000);
    expect(res.totals.employerCostCents).toBe(400_000);

    // Earnings sum matches Gross exactly
    const earningSum = res.earningCategories.reduce((sum, c) => sum + c.amountCents, 0);
    expect(earningSum).toBe(res.totals.grossCents);
    expect(res.earningCategories[0]).toMatchObject({
      code: "BASIC",
      amountCents: 3_500_000,
      employeeCount: 2,
      sharePercent: 87.5,
    });

    // Deductions sum matches Deductions exactly
    const deductionSum = res.deductionCategories.reduce((sum, c) => sum + c.amountCents, 0);
    expect(deductionSum).toBe(res.totals.deductionsCents);
    expect(res.deductionCategories[0]).toMatchObject({
      code: "SSS_EE",
      amountCents: 280_000,
      employeeCount: 2,
    });

    // Employer cost kept separate from employee deductions
    expect(res.employerCategories).toHaveLength(1);
    expect(res.employerCategories[0].amountCents).toBe(400_000);

    // Departments & payout status counts
    expect(res.departments).toHaveLength(2);
    expect(res.departments[0]).toMatchObject({ department: "Engineering", netCents: 2_220_000 });
    expect(res.payouts).toMatchObject({
      confirmedCount: 1,
      confirmedCents: 2_220_000,
      unpaidCount: 1,
      unpaidCents: 1_350_000,
    });
  });
});
