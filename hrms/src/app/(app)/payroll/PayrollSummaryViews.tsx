"use client";

import Link from "next/link";
import { useState, useMemo } from "react";
import { Badge, Card, Stat } from "@/components/ui";
import { formatMoney } from "@/lib/money";
import { formatDay, weekStart, addDays } from "@/lib/time";
import { PAYROLL_KIND_LABEL, PAYROLL_STATUS as STATUS } from "@/lib/labels";

export type PeriodSummaryItem = {
  id: string;
  name: string;
  kind: string;
  status: "DRAFT" | "CALCULATED" | "APPROVED" | "FINALIZED";
  startDate: string;
  endDate: string;
  payDate: string;
  payslipCount: number;
  grossCents: number;
  deductionsCents: number;
  netCents: number;
};

interface Props {
  periods: PeriodSummaryItem[];
}

type ViewTab = "cutoff" | "payday" | "week";

export function PayrollSummaryViews({ periods }: Props) {
  const [tab, setTab] = useState<ViewTab>("cutoff");
  const [search, setSearch] = useState("");
  const [selectedCutoffId, setSelectedCutoffId] = useState<string>("ALL");
  const [selectedPayDay, setSelectedPayDay] = useState<string>("ALL");
  const [activeKpi, setActiveKpi] = useState<"gross" | "deductions" | "net" | null>(null);

  const uniquePayDays = useMemo(() => {
    const set = new Set<string>();
    for (const p of periods) set.add(p.payDate);
    return Array.from(set).sort((a, b) => (a < b ? 1 : -1));
  }, [periods]);

  const filteredPeriods = useMemo(() => {
    return periods.filter((p) => {
      if (selectedCutoffId !== "ALL" && p.id !== selectedCutoffId) return false;
      if (selectedPayDay !== "ALL" && p.payDate !== selectedPayDay) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        p.name.toLowerCase().includes(q) ||
        p.payDate.includes(q) ||
        p.startDate.includes(q) ||
        p.endDate.includes(q) ||
        p.status.toLowerCase().includes(q)
      );
    });
  }, [periods, search, selectedCutoffId, selectedPayDay]);

  // Overall totals
  const overall = useMemo(() => {
    return filteredPeriods.reduce(
      (acc, p) => ({
        count: acc.count + p.payslipCount,
        gross: acc.gross + p.grossCents,
        ded: acc.ded + p.deductionsCents,
        net: acc.net + p.netCents,
      }),
      { count: 0, gross: 0, ded: 0, net: 0 }
    );
  }, [filteredPeriods]);

  // Per Pay Day Grouping
  const byPayDay = useMemo(() => {
    const map = new Map<
      string,
      {
        payDate: string;
        periods: PeriodSummaryItem[];
        payslipCount: number;
        grossCents: number;
        deductionsCents: number;
        netCents: number;
      }
    >();

    for (const p of filteredPeriods) {
      const existing = map.get(p.payDate) ?? {
        payDate: p.payDate,
        periods: [],
        payslipCount: 0,
        grossCents: 0,
        deductionsCents: 0,
        netCents: 0,
      };
      existing.periods.push(p);
      existing.payslipCount += p.payslipCount;
      existing.grossCents += p.grossCents;
      existing.deductionsCents += p.deductionsCents;
      existing.netCents += p.netCents;
      map.set(p.payDate, existing);
    }

    return Array.from(map.values()).sort((a, b) => (a.payDate < b.payDate ? 1 : -1));
  }, [filteredPeriods]);

  // Per Week Grouping (by Monday of pay date week)
  const byWeek = useMemo(() => {
    const map = new Map<
      string,
      {
        weekStartDay: string;
        weekEndDay: string;
        periods: PeriodSummaryItem[];
        payslipCount: number;
        grossCents: number;
        deductionsCents: number;
        netCents: number;
      }
    >();

    for (const p of filteredPeriods) {
      const mon = weekStart(p.payDate);
      const sun = addDays(mon, 6);
      const existing = map.get(mon) ?? {
        weekStartDay: mon,
        weekEndDay: sun,
        periods: [],
        payslipCount: 0,
        grossCents: 0,
        deductionsCents: 0,
        netCents: 0,
      };
      existing.periods.push(p);
      existing.payslipCount += p.payslipCount;
      existing.grossCents += p.grossCents;
      existing.deductionsCents += p.deductionsCents;
      existing.netCents += p.netCents;
      map.set(mon, existing);
    }

    return Array.from(map.values()).sort((a, b) => (a.weekStartDay < b.weekStartDay ? 1 : -1));
  }, [filteredPeriods]);

  return (
    <div className="space-y-5">
      {/* KPI Overview Summary Stats (Gross, Deductions, Net Payout are clickable for full period drill-down) */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Periods Tracked" value={filteredPeriods.length} />

        <button
          type="button"
          onClick={() => setActiveKpi((k) => (k === "gross" ? null : "gross"))}
          aria-expanded={activeKpi === "gross"}
          className={`rounded-2xl border p-4 text-left transition focus:outline-none focus:ring-2 focus:ring-brand/40 ${
            activeKpi === "gross"
              ? "border-brand bg-brand/5 ring-1 ring-brand/30"
              : "border-line bg-surface hover:border-brand/50 hover:bg-bg/60"
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <p className="text-xs font-medium uppercase tracking-wide text-muted">Total Gross</p>
            <span className="text-[10px] font-semibold text-brand">{activeKpi === "gross" ? "▲" : "▾"}</span>
          </div>
          <p className="mt-1 text-2xl font-bold tabular-nums text-ink">{formatMoney(overall.gross)}</p>
          <p className="mt-0.5 text-[11px] text-muted">Click for breakdown</p>
        </button>

        <button
          type="button"
          onClick={() => setActiveKpi((k) => (k === "deductions" ? null : "deductions"))}
          aria-expanded={activeKpi === "deductions"}
          className={`rounded-2xl border p-4 text-left transition focus:outline-none focus:ring-2 focus:ring-danger/40 ${
            activeKpi === "deductions"
              ? "border-danger/70 bg-danger/5 ring-1 ring-danger/30"
              : "border-line bg-surface hover:border-danger/50 hover:bg-bg/60"
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <p className="text-xs font-medium uppercase tracking-wide text-muted">Total Deductions</p>
            <span className="text-[10px] font-semibold text-danger">{activeKpi === "deductions" ? "▲" : "▾"}</span>
          </div>
          <p className="mt-1 text-2xl font-bold tabular-nums text-ink">{formatMoney(overall.ded)}</p>
          <p className="mt-0.5 text-[11px] text-muted">Click for breakdown</p>
        </button>

        <button
          type="button"
          onClick={() => setActiveKpi((k) => (k === "net" ? null : "net"))}
          aria-expanded={activeKpi === "net"}
          className={`rounded-2xl border p-4 text-left transition focus:outline-none focus:ring-2 focus:ring-success/40 ${
            activeKpi === "net"
              ? "border-success/70 bg-success/5 ring-1 ring-success/30"
              : "border-line bg-surface hover:border-success/50 hover:bg-bg/60"
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <p className="text-xs font-medium uppercase tracking-wide text-muted">Total Net Payout</p>
            <span className="text-[10px] font-semibold text-success">{activeKpi === "net" ? "▲" : "▾"}</span>
          </div>
          <p className="mt-1 text-2xl font-bold tabular-nums text-success">{formatMoney(overall.net)}</p>
          <p className="mt-0.5 text-[11px] text-muted">Click for breakdown</p>
        </button>
      </div>

      {/* Expandable Cross-Period KPI Detail Drawer */}
      {activeKpi && (
        <Card className="space-y-3 border-brand/30 bg-bg/40 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2.5">
            <div>
              <h3 className="text-sm font-bold text-ink">
                {activeKpi === "gross" && `Total Gross Breakdown across ${filteredPeriods.length} Pay Periods`}
                {activeKpi === "deductions" && `Total Deductions Breakdown across ${filteredPeriods.length} Pay Periods`}
                {activeKpi === "net" && `Total Net Payout Breakdown across ${filteredPeriods.length} Pay Periods`}
              </h3>
              <p className="text-xs text-muted">
                Click any period name to open its complete line-by-line payroll register.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveKpi(null)}
              className="rounded-lg border border-line bg-surface px-2.5 py-1 text-xs font-semibold text-muted hover:text-ink"
            >
              Close ✕
            </button>
          </div>
          <div className="overflow-x-auto rounded-xl border border-line bg-surface">
            <table className="w-full min-w-136 text-xs">
              <thead>
                <tr className="border-b border-line bg-bg/60 text-left text-[11px] uppercase tracking-wider text-muted">
                  <th className="px-3.5 py-2 font-semibold">Pay Period</th>
                  <th className="px-3 py-2 font-semibold">Pay Day</th>
                  <th className="px-3 py-2 text-center font-semibold">Staff</th>
                  <th className="px-3 py-2 text-right font-semibold">
                    {activeKpi === "gross" ? "Gross" : activeKpi === "deductions" ? "Deductions" : "Net Payout"}
                  </th>
                  <th className="px-3 py-2 text-right font-semibold">Share</th>
                  <th className="px-3.5 py-2 text-right font-semibold">Register</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredPeriods.map((p) => {
                  const val =
                    activeKpi === "gross"
                      ? p.grossCents
                      : activeKpi === "deductions"
                        ? p.deductionsCents
                        : p.netCents;
                  const denom =
                    activeKpi === "gross"
                      ? overall.gross
                      : activeKpi === "deductions"
                        ? overall.ded
                        : overall.net;
                  const pct = denom > 0 ? Math.round((val / denom) * 1000) / 10 : 0;
                  return (
                    <tr key={p.id} className="hover:bg-bg/40">
                      <td className="px-3.5 py-2 font-semibold text-ink">
                        <Link href={`/payroll/${p.id}`} className="hover:text-brand hover:underline">
                          {p.name}
                        </Link>
                      </td>
                      <td className="px-3 py-2 text-muted">{formatDay(p.payDate, { month: "short", day: "numeric", year: "numeric" })}</td>
                      <td className="px-3 py-2 text-center tabular-nums text-muted">{p.payslipCount}</td>
                      <td
                        className={`px-3 py-2 text-right font-bold tabular-nums ${
                          activeKpi === "deductions"
                            ? "text-danger"
                            : activeKpi === "net"
                              ? "text-success"
                              : "text-ink"
                        }`}
                      >
                        {activeKpi === "deductions" && val > 0 ? `−${formatMoney(val)}` : formatMoney(val)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-muted">{pct}%</td>
                      <td className="px-3.5 py-2 text-right">
                        <Link href={`/payroll/${p.id}`} className="font-semibold text-brand hover:underline">
                          Open →
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* View Switcher Tabs & Search Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
        <div className="flex rounded-xl bg-bg p-1 border border-line">
          <button
            type="button"
            onClick={() => setTab("cutoff")}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              tab === "cutoff"
                ? "bg-surface text-ink shadow-sm ring-1 ring-line"
                : "text-muted hover:text-ink"
            }`}
          >
            <span>📅</span>
            <span>Per Pay Cut-off</span>
            <span className="rounded-full bg-brand/10 px-1.5 py-0.5 text-[10px] font-bold text-brand">
              {filteredPeriods.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setTab("payday")}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              tab === "payday"
                ? "bg-surface text-ink shadow-sm ring-1 ring-line"
                : "text-muted hover:text-ink"
            }`}
          >
            <span>💳</span>
            <span>Per Pay Day</span>
            <span className="rounded-full bg-brand/10 px-1.5 py-0.5 text-[10px] font-bold text-brand">
              {byPayDay.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setTab("week")}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              tab === "week"
                ? "bg-surface text-ink shadow-sm ring-1 ring-line"
                : "text-muted hover:text-ink"
            }`}
          >
            <span>📊</span>
            <span>Per Week</span>
            <span className="rounded-full bg-brand/10 px-1.5 py-0.5 text-[10px] font-bold text-brand">
              {byWeek.length}
            </span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by cut-off"
            value={selectedCutoffId}
            onChange={(e) => setSelectedCutoffId(e.target.value)}
            className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-ink focus:border-brand focus:outline-none"
          >
            <option value="ALL">All Cut-offs ({periods.length})</option>
            {periods.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by pay day"
            value={selectedPayDay}
            onChange={(e) => setSelectedPayDay(e.target.value)}
            className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-ink focus:border-brand focus:outline-none"
          >
            <option value="ALL">All Pay Days ({uniquePayDays.length})</option>
            {uniquePayDays.map((d) => (
              <option key={d} value={d}>
                {formatDay(d, { weekday: "short", month: "short", day: "numeric", year: "numeric" })}
              </option>
            ))}
          </select>

          <input
            type="search"
            placeholder="Search…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-36 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs text-ink placeholder:text-muted focus:border-brand focus:outline-none"
          />

          {(selectedCutoffId !== "ALL" || selectedPayDay !== "ALL" || search) && (
            <button
              type="button"
              onClick={() => {
                setSelectedCutoffId("ALL");
                setSelectedPayDay("ALL");
                setSearch("");
              }}
              className="rounded-lg border border-line bg-surface px-2 py-1.5 text-xs font-semibold text-muted hover:text-ink"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* TAB 1: SUMMARY PER PAY CUT-OFF */}
      {tab === "cutoff" && (
        <Card className="overflow-x-auto p-0 shadow-sm">
          <div className="border-b border-line bg-surface/50 px-5 py-3">
            <h3 className="text-sm font-semibold text-ink">Summary per Pay Cut-off</h3>
            <p className="text-xs text-muted">All payroll periods with headcount, gross earnings, total deductions, and net payout.</p>
          </div>
          <table className="w-full min-w-3xl text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs uppercase tracking-wider text-muted">
                <th className="px-5 py-3 font-semibold">Pay Cut-Off Period</th>
                <th className="px-3 py-3 font-semibold">Pay Day</th>
                <th className="px-3 py-3 text-center font-semibold">Staff</th>
                <th className="px-3 py-3 text-right font-semibold">Gross Pay</th>
                <th className="px-3 py-3 text-right font-semibold">Deductions</th>
                <th className="px-3 py-3 text-right font-semibold">Net Payout</th>
                <th className="px-4 py-3 text-center font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold"><span className="sr-only">Action</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filteredPeriods.map((p) => {
                const s = STATUS[p.status];
                return (
                  <tr key={p.id} className="transition hover:bg-bg/60">
                    <td className="px-5 py-3">
                      <div className="min-w-0">
                        <Link href={`/payroll/${p.id}`} className="font-semibold text-ink hover:text-brand">
                          {p.name}
                        </Link>
                        {p.kind !== "REGULAR" && (
                          <span className="ml-2 inline-block">
                            <Badge tone="brand">
                              {(PAYROLL_KIND_LABEL as Record<string, string>)[p.kind] ?? p.kind}
                            </Badge>
                          </span>
                        )}
                        <p className="text-xs text-muted">
                          {formatDay(p.startDate, { month: "short", day: "numeric" })} –{" "}
                          {formatDay(p.endDate, { month: "short", day: "numeric", year: "numeric" })}
                        </p>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-xs text-ink font-medium">
                      {formatDay(p.payDate, { month: "short", day: "numeric", year: "numeric" })}
                    </td>
                    <td className="px-3 py-3 text-center tabular-nums text-xs font-semibold text-muted">
                      {p.payslipCount > 0 ? `${p.payslipCount} staff` : "—"}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums text-xs">
                      {formatMoney(p.grossCents)}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums text-xs text-muted">
                      {p.deductionsCents > 0 ? `−${formatMoney(p.deductionsCents)}` : "₱0.00"}
                    </td>
                    <td className="px-3 py-3 text-right font-bold tabular-nums text-xs text-success">
                      {formatMoney(p.netCents)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <Badge tone={s.tone}>{s.label}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/payroll/${p.id}`}
                        className="inline-flex items-center gap-1 rounded-md border border-line px-2.5 py-1 text-xs font-semibold text-brand hover:bg-brand/10 transition"
                      >
                        <span>Open</span>
                        <span aria-hidden>→</span>
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}

      {/* TAB 2: SUMMARY PER PAY DAY */}
      {tab === "payday" && (
        <div className="space-y-4">
          <Card className="overflow-x-auto p-0 shadow-sm">
            <div className="border-b border-line bg-surface/50 px-5 py-3">
              <h3 className="text-sm font-semibold text-ink">Summary per Pay Day</h3>
              <p className="text-xs text-muted">All disbursements grouped by scheduled pay release date.</p>
            </div>
            <table className="w-full min-w-3xl text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs uppercase tracking-wider text-muted">
                  <th className="px-5 py-3 font-semibold">Pay Day (Disbursement Date)</th>
                  <th className="px-3 py-3 text-center font-semibold">Periods</th>
                  <th className="px-3 py-3 text-center font-semibold">People Paid</th>
                  <th className="px-3 py-3 text-right font-semibold">Total Gross</th>
                  <th className="px-3 py-3 text-right font-semibold">Total Deductions</th>
                  <th className="px-4 py-3 text-right font-semibold">Total Net Payout</th>
                  <th className="px-4 py-3 font-semibold">Cut-Offs Included</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {byPayDay.map((group) => (
                  <tr key={group.payDate} className="transition hover:bg-bg/60">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <span className="text-base" aria-hidden>💳</span>
                        <div>
                          <p className="font-bold text-ink">
                            {formatDay(group.payDate, { weekday: "short", month: "short", day: "numeric", year: "numeric" })}
                          </p>
                          <p className="text-xs text-muted">Pay Day: {group.payDate}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3.5 text-center font-semibold text-xs text-muted">
                      {group.periods.length} {group.periods.length === 1 ? "cut-off" : "cut-offs"}
                    </td>
                    <td className="px-3 py-3.5 text-center tabular-nums text-xs font-semibold">
                      {group.payslipCount} staff
                    </td>
                    <td className="px-3 py-3.5 text-right tabular-nums text-xs">
                      {formatMoney(group.grossCents)}
                    </td>
                    <td className="px-3 py-3.5 text-right tabular-nums text-xs text-muted">
                      {group.deductionsCents > 0 ? `−${formatMoney(group.deductionsCents)}` : "₱0.00"}
                    </td>
                    <td className="px-4 py-3.5 text-right font-bold tabular-nums text-sm text-success">
                      {formatMoney(group.netCents)}
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <div className="flex flex-wrap gap-1.5">
                        {group.periods.map((p) => (
                          <Link
                            key={p.id}
                            href={`/payroll/${p.id}`}
                            className="inline-flex items-center gap-1 rounded bg-bg px-2 py-0.5 text-xs font-medium text-brand hover:underline border border-line"
                          >
                            <span>{p.name}</span>
                          </Link>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      {/* TAB 3: SUMMARY PER WEEK */}
      {tab === "week" && (
        <div className="space-y-4">
          <Card className="overflow-x-auto p-0 shadow-sm">
            <div className="border-b border-line bg-surface/50 px-5 py-3">
              <h3 className="text-sm font-semibold text-ink">Summary per Week</h3>
              <p className="text-xs text-muted">Weekly aggregated payroll expenditure and net disbursements.</p>
            </div>
            <table className="w-full min-w-3xl text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs uppercase tracking-wider text-muted">
                  <th className="px-5 py-3 font-semibold">Calendar Week Range</th>
                  <th className="px-3 py-3 text-center font-semibold">Cut-Offs</th>
                  <th className="px-3 py-3 text-center font-semibold">Headcount</th>
                  <th className="px-3 py-3 text-right font-semibold">Weekly Gross</th>
                  <th className="px-3 py-3 text-right font-semibold">Weekly Deductions</th>
                  <th className="px-4 py-3 text-right font-semibold">Weekly Net Payout</th>
                  <th className="px-4 py-3 font-semibold">Periods Included</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {byWeek.map((group) => (
                  <tr key={group.weekStartDay} className="transition hover:bg-bg/60">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <span className="text-base" aria-hidden>📊</span>
                        <div>
                          <p className="font-bold text-ink">
                            Week of {formatDay(group.weekStartDay, { month: "short", day: "numeric" })} –{" "}
                            {formatDay(group.weekEndDay, { month: "short", day: "numeric", year: "numeric" })}
                          </p>
                          <p className="text-xs text-muted">Monday to Sunday schedule</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3.5 text-center font-semibold text-xs text-muted">
                      {group.periods.length} {group.periods.length === 1 ? "run" : "runs"}
                    </td>
                    <td className="px-3 py-3.5 text-center tabular-nums text-xs font-semibold">
                      {group.payslipCount} staff
                    </td>
                    <td className="px-3 py-3.5 text-right tabular-nums text-xs">
                      {formatMoney(group.grossCents)}
                    </td>
                    <td className="px-3 py-3.5 text-right tabular-nums text-xs text-muted">
                      {group.deductionsCents > 0 ? `−${formatMoney(group.deductionsCents)}` : "₱0.00"}
                    </td>
                    <td className="px-4 py-3.5 text-right font-bold tabular-nums text-sm text-success">
                      {formatMoney(group.netCents)}
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <div className="flex flex-wrap gap-1.5">
                        {group.periods.map((p) => (
                          <Link
                            key={p.id}
                            href={`/payroll/${p.id}`}
                            className="inline-flex items-center gap-1 rounded bg-bg px-2 py-0.5 text-xs font-medium text-brand hover:underline border border-line"
                          >
                            <span>{p.name}</span>
                          </Link>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      )}
    </div>
  );
}
