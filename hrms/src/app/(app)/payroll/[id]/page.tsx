import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { formatMoney } from "@/lib/money";
import { PAYROLL_KIND_LABEL, PAYROLL_STATUS } from "@/lib/labels";
import { formatDay, keyOfDbDate, dayKey } from "@/lib/time";
import { getOrgSettings } from "@/lib/settings";
import { teamActivity } from "@/lib/pay-breakdown";
import { Badge, Card, PageHeader, Stat } from "@/components/ui";
import {
  AdjustmentForm,
  PeriodActions,
  RemoveAdjustmentButton,
  SkipForm,
} from "../PayrollForms";
import { MandatedBenefitsBar } from "../MandatedBenefitsBar";
import { PeriodPeopleTable, type PeriodPersonRow } from "./PeriodPeopleTable";
import { punchCount, workedDayCount } from "@/lib/payroll-days";
import { AutoDeductPenaltiesButton } from "./AutoDeductPenaltiesButton";
import { checkCutoffDtrApprovals } from "@/lib/dtr-approval";

const STEPS = ["DRAFT", "CALCULATED", "APPROVED", "FINALIZED"] as const;

function computeDailyRate(inputs: unknown): {
  dailyRateCents: number;
  baseRateCents: number;
  payType: string;
} {
  const inp = inputs as {
    payType?: string;
    rateCents?: number;
    factors?: {
      daysPerYear?: number;
      workDaysPerMonth?: number;
      hoursPerDay?: number;
    };
  } | null;
  const payType = inp?.payType ?? "MONTHLY";
  const rateCents = inp?.rateCents ?? 0;
  const f = inp?.factors ?? {
    workDaysPerMonth: 22,
    hoursPerDay: 8,
    daysPerYear: 313,
  };
  const dpy =
    f.daysPerYear ?? (f.workDaysPerMonth ? f.workDaysPerMonth * 12 : 313);

  let dailyRateCents = 0;
  if (payType === "DAILY") dailyRateCents = rateCents;
  else if (payType === "HOURLY")
    dailyRateCents = rateCents * (f.hoursPerDay || 8);
  else
    dailyRateCents = dpy
      ? Math.round((rateCents * 12) / dpy)
      : Math.round(rateCents / (f.workDaysPerMonth || 22));

  return { dailyRateCents, baseRateCents: rateCents, payType };
}

