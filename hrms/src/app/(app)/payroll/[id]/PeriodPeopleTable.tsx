"use client";

import Link from "next/link";
import { useState, useMemo } from "react";
import { Badge, Card } from "@/components/ui";
import { formatMoney } from "@/lib/money";
import { formatDay, formatDuration, formatTime } from "@/lib/time";
import { StampIcon } from "@/components/Icon";
import { mapUrl } from "@/lib/locale";
import { loadPersonDays } from "../actions";
import { PayrollPaidControl, type LatestPayoutInfo } from "../MarkPaidModal";
import { BulkMarkPaid } from "./BulkMarkPaid";

export type ActivityStampItem = {
  id: string;
  at: string; // ISO string
  type: "IN" | "OUT" | "PAUSE_START" | "PAUSE_END";
  name: string;
  icon: string;
  issue: boolean;
  source: string;
  note: string | null;
  device: string | null;
  lat: number | null;
  lng: number | null;
};

export type ActivityDayItem = {
  day: string;
  status: string;
  workedMinutes: number;
  paidMinutes: number;
  approvedOtMinutes: number;
  overtimeMinutes: number;
  lateMinutes: number;
  undertimeMinutes: number;
  breakMinutes: number;
  dayCents: number;
  stamps: ActivityStampItem[];
};

export type PeriodPersonRow = {
  payslipId: string;
  employeeId: string;
  employeeNo: string;
  employeeName: string;
  isSubcontractor: boolean;
  engagementLabel: "Subcontractor" | "Employee";
  payType: string;
  baseRateCents: number;
  dailyRateCents: number;
  grossCents: number;
  deductionsCents: number;
  netCents: number;
  warnings: string[];
  workedDays: number;
  punches: number;
  days: ActivityDayItem[]; // filled in when the row is opened
  latestPayout: LatestPayoutInfo | null;
};

interface Props {
  periodId: string;
  periodName: string;
  today: string;
  canRecordPayment: boolean;
  people: PeriodPersonRow[];
  timezone: string;
}

const VERB = { IN: "in", OUT: "out", PAUSE_START: "start", PAUSE_END: "end" } as const;

