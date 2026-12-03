import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { addDays, dayKey, keyOfDbDate } from "@/lib/time";
import { getOrgSettings } from "@/lib/settings";
import { Card, EmptyState, PageHeader, buttonClass } from "@/components/ui";
import { CreatePeriodForm } from "./PayrollForms";
import { MandatedBenefitsBar } from "./MandatedBenefitsBar";
import { StandingPay } from "./StandingPay";
import { PayrollSummaryViews } from "./PayrollSummaryViews";
import { autoPayroll } from "@/lib/payroll-auto";
import { cutoffFor } from "@/lib/cutoffs";

export default async function PayrollPage({ searchParams }: { searchParams: Promise<{ standing?: string }> }) {
  const me = await requireUser("/payroll");
  const { standing } = await searchParams;
  const settings = await getOrgSettings(me.organizationId);
  const today = dayKey(new Date(), settings.timezone);

  // The 1–15 and 16–end cut-offs exist on their own, and their numbers follow the DTR (refreshed at most hourly).
  let autoError = false;
  try {
    await autoPayroll(me, today);
  } catch (e) {
    console.error("[payroll] automatic cut-offs failed", e);
    autoError = true;
  }

  const [periods, totals, withoutPay, incentives] = await Promise.all([
    prisma.payrollPeriod.findMany({
      where: { organizationId: me.organizationId },
      orderBy: { startDate: "desc" },
      take: 36,
      include: { _count: { select: { payslips: true } } },
    }),
    prisma.payslip.groupBy({
      by: ["periodId"],
      where: { organizationId: me.organizationId },
      _sum: { netCents: true, grossCents: true, deductionsCents: true },
    }),
    prisma.employee.count({
      where: { organizationId: me.organizationId, status: { not: "SEPARATED" }, compensations: { none: {} } },
    }),
    prisma.statutoryRule.findMany({
      where: { organizationId: me.organizationId, kind: "INCENTIVE" },
      select: { code: true, name: true },
      distinct: ["code"],
      orderBy: { code: "asc" },
    }),
  ]);

  const isPh = settings.statutoryProfile === "PHILIPPINES";
  const sum = new Map(totals.map((t) => [t.periodId, t._sum]));
  const last = periods.find((p) => p.kind === "REGULAR");
  const next = cutoffFor(last ? addDays(keyOfDbDate(last.endDate), 1) : today);

  const periodItems = periods.map((p) => {
    const t = sum.get(p.id);
    return {
      id: p.id,
      name: p.name,
      kind: p.kind,
      status: p.status,
      startDate: keyOfDbDate(p.startDate),
      endDate: keyOfDbDate(p.endDate),
      payDate: keyOfDbDate(p.payDate),
      payslipCount: p._count.payslips,
      grossCents: t?.grossCents ?? 0,
      deductionsCents: t?.deductionsCents ?? 0,
      netCents: t?.netCents ?? 0,
    };
  });

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        title="Payroll"
        subtitle="Pay periods, from calculation to approval to a locked payslip."
        action={
          <div className="flex flex-wrap gap-2">
            <Link href="/payroll/reports" className="rounded-lg border border-line px-4 py-2.5 font-semibold transition hover:bg-bg">
              Reports
            </Link>
            <Link href="/payroll/setup" className={buttonClass}>
              Pay setup
            </Link>
          </div>
        }
      />

      {/* Standing Pay Breakdown for Live / Current Cutoff */}
      <StandingPay
        organizationId={me.organizationId}
        today={today}
        pick={standing}
        settings={settings}
        canRecordPayment={can(me, "payslips.record_payment") || can(me, "payroll.manage")}
      />

      {/* Mandated Benefits Deduction Status & One-Click Control Bar */}
      <MandatedBenefitsBar deductStatutory={settings.deductStatutory} />

      {autoError && (
        <p role="alert" className="text-sm text-danger">
          The automatic cut-offs could not be updated just now. The list below may be out of date; reload to try again.
        </p>
      )}

      {withoutPay > 0 && (
        <div role="status" className="rounded-2xl border border-warning/40 bg-warning/10 p-4 text-sm">
          <p className="font-semibold text-warning">
            {withoutPay} employee{withoutPay === 1 ? " has" : "s have"} no pay rate
          </p>
          <p className="mt-1 text-muted">They are skipped when payroll is calculated. Set a pay rate on each employee&apos;s profile.</p>
        </div>
      )}

      {/* Summary Per Pay Cut-off, Per Pay Day, Per Week Views & Period Creator */}
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="min-w-0">
          {periods.length === 0 ? (
            <EmptyState title="No pay periods yet" hint="Create the first one. Set up pay rates and contributions first if you have not." />
          ) : (
            <PayrollSummaryViews periods={periodItems} />
          )}
        </div>

        <Card className="h-fit">
          <h2 className="mb-3 text-lg font-semibold">New pay period</h2>
          <CreatePeriodForm
            defaults={{ name: next.name, start: next.start, end: next.end, pay: next.payDate }}
            ph={isPh}
            incentives={incentives}
          />
        </Card>
      </div>
    </div>
  );
}
