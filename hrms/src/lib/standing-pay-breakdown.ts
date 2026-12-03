/**
 * Pure aggregation helpers for the Payroll Dashboard's interactive
 * Gross / Deductions / Net Pay drill-down views.
 *
 * Single source of truth: aggregates directly from authoritative Payslip and
 * PayslipLine snapshots stored by the payroll engine (zero duplicated formulas).
 */

export type StandingLineItem = {
  id: string;
  kind: "EARNING" | "DEDUCTION" | "EMPLOYER";
  code: string;
  label: string;
  amountCents: number;
  detail: string | null;
};

export type StandingPayoutInfo = {
  id: string;
  status: "WAITING" | "CONFIRMED" | "DISPUTED";
  amountCents: number;
  method: string;
  reference: string | null;
  paidOn: string;
  hasProof: boolean;
  proofName: string | null;
};

export type StandingEmployeeSlip = {
  payslipId: string | null;
  employeeId: string;
  employeeNo: string;
  employeeName: string;
  department: string;
  grossCents: number;
  deductionsCents: number;
  netCents: number;
  employerCostCents: number;
  taxableCents: number;
  taxWithheldCents: number;
  mandatoryEeCents: number;
  payoutStatus: "CONFIRMED" | "WAITING" | "DISPUTED" | "UNPAID";
  latestPayout?: StandingPayoutInfo | null;
  lines: StandingLineItem[];
};

export type CategoryAggregate = {
  key: string;
  code: string;
  label: string;
  amountCents: number;
  employeeCount: number;
  sharePercent: number;
};

export type DepartmentAggregate = {
  department: string;
  employeeCount: number;
  grossCents: number;
  deductionsCents: number;
  netCents: number;
};

export type PayoutStatusAggregate = {
  confirmedCount: number;
  confirmedCents: number;
  pendingCount: number;
  pendingCents: number;
  disputedCount: number;
  disputedCents: number;
  unpaidCount: number;
  unpaidCents: number;
};

export type StandingPayBreakdownData = {
  totals: {
    employeeCount: number;
    grossCents: number;
    deductionsCents: number;
    netCents: number;
    employerCostCents: number;
    taxableCents: number;
    taxWithheldCents: number;
    mandatoryEeCents: number;
  };
  earningCategories: CategoryAggregate[];
  deductionCategories: CategoryAggregate[];
  employerCategories: CategoryAggregate[];
  departments: DepartmentAggregate[];
  payouts: PayoutStatusAggregate;
};

function groupLines(
  slips: StandingEmployeeSlip[],
  kind: "EARNING" | "DEDUCTION" | "EMPLOYER",
  denominatorCents: number
): CategoryAggregate[] {
  const map = new Map<string, { code: string; label: string; amountCents: number; employees: Set<string> }>();

  for (const slip of slips) {
    for (const line of slip.lines) {
      if (line.kind !== kind) continue;
      const key = `${line.code}::${line.label}`;
      const existing = map.get(key) ?? {
        code: line.code,
        label: line.label,
        amountCents: 0,
        employees: new Set<string>(),
      };
      existing.amountCents += line.amountCents;
      existing.employees.add(slip.employeeId);
      map.set(key, existing);
    }
  }

  const absDenom = Math.abs(denominatorCents);
  return Array.from(map.entries())
    .map(([key, item]) => ({
      key,
      code: item.code,
      label: item.label,
      amountCents: item.amountCents,
      employeeCount: item.employees.size,
      sharePercent: absDenom > 0 ? Math.round((Math.abs(item.amountCents) / absDenom) * 1000) / 10 : 0,
    }))
    .sort((a, b) => Math.abs(b.amountCents) - Math.abs(a.amountCents) || a.label.localeCompare(b.label));
}

export function buildStandingPayBreakdown(slips: StandingEmployeeSlip[]): StandingPayBreakdownData {
  const activeSlips = slips.filter((s) => s.payslipId !== null);

  const totals = activeSlips.reduce(
    (acc, s) => ({
      employeeCount: acc.employeeCount + 1,
      grossCents: acc.grossCents + s.grossCents,
      deductionsCents: acc.deductionsCents + s.deductionsCents,
      netCents: acc.netCents + s.netCents,
      employerCostCents: acc.employerCostCents + s.employerCostCents,
      taxableCents: acc.taxableCents + s.taxableCents,
      taxWithheldCents: acc.taxWithheldCents + s.taxWithheldCents,
      mandatoryEeCents: acc.mandatoryEeCents + s.mandatoryEeCents,
    }),
    {
      employeeCount: 0,
      grossCents: 0,
      deductionsCents: 0,
      netCents: 0,
      employerCostCents: 0,
      taxableCents: 0,
      taxWithheldCents: 0,
      mandatoryEeCents: 0,
    }
  );

  const earningCategories = groupLines(activeSlips, "EARNING", totals.grossCents);
  const deductionCategories = groupLines(activeSlips, "DEDUCTION", totals.deductionsCents);
  const employerCategories = groupLines(activeSlips, "EMPLOYER", totals.employerCostCents);

  const deptMap = new Map<string, DepartmentAggregate>();
  const payouts: PayoutStatusAggregate = {
    confirmedCount: 0,
    confirmedCents: 0,
    pendingCount: 0,
    pendingCents: 0,
    disputedCount: 0,
    disputedCents: 0,
    unpaidCount: 0,
    unpaidCents: 0,
  };

  for (const s of activeSlips) {
    const deptName = s.department || "Unassigned";
    const d = deptMap.get(deptName) ?? {
      department: deptName,
      employeeCount: 0,
      grossCents: 0,
      deductionsCents: 0,
      netCents: 0,
    };
    d.employeeCount += 1;
    d.grossCents += s.grossCents;
    d.deductionsCents += s.deductionsCents;
    d.netCents += s.netCents;
    deptMap.set(deptName, d);

    if (s.payoutStatus === "CONFIRMED") {
      payouts.confirmedCount += 1;
      payouts.confirmedCents += s.netCents;
    } else if (s.payoutStatus === "WAITING") {
      payouts.pendingCount += 1;
      payouts.pendingCents += s.netCents;
    } else if (s.payoutStatus === "DISPUTED") {
      payouts.disputedCount += 1;
      payouts.disputedCents += s.netCents;
    } else {
      payouts.unpaidCount += 1;
      payouts.unpaidCents += s.netCents;
    }
  }

  const departments = Array.from(deptMap.values()).sort(
    (a, b) => b.netCents - a.netCents || a.department.localeCompare(b.department)
  );

  return {
    totals,
    earningCategories,
    deductionCategories,
    employerCategories,
    departments,
    payouts,
  };
}