export default async function PeriodPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const me = await requireUser("/payroll");
  const settings = await getOrgSettings(me.organizationId);

  const p = await prisma.payrollPeriod.findFirst({
    where: { id, organizationId: me.organizationId },
    include: {
      payslips: {
        orderBy: { employeeName: "asc" },
        select: {
          id: true,
          employeeId: true,
          employeeNo: true,
          employeeName: true,
          grossCents: true,
          deductionsCents: true,
          netCents: true,
          employerCostCents: true,
          taxWithheldCents: true,
          inputs: true,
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
      },
      adjustments: {
        include: { employee: { select: { firstName: true, lastName: true } } },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  if (!p) notFound();

  const empIds = p.payslips.map((s) => s.employeeId);
  const from = keyOfDbDate(p.startDate);
  const to = keyOfDbDate(p.endDate);
  const today = dayKey(new Date(), settings.timezone);

  const [people, missing, actors, empProfiles, activityMap, dtrAudit] =
    await Promise.all([
      prisma.employee.findMany({
        where: {
          organizationId: me.organizationId,
          status: { not: "SEPARATED" },
        },
        select: { id: true, firstName: true, lastName: true, employeeNo: true },
        orderBy: { lastName: "asc" },
      }),
      prisma.employee.findMany({
        where: {
          organizationId: me.organizationId,
          status: { not: "SEPARATED" },
          compensations: { none: {} },
        },
        select: { firstName: true, lastName: true },
      }),
      prisma.user.findMany({
        where: {
          id: {
            in: [p.calculatedById, p.approvedById, p.finalizedById].filter(
              (x): x is string => !!x,
            ),
          },
        },
        select: { id: true, name: true },
      }),
      prisma.employee.findMany({
        where: { id: { in: empIds }, organizationId: me.organizationId },
        select: {
          id: true,
          user: { select: { role: { select: { key: true, name: true } } } },
          contracts: {
            select: { templateKey: true, title: true },
            take: 1,
            orderBy: { createdAt: "desc" },
          },
        },
      }),
      teamActivity(me.organizationId, empIds, from, to, today, {
        timezone: settings.timezone,
        graceMinutes: settings.graceMinutes,
        daysPerYear: settings.daysPerYear,
        hoursPerDay: settings.hoursPerDay,
        otMultiplierBp: settings.otMultiplierBp,
      }),
      checkCutoffDtrApprovals(me.organizationId, empIds, from, to),
    ]);

  const profileMap = new Map(empProfiles.map((e) => [e.id, e]));
  const skipped = new Set(p.skipEmployeeIds);
  const who = (uid: string | null) =>
    actors.find((a) => a.id === uid)?.name ?? "—";
  const sum = p.payslips.reduce(
    (a, s) => ({
      gross: a.gross + s.grossCents,
      ded: a.ded + s.deductionsCents,
      net: a.net + s.netCents,
      er: a.er + s.employerCostCents,
    }),
    { gross: 0, ded: 0, net: 0, er: 0 },
  );
  const status = PAYROLL_STATUS[p.status];
  const idx = STEPS.indexOf(p.status);
  const fmtDay = (d: Date) =>
    formatDay(keyOfDbDate(d), {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  const warnFor = (inputs: unknown) =>
    (inputs as { warnings?: string[] })?.warnings ?? [];

  // Format detailed person rows
  const peopleRows: PeriodPersonRow[] = p.payslips.map((s) => {
    const prof = profileMap.get(s.employeeId);
    const isSub =
      prof?.user?.role?.key === "SUBCONTRACTOR" ||
      ["PROJECT_BASED", "CONSULTANT"].includes(
        prof?.contracts[0]?.templateKey ?? "",
      );

    const { dailyRateCents, baseRateCents, payType } = computeDailyRate(
      s.inputs,
    );
    const rawDays = activityMap.get(s.employeeId) ?? [];
    const latest = s.payouts[0] ?? null;

    return {
      payslipId: s.id,
      employeeId: s.employeeId,
      employeeNo: s.employeeNo,
      employeeName: s.employeeName,
      isSubcontractor: isSub,
      engagementLabel: isSub ? "Subcontractor" : "Employee",
      payType,
      baseRateCents,
      dailyRateCents,
      grossCents: s.grossCents,
      deductionsCents: s.deductionsCents,
      netCents: s.netCents,
      warnings: warnFor(s.inputs),
      workedDays: workedDayCount(rawDays),
      punches: punchCount(rawDays),
      days: [], // the day-by-day details load when someone opens this person's row (they were 4 MB for 60 people)
      latestPayout: latest
        ? {
            id: latest.id,
            status: latest.status,
            amountCents: latest.amountCents,
            method: latest.method,
            reference: latest.reference,
            paidOn: keyOfDbDate(latest.paidOn),
            hasProof: !!latest.proofKey,
            proofName: latest.proofName,
          }
        : null,
    };
  });

  const canRecordPayment = can(me, "payslips.record_payment") || can(me, "payroll.manage");

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Link
        href="/payroll"
        className="text-sm font-medium text-muted hover:text-ink"
      >
        ← All pay periods
      </Link>
      <PageHeader
        title={p.name}
        subtitle={`${fmtDay(p.startDate)} – ${fmtDay(p.endDate)} · pay day ${fmtDay(p.payDate)}`}
        action={
          <div className="flex flex-wrap gap-2">
            {p.kind !== "REGULAR" && (
              <Badge tone="brand">{PAYROLL_KIND_LABEL[p.kind]}</Badge>
            )}
            {p.yearEnd && <Badge tone="warning">Year-end tax adjustment</Badge>}
            <Badge tone={status.tone}>{status.label}</Badge>
          </div>
        }
      />

      {/* Progress Steps */}
      <ol
        className="grid grid-cols-2 gap-2 sm:grid-cols-4"
        aria-label="Progress"
      >
        {STEPS.map((s, i) => (
          <li
            key={s}
            aria-current={i === idx ? "step" : undefined}
            className={`min-w-0 break-words rounded-xl border px-3 py-2 text-sm ${
              i <= idx
                ? "border-brand bg-brand/10 font-semibold text-brand"
                : "border-line text-muted"
            }`}
          >
            {PAYROLL_STATUS[s].label}
            <span className="block text-xs font-normal text-muted">
              {s === "CALCULATED" && p.calculatedAt
                ? p.calculatedById
                  ? who(p.calculatedById)
                  : "Automatic, live"
                : s === "APPROVED" && p.approvedAt
                  ? who(p.approvedById)
                  : s === "FINALIZED" && p.finalizedAt
                    ? who(p.finalizedById)
                    : "—"}
            </span>
          </li>
        ))}
      </ol>

      {/* Two-Tier DTR Approval Workflow Gating Banner */}
      <div
        className={`rounded-2xl border p-4 text-sm ${
          dtrAudit.pendingSupervisorCount > 0 ||
          dtrAudit.pendingUplineCount > 0 ||
          dtrAudit.rejectedCount > 0
            ? "border-warning/40 bg-warning/10"
            : "border-success/40 bg-success/10"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  dtrAudit.pendingSupervisorCount > 0 ||
                  dtrAudit.pendingUplineCount > 0 ||
                  dtrAudit.rejectedCount > 0
                    ? "bg-warning animate-pulse"
                    : "bg-success"
                }`}
              />
              <p className="font-bold text-ink">
                Two-Tier DTR Workflow Status ({dtrAudit.fullyApprovedCount} /{" "}
                {dtrAudit.totalRecords} DTR Days Fully Approved)
              </p>
            </div>
            <p className="mt-1 text-xs text-muted">
              {dtrAudit.pendingSupervisorCount > 0 &&
                `⚠️ ${dtrAudit.pendingSupervisorCount} day(s) awaiting Direct Line Supervisor review (Tier 1). `}
              {dtrAudit.pendingUplineCount > 0 &&
                `⏳ ${dtrAudit.pendingUplineCount} day(s) approved by supervisor but pending Higher Upline endorsement (Tier 2). `}
              {dtrAudit.rejectedCount > 0 &&
                `❌ ${dtrAudit.rejectedCount} day(s) rejected for punch or schedule correction. `}
              {dtrAudit.pendingSupervisorCount === 0 &&
                dtrAudit.pendingUplineCount === 0 &&
                dtrAudit.rejectedCount === 0 &&
                dtrAudit.totalRecords > 0 &&
                "✓ All subordinate DTR records for this cutoff period have passed Tier 1 Supervisor Approval and Tier 2 Upline Endorsement."}
            </p>
          </div>
          <Link
            href={`/schedule?view=daily&date=${to}`}
            className="rounded-xl border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink shadow-sm hover:border-brand hover:text-brand"
          >
            Review Schedule & DTR Approvals →
          </Link>
        </div>
      </div>

      {/* Action Buttons */}
      <Card>
        <PeriodActions
          id={p.id}
          status={p.status}
          hasSlips={p.payslips.length > 0}
        />
        {p.status === "FINALIZED" && (
          <p className="mt-2 text-sm text-muted">
            Locked. The database itself refuses changes to these payslips.
            Corrections go in as adjustments in the next period.
          </p>
        )}
      </Card>

      {/* Mandated Benefits Status & Toggle Bar */}
      <MandatedBenefitsBar deductStatutory={settings.deductStatutory} />

      {missing.length > 0 && p.status !== "FINALIZED" && (
        <div
          role="status"
          className="rounded-2xl border border-warning/40 bg-warning/10 p-4 text-sm"
        >
          <p className="font-semibold text-warning">
            Not paid: no pay rate for{" "}
            {missing.map((m) => `${m.firstName} ${m.lastName}`).join(", ")}
          </p>
          <p className="mt-1 text-muted">
            Set a pay rate on their profile, then calculate again.
          </p>
        </div>
      )}

      {/* Period Aggregates Stats */}
      {p.payslips.length > 0 && (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Gross pay" value={formatMoney(sum.gross)} />
            <Stat label="Deductions" value={formatMoney(sum.ded)} />
            <Stat
              label="Net pay to receive"
              value={formatMoney(sum.net)}
              tone="success"
            />
            <Stat label="Cost to employer" value={formatMoney(sum.er)} />
          </div>

          {/* Detailed People & Time Stamp Table */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-ink">
                  People in this Pay Period
                </h2>
                <p className="text-xs text-muted">
                  Includes employees and subcontractors with rates per day,
                  gross earnings per cut-off, deductions, expected net pay, and
                  detailed time stamp logs.
                </p>
              </div>
            </div>
            <PeriodPeopleTable
              periodId={p.id}
              periodName={p.name}
              today={today}
              canRecordPayment={canRecordPayment}
              people={peopleRows}
              timezone={settings.timezone}
            />
          </div>
        </>
      )}

      {p.status !== "FINALIZED" &&
        (p.kind !== "REGULAR" || skipped.size > 0) && (
          <Card>
            <h2 className="mb-1 text-lg font-semibold">Who is included</h2>
            <p className="mb-3 text-sm text-muted">
              Tick anyone to leave out of this payroll (for example someone not
              eligible). Then calculate again.
            </p>
            <SkipForm
              periodId={p.id}
              people={people.map((e) => ({
                id: e.id,
                label: `${e.lastName}, ${e.firstName}`,
              }))}
              skipped={p.skipEmployeeIds}
            />
          </Card>
        )}

      {p.status !== "FINALIZED" && (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xl" aria-hidden>
                  ⚖️
                </span>
                <h2 className="text-lg font-semibold text-ink">
                  Penalties & Adjustments
                </h2>
              </div>
              <p className="text-sm text-muted">
                Record deductions for infractions (no time in, no log out,
                unexcused absences, undertime, lates) as a fixed amount in pesos
                or percentage (%) of daily/basic pay. All penalties are audited
                with exact timestamps and itemized on the employee&apos;s
                payslip voucher.
              </p>
            </div>
            <AutoDeductPenaltiesButton
              periodId={p.id}
              disabled={p.status === "APPROVED"}
            />
          </div>

          {p.adjustments.length > 0 && (
            <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
              {p.adjustments.map((a) => {
                const isPenalty =
                  a.kind === "DEDUCTION" &&
                  (a.label.toLowerCase().includes("penalty") ||
                    a.label.toLowerCase().includes("fine") ||
                    a.label.toLowerCase().includes("infraction") ||
                    a.label.toLowerCase().includes("disciplinary"));

                return (
                  <li
                    key={a.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 text-sm"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-ink">
                          {a.employee.firstName} {a.employee.lastName}
                        </span>
                        <Badge
                          tone={
                            isPenalty
                              ? "danger"
                              : a.kind === "EARNING"
                                ? "success"
                                : "neutral"
                          }
                        >
                          {isPenalty
                            ? "Penalty"
                            : a.kind === "EARNING"
                              ? "+ Earning"
                              : "− Deduction"}
                        </Badge>
                        <span className="font-medium text-ink">
                          · {a.label}
                        </span>
                        <span
                          className={`font-bold tabular-nums ${a.kind === "EARNING" ? "text-success" : "text-danger"}`}
                        >
                          {a.kind === "EARNING" ? "+" : "−"}
                          {formatMoney(a.amountCents)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-muted">
                        Reason: “{a.reason}”
                      </p>
                    </div>
                    <RemoveAdjustmentButton id={a.id} />
                  </li>
                );
              })}
            </ul>
          )}

          <div className="border-t border-line pt-3">
            <h3 className="mb-2 text-sm font-semibold text-ink">
              Record New Penalty or Adjustment
            </h3>
            <AdjustmentForm
              periodId={p.id}
              people={people.map((e) => ({
                id: e.id,
                label: `${e.lastName}, ${e.firstName} · ${e.employeeNo}`,
              }))}
            />
          </div>
        </Card>
      )}
    </div>
  );
}