export function PeriodPeopleTable({
  periodId,
  periodName,
  today,
  canRecordPayment,
  people,
  timezone,
}: Props) {
  const [filter, setFilter] = useState<"ALL" | "EMPLOYEE" | "SUBCONTRACTOR" | "PENDING" | "PAID">("ALL");
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  // Day-by-day details are fetched the first time a row is opened, not sent for everyone with the page.
  const [loaded, setLoaded] = useState<Record<string, ActivityDayItem[]>>({});
  const [loading, setLoading] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const daysOf = (p: PeriodPersonRow) => loaded[p.payslipId] ?? p.days;

  const filtered = useMemo(() => {
    return people.filter((p) => {
      if (filter === "EMPLOYEE" && p.isSubcontractor) return false;
      if (filter === "SUBCONTRACTOR" && !p.isSubcontractor) return false;
      if (filter === "PENDING" && p.latestPayout?.status === "CONFIRMED") return false;
      if (filter === "PAID" && p.latestPayout?.status !== "CONFIRMED") return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        p.employeeName.toLowerCase().includes(q) ||
        p.employeeNo.toLowerCase().includes(q) ||
        p.engagementLabel.toLowerCase().includes(q)
      );
    });
  }, [people, filter, search]);

  const toggleExpand = (person: PeriodPersonRow) => {
    const id = person.payslipId;
    setExpandedId((prev) => (prev === id ? null : id));
    if (expandedId === id || loaded[id] || person.days.length > 0) return;
    setLoading(id);
    setFailed(null);
    loadPersonDays(periodId, person.employeeId)
      .then((d) => setLoaded((prev) => ({ ...prev, [id]: d })))
      .catch(() => setFailed(id))
      .finally(() => setLoading((cur) => (cur === id ? null : cur)));
  };

  const countEmployees = people.filter((p) => !p.isSubcontractor).length;
  const countSubcontractors = people.filter((p) => p.isSubcontractor).length;
  const countPaid = people.filter((p) => p.latestPayout?.status === "CONFIRMED").length;
  const countPending = people.length - countPaid;
  // Same set the server pays: not yet Paid and owed more than zero.
  const unpaid = people.filter((p) => p.latestPayout?.status !== "CONFIRMED" && p.netCents > 0);

  return (
    <div className="space-y-4">
      {/* Payment Settlement Status Banner */}
      <div
        className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs ${
          countPending === 0 && people.length > 0
            ? "border-success/40 bg-success/10"
            : "border-warning/40 bg-warning/10"
        }`}
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-base" aria-hidden>{countPending === 0 && people.length > 0 ? "✅" : "💳"}</span>
          <p className="font-bold text-ink">
            Payment Status: {countPaid} of {people.length} Paid
          </p>
          {countPending === 0 && people.length > 0 ? (
            <Badge tone="success">All Paid · 0 Pending</Badge>
          ) : (
            <Badge tone="warning">{countPending} Pending Payment</Badge>
          )}
        </div>
        <div className="flex items-center gap-2">
          {canRecordPayment && unpaid.length > 0 && (
            <BulkMarkPaid
              periodId={periodId}
              periodName={periodName}
              count={unpaid.length}
              totalCents={unpaid.reduce((t, p) => t + p.netCents, 0)}
              defaultDate={today}
            />
          )}
          {countPending > 0 && (
            <button
              type="button"
              onClick={() => setFilter(filter === "PENDING" ? "ALL" : "PENDING")}
              className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                filter === "PENDING"
                  ? "border-warning bg-warning text-white"
                  : "border-warning/50 bg-surface text-warning hover:bg-warning/10"
              }`}
            >
              {filter === "PENDING" ? "Showing Pending Only (Show All)" : `Show ${countPending} Pending`}
            </button>
          )}
        </div>
      </div>

      {/* Controls Bar: Filter Tabs & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap rounded-xl bg-bg p-1 border border-line">
          <button
            type="button"
            onClick={() => setFilter("ALL")}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              filter === "ALL"
                ? "bg-surface text-ink shadow-sm ring-1 ring-line"
                : "text-muted hover:text-ink"
            }`}
          >
            All Staff ({people.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter("EMPLOYEE")}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              filter === "EMPLOYEE"
                ? "bg-surface text-ink shadow-sm ring-1 ring-line"
                : "text-muted hover:text-ink"
            }`}
          >
            Employees ({countEmployees})
          </button>
          <button
            type="button"
            onClick={() => setFilter("SUBCONTRACTOR")}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              filter === "SUBCONTRACTOR"
                ? "bg-surface text-ink shadow-sm ring-1 ring-line"
                : "text-muted hover:text-ink"
            }`}
          >
            Subcontractors ({countSubcontractors})
          </button>
          <button
            type="button"
            onClick={() => setFilter("PENDING")}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              filter === "PENDING"
                ? "bg-surface text-warning shadow-sm ring-1 ring-warning/40"
                : "text-muted hover:text-ink"
            }`}
          >
            Pending ({countPending})
          </button>
          <button
            type="button"
            onClick={() => setFilter("PAID")}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              filter === "PAID"
                ? "bg-surface text-success shadow-sm ring-1 ring-success/40"
                : "text-muted hover:text-ink"
            }`}
          >
            Paid ({countPaid})
          </button>
        </div>

        <input
          type="search"
          placeholder="Search by name or ID…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="rounded-lg border border-line bg-surface px-3 py-1.5 text-xs text-ink placeholder:text-muted focus:border-brand focus:outline-none"
        />
      </div>

      {/* Main Table */}
      <Card className="overflow-x-auto p-0 shadow-sm">
        <table className="w-full min-w-264 text-sm">
          <thead>
            <tr className="border-b border-line text-left text-xs uppercase tracking-wider text-muted">
              <th className="w-56 px-4 py-3 font-semibold">Person / Staff</th>
              <th className="w-28 px-3 py-3 text-center font-semibold">Engagement</th>
              <th className="w-28 px-3 py-3 text-right font-semibold">Rate / Day</th>
              <th className="w-32 px-3 py-3 text-right font-semibold">Gross</th>
              <th className="w-28 px-3 py-3 text-right font-semibold">Deductions</th>
              <th className="w-32 px-3 py-3 text-right font-semibold">Net Pay</th>
              <th className="w-44 px-3 py-3 text-right font-semibold">Payment / Proof</th>
              <th className="w-32 px-3 py-3 text-center font-semibold">Time Logs</th>
              <th className="w-24 px-3 py-3 text-right font-semibold"><span className="sr-only">Voucher</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {filtered.map((person) => {
              const isExpanded = expandedId === person.payslipId;
              const workedDaysCount = person.workedDays;
              const days = daysOf(person);

              return (
                <tr key={person.payslipId} className="group transition hover:bg-bg/40">
                  <td colSpan={9} className="p-0">
                    <div className="flex w-full min-w-264 items-center divide-x divide-line/30">
                      {/* Person Details */}
                      <div className="w-56 shrink-0 px-4 py-3">
                        <p className="font-semibold text-ink leading-snug">{person.employeeName}</p>
                        <p className="text-xs text-muted font-mono">{person.employeeNo}</p>
                        {person.warnings.map((w) => (
                          <p key={w} className="mt-0.5 text-[11px] text-warning">{w}</p>
                        ))}
                      </div>

                      {/* Engagement Role Badge */}
                      <div className="w-28 shrink-0 px-3 py-3 text-center">
                        <Badge tone={person.isSubcontractor ? "brand" : "neutral"}>
                          {person.engagementLabel}
                        </Badge>
                      </div>

                      {/* How Much Per Day */}
                      <div className="w-28 shrink-0 px-3 py-3 text-right tabular-nums text-xs">
                        <span className="font-semibold text-ink">{formatMoney(person.dailyRateCents)}</span>
                        <span className="block text-[11px] text-muted">/ day</span>
                      </div>

                      {/* How Much Per Cut-Off (Gross) */}
                      <div className="w-32 shrink-0 px-3 py-3 text-right tabular-nums text-xs font-semibold text-ink">
                        {formatMoney(person.grossCents)}
                      </div>

                      {/* Deductions */}
                      <div className="w-28 shrink-0 px-3 py-3 text-right tabular-nums text-xs text-muted">
                        {person.deductionsCents > 0 ? `−${formatMoney(person.deductionsCents)}` : "₱0.00"}
                      </div>

                      {/* Expecting to Receive (Net Pay) */}
                      <div className="w-32 shrink-0 px-3 py-3 text-right tabular-nums text-sm font-bold text-success">
                        {formatMoney(person.netCents)}
                      </div>

                      {/* Payment / Mark Paid Button & Proof Link */}
                      <div className="w-44 shrink-0 px-3 py-3 text-right">
                        <PayrollPaidControl
                          payslipId={person.payslipId}
                          employeeName={person.employeeName}
                          employeeNo={person.employeeNo}
                          periodName={periodName}
                          netCents={person.netCents}
                          defaultDate={today}
                          payout={person.latestPayout}
                          canRecordPayment={canRecordPayment}
                        />
                      </div>

                      {/* Detailed Time Stamp Trigger */}
                      <div className="w-32 shrink-0 px-3 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => toggleExpand(person)}
                          className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                            isExpanded
                              ? "bg-brand text-brand-ink"
                              : "border border-line bg-surface text-ink hover:border-brand"
                          }`}
                        >
                          <span>⏱️ {workedDaysCount}d logs</span>
                          <span className="text-[10px]">{isExpanded ? "▲" : "▼"}</span>
                        </button>
                      </div>

                      {/* Link to Payslip Voucher */}
                      <div className="w-24 shrink-0 px-3 py-3 text-right">
                        <Link
                          href={`/payslips/${person.payslipId}`}
                          className="font-semibold text-xs text-brand hover:underline inline-flex items-center gap-1"
                        >
                          <span>Voucher</span>
                          <span aria-hidden>→</span>
                        </Link>
                      </div>
                    </div>

                    {/* EXPANDABLE ACCORDION: DETAILED TIME STAMP BREAKDOWN */}
                    {isExpanded && (
                      <div className="border-t border-line bg-bg/80 p-4">
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                          <h4 className="text-xs font-bold uppercase tracking-wider text-muted">
                            Detailed Time Stamp Log & Daily Earnings: {person.employeeName} ({person.engagementLabel})
                          </h4>
                          <span className="text-xs text-muted">
                            Daily rate: <strong className="text-ink">{formatMoney(person.dailyRateCents)}</strong> · Cut-off Gross: <strong className="text-ink">{formatMoney(person.grossCents)}</strong> · Net to Receive: <strong className="text-success">{formatMoney(person.netCents)}</strong>
                          </span>
                        </div>

                        {loading === person.payslipId ? (
                          <p className="text-xs text-muted" role="status">Loading the daily log…</p>
                        ) : failed === person.payslipId ? (
                          <p className="text-xs text-danger" role="alert">Could not load the daily log. Close this row and open it again.</p>
                        ) : days.length === 0 ? (
                          <p className="text-xs text-muted italic">No time events or attendance recorded for this period.</p>
                        ) : (
                          <div className="space-y-2">
                            <div className="overflow-x-auto rounded-xl border border-line bg-surface shadow-xs">
                              <table className="w-full min-w-200 text-xs">
                                <thead>
                                  <tr className="border-b border-line bg-bg/40 text-left text-muted">
                                    <th className="px-3 py-2 font-semibold">Date & Day</th>
                                    <th className="px-2 py-2 text-center font-semibold">Status</th>
                                    <th className="px-3 py-2 font-semibold">Time In</th>
                                    <th className="px-3 py-2 font-semibold">Time Out</th>
                                    <th className="px-2 py-2 text-center font-semibold">Worked</th>
                                    <th className="px-2 py-2 text-center font-semibold">Breaks</th>
                                    <th className="px-2 py-2 text-center font-semibold">Late/Under</th>
                                    <th className="px-2 py-2 text-center font-semibold">Overtime</th>
                                    <th className="px-3 py-2 text-right font-semibold">Daily Pay Earned</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-line">
                                  {days.map((day) => {
                                    const inStamp = day.stamps.find((s) => s.type === "IN");
                                    const outStamp = day.stamps.filter((s) => s.type === "OUT").pop();
                                    const isPaid = day.dayCents > 0;

                                    return (
                                      <tr key={day.day} className="hover:bg-bg/40 transition">
                                        <td className="px-3 py-2 font-medium text-ink">
                                          {formatDay(day.day, { weekday: "short", month: "short", day: "numeric" })}
                                        </td>
                                        <td className="px-2 py-2 text-center">
                                          <Badge
                                            tone={
                                              day.status === "PRESENT"
                                                ? "success"
                                                : day.status === "ABSENT"
                                                ? "danger"
                                                : day.status === "LEAVE"
                                                ? "brand"
                                                : "neutral"
                                            }
                                          >
                                            {day.status}
                                          </Badge>
                                        </td>
                                        <td className="px-3 py-2 font-mono tabular-nums">
                                          {inStamp ? (
                                            formatTime(new Date(inStamp.at), timezone)
                                          ) : day.status === "ABSENT" ? (
                                            <span className="text-danger font-medium">No Time In</span>
                                          ) : (
                                            "—"
                                          )}
                                        </td>
                                        <td className="px-3 py-2 font-mono tabular-nums">
                                          {outStamp ? (
                                            formatTime(new Date(outStamp.at), timezone)
                                          ) : inStamp ? (
                                            <span className="text-warning font-medium">No Log Out</span>
                                          ) : (
                                            "—"
                                          )}
                                        </td>
                                        <td className="px-2 py-2 text-center tabular-nums">
                                          {day.workedMinutes > 0 ? formatDuration(day.workedMinutes) : "—"}
                                        </td>
                                        <td className="px-2 py-2 text-center tabular-nums text-muted">
                                          {day.breakMinutes > 0 ? formatDuration(day.breakMinutes) : "—"}
                                        </td>
                                        <td className="px-2 py-2 text-center tabular-nums">
                                          {day.lateMinutes > 0 || day.undertimeMinutes > 0 ? (
                                            <span className="text-warning font-semibold">
                                              {day.lateMinutes > 0 && `+${day.lateMinutes}m late `}
                                              {day.undertimeMinutes > 0 && `-${day.undertimeMinutes}m under`}
                                            </span>
                                          ) : (
                                            "—"
                                          )}
                                        </td>
                                        <td className="px-2 py-2 text-center tabular-nums">
                                          {day.approvedOtMinutes > 0 ? (
                                            <div>
                                              <span className="text-success font-semibold">
                                                +{formatDuration(day.approvedOtMinutes)} Approved
                                              </span>
                                              {day.overtimeMinutes > day.approvedOtMinutes && (
                                                <span className="block text-[10px] text-muted">
                                                  ({formatDuration(day.overtimeMinutes - day.approvedOtMinutes)} unapproved)
                                                </span>
                                              )}
                                            </div>
                                          ) : day.overtimeMinutes > 0 ? (
                                            <span className="text-muted text-[11px]">Unapproved (₱0.00)</span>
                                          ) : (
                                            "—"
                                          )}
                                        </td>
                                        <td className="px-3 py-2 text-right tabular-nums font-bold">
                                          <span className={isPaid ? "text-ink" : "text-muted"}>
                                            {formatMoney(day.dayCents)}
                                          </span>
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>

                            {/* Detailed Punches Sub-List */}
                            <details className="mt-2 text-xs text-muted">
                              <summary className="cursor-pointer font-semibold text-brand hover:underline">
                                View individual time-stamp punch events & GPS records ({person.punches} punches)
                              </summary>
                              <div className="mt-2 max-h-48 overflow-y-auto rounded-lg border border-line bg-surface p-2.5 space-y-1">
                                {days.flatMap((d) => d.stamps).length === 0 ? (
                                  <p>No punch records recorded.</p>
                                ) : (
                                  days.flatMap((d) => d.stamps).map((s) => (
                                    <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-line/40 py-1">
                                      <div className="flex items-center gap-2">
                                        <span className="font-mono font-bold text-ink">
                                          {formatTime(new Date(s.at), timezone)}
                                        </span>
                                        <span>
                                          <StampIcon value={s.icon} className="h-3.5 w-3.5 inline align-text-bottom" /> {s.name} ({VERB[s.type] ?? s.type})
                                        </span>
                                        {s.issue && <span className="text-danger font-semibold">(issue)</span>}
                                        {s.source && <span className="rounded bg-line/60 px-1 py-0.5 text-[10px] text-muted">{s.source}</span>}
                                      </div>
                                      <div className="flex items-center gap-2 text-[11px]">
                                        {s.lat != null && s.lng != null ? (
                                          <a
                                            href={mapUrl(s.lat, s.lng)}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="text-brand hover:underline"
                                          >
                                            GPS: {s.lat.toFixed(4)}, {s.lng.toFixed(4)} {s.device ? `(${s.device})` : ""}
                                          </a>
                                        ) : (
                                          <span className="text-muted">No GPS coordinates</span>
                                        )}
                                      </div>
                                    </div>
                                  ))
                                )}
                              </div>
                            </details>
                          </div>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
