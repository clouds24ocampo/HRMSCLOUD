import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { regularMinutesOf, type Attendance } from "@/lib/payroll";
import { formatMoney } from "@/lib/money";
import { teamActivity } from "@/lib/pay-breakdown";
import { dbDate, formatDay, formatDuration, keyOfDbDate } from "@/lib/time";
import { Badge, Card } from "@/components/ui";
import { StandingPayBreakdown } from "./StandingPayBreakdown";
import { StandingPaySelector } from "./StandingPaySelector";
import { StandingDays } from "./StandingDays";
import { PayrollPaidControl, type LatestPayoutInfo } from "./MarkPaidModal";
import type { StandingEmployeeSlip } from "@/lib/standing-pay-breakdown";

const short = (d: Date) => formatDay(keyOfDbDate(d), { month: "short", day: "numeric" });
type Settings = { timezone: string; graceMinutes: number; daysPerYear: number; hoursPerDay: number; otMultiplierBp: number };

// Everyone, what they are owed for one cut-off not yet paid out, and under each person every day's time stamps and pay.
// Opens on the next pay day. Amounts are the payroll's own payslips; the per-day pay uses the same rule as the payroll.
export async function StandingPay({
  organizationId,
  today,
  pick,
  settings,
  canRecordPayment = false,
}: {
  organizationId: string;
  today: string;
  pick?: string;
  settings: Settings;
  canRecordPayment?: boolean;
}) {
  const periods = await prisma.payrollPeriod.findMany({
    where: { organizationId, kind: "REGULAR", OR: [{ status: { not: "FINALIZED" } }, { payDate: { gte: dbDate(today) } }] },
    orderBy: { payDate: "asc" },
    take: 24,
  });
  if (!periods.length) return null;
  const next = periods.find((p) => keyOfDbDate(p.payDate) >= today) ?? periods[periods.length - 1];
  const period = periods.find((p) => p.id === pick) ?? next;
  const [people, slips] = await Promise.all([
    prisma.employee.findMany({ where: { organizationId, status: { not: "SEPARATED" }, hireDate: { lte: period.endDate } }, select: { id: true, firstName: true, lastName: true, employeeNo: true, department: { select: { name: true } } }, orderBy: [{ lastName: "asc" }, { firstName: "asc" }] }),
    prisma.payslip.findMany({
      where: { periodId: period.id, organizationId },
      select: {
        id: true,
        employeeId: true,
        employeeNo: true,
        employeeName: true,
        grossCents: true,
        deductionsCents: true,
        netCents: true,
        employerCostCents: true,
        taxableCents: true,
        taxWithheldCents: true,
        mandatoryEeCents: true,
        inputs: true,
        lines: {
          orderBy: { sortOrder: "asc" },
          select: { id: true, kind: true, code: true, label: true, amountCents: true, detail: true },
        },
        payouts: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: {
            id: true,
            status: true,
            amountCents: true,
            method: true,
            reference: true,
            paidOn: true,
            proofKey: true,
            proofName: true,
          },
        },
      },
    }),
  ]);
  const activity = await teamActivity(organizationId, people.map((p) => p.id), keyOfDbDate(period.startDate), keyOfDbDate(period.endDate), today, settings);
  const byEmp = new Map(slips.map((s) => [s.employeeId, s]));
  const empById = new Map(people.map((p) => [p.id, p]));
  const seenEmpIds = new Set<string>();
  const toPayoutInfo = (
    p:
      | {
          id: string;
          status: "WAITING" | "CONFIRMED" | "DISPUTED";
          amountCents: number;
          method: string;
          reference: string | null;
          paidOn: Date;
          proofKey: string | null;
          proofName: string | null;
        }
      | undefined
  ): LatestPayoutInfo | null =>
    p
      ? {
          id: p.id,
          status: p.status,
          amountCents: p.amountCents,
          method: p.method,
          reference: p.reference,
          paidOn: keyOfDbDate(p.paidOn),
          hasProof: !!p.proofKey,
          proofName: p.proofName,
        }
      : null;

  const breakdownSlips: StandingEmployeeSlip[] = people.map((e) => {
    seenEmpIds.add(e.id);
    const s = byEmp.get(e.id);
    const out = s?.payouts[0];
    return {
      payslipId: s?.id ?? null,
      employeeId: e.id,
      employeeNo: e.employeeNo,
      employeeName: `${e.lastName}, ${e.firstName}`,
      department: e.department?.name ?? "Unassigned",
      grossCents: s?.grossCents ?? 0,
      deductionsCents: s?.deductionsCents ?? 0,
      netCents: s?.netCents ?? 0,
      employerCostCents: s?.employerCostCents ?? 0,
      taxableCents: s?.taxableCents ?? 0,
      taxWithheldCents: s?.taxWithheldCents ?? 0,
      mandatoryEeCents: s?.mandatoryEeCents ?? 0,
      payoutStatus: out?.status ?? "UNPAID",
      latestPayout: toPayoutInfo(out),
      lines: s?.lines ?? [],
    };
  });
  // Include any payslip belonging to an employee no longer in active `people` so totals always reconcile 100%.
  for (const s of slips) {
    if (seenEmpIds.has(s.employeeId)) continue;
    const emp = empById.get(s.employeeId);
    const out = s.payouts[0];
    breakdownSlips.push({
      payslipId: s.id,
      employeeId: s.employeeId,
      employeeNo: s.employeeNo,
      employeeName: emp ? `${emp.lastName}, ${emp.firstName}` : s.employeeName,
      department: emp?.department?.name ?? "Former / Unassigned",
      grossCents: s.grossCents,
      deductionsCents: s.deductionsCents,
      netCents: s.netCents,
      employerCostCents: s.employerCostCents,
      taxableCents: s.taxableCents,
      taxWithheldCents: s.taxWithheldCents,
      mandatoryEeCents: s.mandatoryEeCents,
      payoutStatus: out?.status ?? "UNPAID",
      latestPayout: toPayoutInfo(out),
      lines: s.lines,
    });
  }
  const paidPeopleCount = slips.filter((s) => s.payouts[0]?.status === "CONFIRMED").length;
  const pendingPeopleCount = slips.length - paidPeopleCount;
  const live = period.status !== "FINALIZED" && !period.calculatedById;
  const tz = settings.timezone;

  return (
    <Card className="space-y-4">
      <div className="space-y-3">
        <div>
          <h2 className="text-lg font-semibold">Standing pay · {period.name}</h2>
          <p className="text-sm text-muted">
            {short(period.startDate)} – {short(period.endDate)} · pay day <span className="font-semibold text-ink">{formatDay(keyOfDbDate(period.payDate), { weekday: "short", month: "short", day: "numeric" })}</span> ·{" "}
            {period.status === "FINALIZED" ? "final" : live ? "live: follows the time clock, updated hourly" : period.status.toLowerCase()}
          </p>
        </div>
        <StandingPaySelector
          periods={periods.map((p) => ({
            id: p.id,
            name: p.name,
            startDate: keyOfDbDate(p.startDate),
            endDate: keyOfDbDate(p.endDate),
            payDate: keyOfDbDate(p.payDate),
            status: p.status,
          }))}
          selectedId={period.id}
          nextPeriodId={next.id}
        />
      </div>

      <StandingPayBreakdown
        periodId={period.id}
        periodName={period.name}
        startDate={keyOfDbDate(period.startDate)}
        endDate={keyOfDbDate(period.endDate)}
        today={today}
        canRecordPayment={canRecordPayment}
        slips={breakdownSlips}
      />

      {slips.length > 0 && (
        <div
          className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
            pendingPeopleCount === 0
              ? "border-success/40 bg-success/10"
              : "border-warning/40 bg-warning/10"
          }`}
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-ink">
              Payroll Disbursement: {paidPeopleCount} / {slips.length} Paid
            </span>
            {pendingPeopleCount === 0 ? (
              <Badge tone="success">All Paid · 0 Pending</Badge>
            ) : (
              <Badge tone="warning">{pendingPeopleCount} Pending Payment</Badge>
            )}
          </div>
          <span className="text-[11px] text-muted">
            Click <strong>Mark Paid</strong> beside any person to upload Bank, Cash, or E-Wallet proof.
          </span>
        </div>
      )}

      <ul className="space-y-2" aria-label="Employees">
        {people.map((e) => {
          const s = byEmp.get(e.id);
          const a = (s?.inputs as { attendance?: Attendance } | null)?.attendance;
          const out = toPayoutInfo(s?.payouts[0]);
          const days = activity.get(e.id) ?? [];
          const flags = days.reduce((n, d) => n + (d.lateMinutes ? 1 : 0) + (d.noLocation ? 1 : 0) + (d.systemTimeout ? 1 : 0) + (d.status === "ABSENT" ? 1 : 0), 0);
          return (
            <li key={e.id} className="rounded-xl border border-line">
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
                <details className="min-w-0 flex-1">
                  <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-x-3 gap-y-1 marker:hidden">
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{e.lastName}, {e.firstName}</span>
                      <span className="block truncate text-xs text-muted">
                        {e.employeeNo}{e.department ? ` · ${e.department.name}` : ""} · {days.filter((d) => d.stamps.length).length} day{days.filter((d) => d.stamps.length).length === 1 ? "" : "s"} logged{a ? ` · ${formatDuration(regularMinutesOf(a)) || "0m"} paid` : ""}
                      </span>
                    </span>
                    <span className="flex items-center gap-2">
                      {flags > 0 && <Badge tone="warning">{flags} flag{flags === 1 ? "" : "s"}</Badge>}
                      <span className={`text-right font-bold tabular-nums ${s && s.netCents < 0 ? "text-danger" : ""}`}>{s ? formatMoney(s.netCents) : "—"}</span>
                    </span>
                  </summary>
                  <div className="mt-3 space-y-3 border-t border-line pt-3">
                    {s ? (
                      <p className="text-sm">
                        Gross {formatMoney(s.grossCents)} · deductions {formatMoney(s.deductionsCents)} · net <span className="font-semibold">{formatMoney(s.netCents)}</span> ·{" "}
                        <Link href={`/payslips/${s.id}`} className="font-semibold text-brand hover:underline">Payslip</Link> ·{" "}
                        <Link href={`/dtr?employee=${e.id}&from=${keyOfDbDate(period.startDate)}&to=${keyOfDbDate(period.endDate)}`} className="font-semibold text-brand hover:underline">DTR</Link>
                      </p>
                    ) : (
                      <p className="text-sm text-muted">Not in this payroll: <Link href={`/employees/${e.id}`} className="text-brand hover:underline">set a pay rate</Link> or calculate it.</p>
                    )}
                    {days.length === 0 ? <p className="text-sm text-muted">No time stamps in this cut-off.</p> : <StandingDays periodId={period.id} employeeId={e.id} tz={tz} />}
                  </div>
                </details>
                {s && (
                  <div className="shrink-0 self-start pt-0.5">
                    <PayrollPaidControl
                      payslipId={s.id}
                      employeeName={`${e.lastName}, ${e.firstName}`}
                      employeeNo={e.employeeNo}
                      periodName={period.name}
                      netCents={s.netCents}
                      defaultDate={today}
                      payout={out}
                      canRecordPayment={canRecordPayment}
                    />
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-muted">The day amounts are gross for the day (hours paid plus approved overtime). Deductions such as cash advances come off once, on the payslip.</p>
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        <Link href={`/payroll/${period.id}`} className="inline-block text-sm font-semibold text-brand hover:underline">Open this payroll to calculate, approve and finalize</Link>
        <a href={`/dtr/report?${new URLSearchParams({ employee: "all", from: keyOfDbDate(period.startDate), to: keyOfDbDate(period.endDate) })}`} className="inline-block text-sm font-semibold text-brand hover:underline">DTR report with daily wages (PDF)</a>
      </div>
    </Card>
  );
}
