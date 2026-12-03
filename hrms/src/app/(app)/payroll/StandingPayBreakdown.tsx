"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui";
import { formatMoney } from "@/lib/money";
import {
  buildStandingPayBreakdown,
  type StandingEmployeeSlip,
} from "@/lib/standing-pay-breakdown";
import { PayrollPaidControl } from "./MarkPaidModal";

type PanelKey = "gross" | "deductions" | "net" | null;

type Props = {
  periodId: string;
  periodName: string;
  startDate: string;
  endDate: string;
  today: string;
  canRecordPayment: boolean;
  slips: StandingEmployeeSlip[];
};

const PAYOUT_BADGE: Record<
  StandingEmployeeSlip["payoutStatus"],
  { label: string; tone: "success" | "warning" | "danger" | "neutral" }
> = {
  CONFIRMED: { label: "Paid", tone: "success" },
  WAITING: { label: "Paid, waiting", tone: "warning" },
  DISPUTED: { label: "Disputed", tone: "danger" },
  UNPAID: { label: "Unpaid", tone: "neutral" },
};

export function StandingPayBreakdown({
  periodId,
  periodName,
  startDate,
  endDate,
  today,
  canRecordPayment,
  slips,
}: Props) {
  const [active, setActive] = useState<PanelKey>(null);
  const [query, setQuery] = useState("");

  const breakdown = useMemo(() => buildStandingPayBreakdown(slips), [slips]);
  const { totals, earningCategories, deductionCategories, employerCategories, departments, payouts } = breakdown;

  const activeSlips = useMemo(() => {
    const withSlip = slips.filter((s) => s.payslipId !== null);
    const q = query.trim().toLowerCase();
    if (!q) return withSlip;
    return withSlip.filter(
      (s) =>
        s.employeeName.toLowerCase().includes(q) ||
        s.employeeNo.toLowerCase().includes(q) ||
        s.department.toLowerCase().includes(q) ||
        s.lines.some((l) => l.label.toLowerCase().includes(q) || (l.detail ?? "").toLowerCase().includes(q))
    );
  }, [slips, query]);

  const toggle = (key: Exclude<PanelKey, null>) => {
    setActive((prev) => (prev === key ? null : key));
  };

  const takeHomePct =
    totals.grossCents > 0 ? Math.round((totals.netCents / totals.grossCents) * 1000) / 10 : 0;

  return (
    <div className="space-y-3">
      {/* 3 Clickable Standing Pay KPI Cards */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => toggle("gross")}
          aria-expanded={active === "gross"}
          className={`group rounded-xl border px-3.5 py-3 text-left transition focus:outline-none focus:ring-2 focus:ring-brand/40 ${
            active === "gross"
              ? "border-brand bg-brand/5 shadow-xs ring-1 ring-brand/30"
              : "border-line bg-surface hover:border-brand/50 hover:bg-bg/70"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted">Gross</span>
            <span className="text-[11px] font-semibold text-brand">
              {active === "gross" ? "Hide ▲" : "Details ▾"}
            </span>
          </div>
          <p className="mt-1 whitespace-nowrap text-lg font-bold tabular-nums text-ink sm:text-xl">
            {formatMoney(totals.grossCents)}
          </p>
          <p className="mt-0.5 text-[11px] text-muted">
            {earningCategories.length} earning {earningCategories.length === 1 ? "type" : "types"} · {totals.employeeCount} staff
          </p>
        </button>

        <button
          type="button"
          onClick={() => toggle("deductions")}
          aria-expanded={active === "deductions"}
          className={`group rounded-xl border px-3.5 py-3 text-left transition focus:outline-none focus:ring-2 focus:ring-danger/40 ${
            active === "deductions"
              ? "border-danger/70 bg-danger/5 shadow-xs ring-1 ring-danger/30"
              : "border-line bg-surface hover:border-danger/50 hover:bg-bg/70"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted">Deductions</span>
            <span className="text-[11px] font-semibold text-danger">
              {active === "deductions" ? "Hide ▲" : "Details ▾"}
            </span>
          </div>
          <p className="mt-1 whitespace-nowrap text-lg font-bold tabular-nums text-ink sm:text-xl">
            {formatMoney(totals.deductionsCents)}
          </p>
          <p className="mt-0.5 text-[11px] text-muted">
            {deductionCategories.length} deduction {deductionCategories.length === 1 ? "type" : "types"} · {totals.grossCents > 0 ? `${Math.round((totals.deductionsCents / totals.grossCents) * 1000) / 10}% of gross` : "0% of gross"}
          </p>
        </button>

        <button
          type="button"
          onClick={() => toggle("net")}
          aria-expanded={active === "net"}
          className={`group rounded-xl border px-3.5 py-3 text-left transition focus:outline-none focus:ring-2 focus:ring-success/40 ${
            active === "net"
              ? "border-success/70 bg-success/5 shadow-xs ring-1 ring-success/30"
              : "border-line bg-surface hover:border-success/50 hover:bg-bg/70"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted">Net to pay</span>
            <span className="text-[11px] font-semibold text-success">
              {active === "net" ? "Hide ▲" : "Details ▾"}
            </span>
          </div>
          <p className={`mt-1 whitespace-nowrap text-lg font-bold tabular-nums sm:text-xl ${totals.netCents < 0 ? "text-danger" : "text-success"}`}>
            {formatMoney(totals.netCents)}
          </p>
          <p className="mt-0.5 text-[11px] text-muted">
            {takeHomePct}% take-home · {payouts.confirmedCount}/{totals.employeeCount} paid
          </p>
        </button>
      </div>

      {/* Expandable Detailed Breakdown Drawer */}
      {active && (
        <div
          role="region"
          aria-label={
            active === "gross"
              ? "Detailed Gross Earnings Breakdown"
              : active === "deductions"
                ? "Detailed Deductions Breakdown"
                : "Detailed Net Pay Breakdown"
          }
          className="rounded-2xl border border-line bg-bg/50 p-4 space-y-4 shadow-xs"
        >
          {/* Drawer Header & Filter */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
            <div>
              <h3 className="text-sm font-bold text-ink">
                {active === "gross" && `Gross Earnings Breakdown · ${periodName}`}
                {active === "deductions" && `Deductions Breakdown · ${periodName}`}
                {active === "net" && `Net Pay & Disbursement Breakdown · ${periodName}`}
              </h3>
              <p className="text-xs text-muted">
                {active === "gross" && "Exact line-item earnings aggregated from employee payslips in this cut-off."}
                {active === "deductions" && "Exact statutory, tax, attendance, and loan/advance deductions from this cut-off."}
                {active === "net" && "Complete Gross − Deductions = Net reconciliation by department and employee."}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter employee, dept, or line…"
                className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs text-ink placeholder:text-muted focus:border-brand focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setActive(null)}
                className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-semibold text-muted hover:text-ink"
              >
                Close ✕
              </button>
            </div>
          </div>

          {/* ───────────── GROSS EARNINGS DETAIL ───────────── */}
          {active === "gross" && (
            <div className="space-y-4">
              {/* Category Summary Cards */}
              {earningCategories.length === 0 ? (
                <p className="text-sm text-muted">No earning lines recorded yet for this cut-off.</p>
              ) : (
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {earningCategories.map((cat) => (
                    <div key={cat.key} className="rounded-xl border border-line bg-surface p-3">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-xs font-semibold text-ink">{cat.label}</span>
                        <span className="shrink-0 font-bold tabular-nums text-sm text-ink">
                          {formatMoney(cat.amountCents)}
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-bg">
                        <div
                          className="h-full rounded-full bg-brand"
                          style={{ width: `${Math.min(100, Math.max(2, cat.sharePercent))}%` }}
                        />
                      </div>
                      <div className="mt-1.5 flex items-center justify-between text-[11px] text-muted">
                        <span>{cat.employeeCount} {cat.employeeCount === 1 ? "employee" : "employees"}</span>
                        <span className="tabular-nums">{cat.sharePercent}% of gross</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Per-Employee Gross Lines Table */}
              <div className="overflow-x-auto rounded-xl border border-line bg-surface">
                <table className="w-full min-w-152 text-xs">
                  <thead>
                    <tr className="border-b border-line bg-bg/60 text-left text-[11px] uppercase tracking-wider text-muted">
                      <th className="px-3.5 py-2.5 font-semibold">Employee</th>
                      <th className="px-3 py-2.5 font-semibold">Earning Line Items</th>
                      <th className="px-3.5 py-2.5 text-right font-semibold">Gross Total</th>
                      <th className="px-3 py-2.5 text-right font-semibold">Links</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {activeSlips.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-3.5 py-4 text-center text-muted">
                          No matching employees in this payroll cut-off.
                        </td>
                      </tr>
                    ) : (
                      activeSlips.map((s) => {
                        const earnLines = s.lines.filter((l) => l.kind === "EARNING");
                        return (
                          <tr key={s.employeeId} className="align-top hover:bg-bg/40">
                            <td className="px-3.5 py-2.5">
                              <p className="font-semibold text-ink">{s.employeeName}</p>
                              <p className="text-[11px] text-muted">
                                {s.employeeNo} · {s.department}
                              </p>
                            </td>
                            <td className="px-3 py-2.5">
                              {earnLines.length === 0 ? (
                                <span className="text-muted">No earning lines</span>
                              ) : (
                                <ul className="space-y-1">
                                  {earnLines.map((l) => (
                                    <li key={l.id} className="flex flex-wrap items-baseline justify-between gap-2">
                                      <span className="text-ink">
                                        <span className="font-medium">{l.label}</span>
                                        {l.detail && <span className="ml-1.5 text-[11px] text-muted">({l.detail})</span>}
                                      </span>
                                      <span className="font-semibold tabular-nums text-ink">
                                        {formatMoney(l.amountCents)}
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </td>
                            <td className="px-3.5 py-2.5 text-right font-bold tabular-nums text-ink">
                              {formatMoney(s.grossCents)}
                            </td>
                            <td className="px-3 py-2.5 text-right whitespace-nowrap">
                              <div className="flex justify-end gap-2">
                                {s.payslipId && (
                                  <Link href={`/payslips/${s.payslipId}`} className="font-semibold text-brand hover:underline">
                                    Payslip
                                  </Link>
                                )}
                                <Link
                                  href={`/dtr?employee=${s.employeeId}&from=${startDate}&to=${endDate}`}
                                  className="font-semibold text-muted hover:text-ink hover:underline"
                                >
                                  DTR
                                </Link>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-line bg-bg/60 font-bold text-ink">
                      <td colSpan={2} className="px-3.5 py-2.5">
                        Total Gross Earnings ({activeSlips.length} shown)
                      </td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums">
                        {formatMoney(activeSlips.reduce((sum, s) => sum + s.grossCents, 0))}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <Link href={`/payroll/${periodId}`} className="text-brand hover:underline">
                          Full run →
                        </Link>
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}

          {/* ───────────── DEDUCTIONS DETAIL ───────────── */}
          {active === "deductions" && (
            <div className="space-y-4">
              {deductionCategories.length === 0 ? (
                <p className="text-sm text-muted">No employee deductions recorded for this cut-off.</p>
              ) : (
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {deductionCategories.map((cat) => (
                    <div key={cat.key} className="rounded-xl border border-line bg-surface p-3">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-xs font-semibold text-ink">{cat.label}</span>
                        <span className="shrink-0 font-bold tabular-nums text-sm text-danger">
                          −{formatMoney(cat.amountCents)}
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-bg">
                        <div
                          className="h-full rounded-full bg-danger/80"
                          style={{ width: `${Math.min(100, Math.max(2, cat.sharePercent))}%` }}
                        />
                      </div>
                      <div className="mt-1.5 flex items-center justify-between text-[11px] text-muted">
                        <span>{cat.employeeCount} {cat.employeeCount === 1 ? "employee" : "employees"}</span>
                        <span className="tabular-nums">{cat.sharePercent}% of deductions</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Per-Employee Deductions Table */}
              <div className="overflow-x-auto rounded-xl border border-line bg-surface">
                <table className="w-full min-w-152 text-xs">
                  <thead>
                    <tr className="border-b border-line bg-bg/60 text-left text-[11px] uppercase tracking-wider text-muted">
                      <th className="px-3.5 py-2.5 font-semibold">Employee</th>
                      <th className="px-3 py-2.5 font-semibold">Deduction Line Items</th>
                      <th className="px-3.5 py-2.5 text-right font-semibold">Total Deductions</th>
                      <th className="px-3 py-2.5 text-right font-semibold">Links</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {activeSlips.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-3.5 py-4 text-center text-muted">
                          No matching employees in this payroll cut-off.
                        </td>
                      </tr>
                    ) : (
                      activeSlips.map((s) => {
                        const dedLines = s.lines.filter((l) => l.kind === "DEDUCTION");
                        return (
                          <tr key={s.employeeId} className="align-top hover:bg-bg/40">
                            <td className="px-3.5 py-2.5">
                              <p className="font-semibold text-ink">{s.employeeName}</p>
                              <p className="text-[11px] text-muted">
                                {s.employeeNo} · {s.department}
                              </p>
                            </td>
                            <td className="px-3 py-2.5">
                              {dedLines.length === 0 ? (
                                <span className="text-muted">No deductions</span>
                              ) : (
                                <ul className="space-y-1">
                                  {dedLines.map((l) => (
                                    <li key={l.id} className="flex flex-wrap items-baseline justify-between gap-2">
                                      <span className="text-ink">
                                        <span className="font-medium">{l.label}</span>
                                        {l.detail && <span className="ml-1.5 text-[11px] text-muted">({l.detail})</span>}
                                      </span>
                                      <span className="font-semibold tabular-nums text-danger">
                                        −{formatMoney(l.amountCents)}
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </td>
                            <td className="px-3.5 py-2.5 text-right font-bold tabular-nums text-danger">
                              {s.deductionsCents > 0 ? `−${formatMoney(s.deductionsCents)}` : formatMoney(0)}
                            </td>
                            <td className="px-3 py-2.5 text-right whitespace-nowrap">
                              {s.payslipId && (
                                <Link href={`/payslips/${s.payslipId}`} className="font-semibold text-brand hover:underline">
                                  Payslip
                                </Link>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-line bg-bg/60 font-bold text-ink">
                      <td colSpan={2} className="px-3.5 py-2.5">
                        Total Employee Deductions ({activeSlips.length} shown)
                      </td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums text-danger">
                        −{formatMoney(activeSlips.reduce((sum, s) => sum + s.deductionsCents, 0))}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <Link href={`/payroll/${periodId}`} className="text-brand hover:underline">
                          Full run →
                        </Link>
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Separate Employer Statutory Contributions (informational, never subtracted from employee pay) */}
              {employerCategories.length > 0 && (
                <div className="rounded-xl border border-line bg-surface p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-ink">
                      Employer Statutory Contributions (Company Cost — not deducted from employee pay)
                    </p>
                    <span className="text-xs font-bold tabular-nums text-ink">
                      {formatMoney(totals.employerCostCents)}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {employerCategories.map((c) => (
                      <span
                        key={c.key}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-bg px-2.5 py-1 text-[11px]"
                      >
                        <span className="text-muted">{c.label}:</span>
                        <span className="font-semibold tabular-nums text-ink">{formatMoney(c.amountCents)}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ───────────── NET PAY & DISBURSEMENT DETAIL ───────────── */}
          {active === "net" && (
            <div className="space-y-4">
              {/* Reconciliation Waterfall & Payout Status */}
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-line bg-surface p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Gross Earnings</p>
                  <p className="mt-0.5 text-base font-bold tabular-nums text-ink">{formatMoney(totals.grossCents)}</p>
                  <p className="text-[11px] text-muted">Taxable: {formatMoney(totals.taxableCents)}</p>
                </div>
                <div className="rounded-xl border border-line bg-surface p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Less: Deductions</p>
                  <p className="mt-0.5 text-base font-bold tabular-nums text-danger">−{formatMoney(totals.deductionsCents)}</p>
                  <p className="text-[11px] text-muted">
                    Mandatory EE: {formatMoney(totals.mandatoryEeCents)} · Tax: {formatMoney(totals.taxWithheldCents)}
                  </p>
                </div>
                <div className="rounded-xl border border-success/40 bg-success/5 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-success">Net Disbursement</p>
                  <p className="mt-0.5 text-base font-bold tabular-nums text-success">{formatMoney(totals.netCents)}</p>
                  <p className="text-[11px] text-muted">{takeHomePct}% average take-home</p>
                </div>
                <div className="rounded-xl border border-line bg-surface p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Payout Status</p>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {payouts.confirmedCount > 0 && <Badge tone="success">{payouts.confirmedCount} paid</Badge>}
                    {payouts.pendingCount > 0 && <Badge tone="warning">{payouts.pendingCount} waiting</Badge>}
                    {payouts.disputedCount > 0 && <Badge tone="danger">{payouts.disputedCount} disputed</Badge>}
                    {payouts.unpaidCount > 0 && <Badge>{payouts.unpaidCount} unpaid</Badge>}
                  </div>
                  <p className="mt-1 text-[11px] text-muted">
                    Employer cost: {formatMoney(totals.employerCostCents)}
                  </p>
                </div>
              </div>

              {/* Department Net Pay Summary */}
              {departments.length > 0 && (
                <div className="rounded-xl border border-line bg-surface p-3">
                  <p className="text-xs font-semibold text-ink mb-2">Net Pay by Department</p>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {departments.map((d) => (
                      <div key={d.department} className="flex items-center justify-between gap-2 rounded-lg border border-line bg-bg/60 px-2.5 py-1.5 text-xs">
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-ink">{d.department}</p>
                          <p className="text-[11px] text-muted">{d.employeeCount} staff</p>
                        </div>
                        <span className="shrink-0 font-bold tabular-nums text-success">
                          {formatMoney(d.netCents)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Per-Employee Net Pay Table */}
              <div className="overflow-x-auto rounded-xl border border-line bg-surface">
                <table className="w-full min-w-2xl text-xs">
                  <thead>
                    <tr className="border-b border-line bg-bg/60 text-left text-[11px] uppercase tracking-wider text-muted">
                      <th className="px-3.5 py-2.5 font-semibold">Employee</th>
                      <th className="px-3 py-2.5 text-right font-semibold">Gross</th>
                      <th className="px-3 py-2.5 text-right font-semibold">Deductions</th>
                      <th className="px-3 py-2.5 text-right font-semibold">Net to Pay</th>
                      <th className="px-3 py-2.5 text-right font-semibold">Take-Home</th>
                      <th className="px-3 py-2.5 text-center font-semibold">Payout</th>
                      <th className="px-3 py-2.5 text-right font-semibold">Links</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {activeSlips.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-3.5 py-4 text-center text-muted">
                          No matching employees in this payroll cut-off.
                        </td>
                      </tr>
                    ) : (
                      activeSlips.map((s) => {
                        const pct = s.grossCents > 0 ? Math.round((s.netCents / s.grossCents) * 1000) / 10 : 0;
                        const badge = PAYOUT_BADGE[s.payoutStatus];
                        return (
                          <tr key={s.employeeId} className="hover:bg-bg/40">
                            <td className="px-3.5 py-2.5">
                              <p className="font-semibold text-ink">{s.employeeName}</p>
                              <p className="text-[11px] text-muted">
                                {s.employeeNo} · {s.department}
                              </p>
                            </td>
                            <td className="px-3 py-2.5 text-right tabular-nums text-ink">
                              {formatMoney(s.grossCents)}
                            </td>
                            <td className="px-3 py-2.5 text-right tabular-nums text-danger">
                              {s.deductionsCents > 0 ? `−${formatMoney(s.deductionsCents)}` : formatMoney(0)}
                            </td>
                            <td className={`px-3 py-2.5 text-right font-bold tabular-nums ${s.netCents < 0 ? "text-danger" : "text-success"}`}>
                              {formatMoney(s.netCents)}
                            </td>
                            <td className="px-3 py-2.5 text-right tabular-nums text-muted">
                              {pct}%
                            </td>
                            <td className="px-3 py-2.5 text-center">
                              {s.payslipId ? (
                                <PayrollPaidControl
                                  payslipId={s.payslipId}
                                  employeeName={s.employeeName}
                                  employeeNo={s.employeeNo}
                                  periodName={periodName}
                                  netCents={s.netCents}
                                  defaultDate={today}
                                  payout={s.latestPayout ?? null}
                                  canRecordPayment={canRecordPayment}
                                  compact
                                />
                              ) : (
                                <Badge tone={badge.tone}>{badge.label}</Badge>
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-right whitespace-nowrap">
                              <div className="flex justify-end gap-2">
                                {s.payslipId && (
                                  <Link href={`/payslips/${s.payslipId}`} className="font-semibold text-brand hover:underline">
                                    Payslip
                                  </Link>
                                )}
                                <Link
                                  href={`/dtr?employee=${s.employeeId}&from=${startDate}&to=${endDate}`}
                                  className="font-semibold text-muted hover:text-ink hover:underline"
                                >
                                  DTR
                                </Link>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-line bg-bg/60 font-bold text-ink">
                      <td className="px-3.5 py-2.5">Totals ({activeSlips.length} shown)</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">
                        {formatMoney(activeSlips.reduce((sum, s) => sum + s.grossCents, 0))}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-danger">
                        −{formatMoney(activeSlips.reduce((sum, s) => sum + s.deductionsCents, 0))}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-success">
                        {formatMoney(activeSlips.reduce((sum, s) => sum + s.netCents, 0))}
                      </td>
                      <td colSpan={3} className="px-3 py-2.5 text-right">
                        <Link href={`/payroll/${periodId}`} className="text-brand hover:underline">
                          Open full payroll run →
                        </Link>
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
