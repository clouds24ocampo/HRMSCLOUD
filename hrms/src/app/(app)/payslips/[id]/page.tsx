import { can } from "@/lib/permissions";
import { regularMinutesOf } from "@/lib/payroll";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { formatMoney } from "@/lib/money";
import { getOrgSettings } from "@/lib/settings";
import { teamActivity } from "@/lib/pay-breakdown";
import { formatDay, formatDuration, formatTime, keyOfDbDate, dayKey } from "@/lib/time";
import type { Attendance } from "@/lib/payroll";
import { Badge, Card } from "@/components/ui";
import { PrintButton } from "./PrintButton";
import { AnswerPayoutForm, RecordPayoutForm } from "./PayoutForms";
import { StampIcon } from "@/components/Icon";
import { mapUrl } from "@/lib/locale";

type Inputs = {
  payType: string;
  rateCents: number;
  attendance: Attendance;
  warnings?: string[];
  ph?: unknown;
  factors?: { payByLoggedHours?: boolean; daysPerYear?: number; workDaysPerMonth?: number; hoursPerDay?: number };
  statutoryDeducted?: boolean;
  govNotDeducted?: { label: string; cents: number }[];
};

type Ded = { id: string; code: string; label: string; detail: string | null; amountCents: number };
type Group = "Government" | "Cash advance" | "Attendance" | "Penalties" | "Other";
const groupOf = (l: { code: string; label: string }): Group =>
  l.code === "CONTRIBUTION" || l.code === "TAX" || l.code === "TAX_ADJUSTMENT"
    ? "Government"
    : l.label.toLowerCase().includes("cash advance")
    ? "Cash advance"
    : l.label.toLowerCase().includes("penalty") ||
      l.label.toLowerCase().includes("fine") ||
      l.label.toLowerCase().includes("infraction") ||
      l.label.toLowerCase().includes("disciplinary")
    ? "Penalties"
    : ["LATE", "UNDERTIME", "ABSENCE", "UNPAID_LEAVE"].includes(l.code)
    ? "Attendance"
    : "Other";
const GROUP_TITLE: Record<Group, string> = {
  Government: "Government Mandated Contributions & Tax",
  "Cash advance": "Cash Advance Repayments",
  Attendance: "Attendance Deductions (Tardiness, Undertime, Absences)",
  Penalties: "Recorded Penalties & Infractions (No Time In, No Log Out, etc.)",
  Other: "Other Deductions",
};

function DeductionSummary({
  lines,
  notDeducted,
  statutoryDeducted,
  a,
  byHours,
  total,
  net,
}: {
  lines: Ded[];
  notDeducted: { label: string; cents: number }[];
  statutoryDeducted: boolean | undefined;
  a: Attendance;
  byHours: boolean;
  total: number;
  net: number;
}) {
  const lostTime = a.lateMinutes + a.undertimeMinutes;
  return (
    <div className="space-y-4">
      <h3 className="font-semibold">Deductions</h3>
      {(["Government", "Cash advance", "Attendance", "Penalties", "Other"] as const).map((g) => {
        const rows = lines.filter((l) => groupOf(l) === g);
        const extra = g === "Government" && rows.length === 0 ? notDeducted.filter((n) => n.cents > 0) : [];
        const info = g === "Attendance" && byHours && lostTime > 0 && rows.length === 0;
        if (!rows.length && !extra.length && !info && g !== "Government") return null;
        return (
          <div key={g}>
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">{GROUP_TITLE[g]}</p>
            <ul className="divide-y divide-line rounded-xl border border-line text-sm">
              {rows.map((l) => {
                const isPenaltyGroup = g === "Penalties";
                return (
                  <li key={l.id} className="flex items-start justify-between gap-4 px-3 py-2">
                    <span className="min-w-0">
                      <span className="font-medium">{l.label}</span>{" "}
                      <Badge tone={isPenaltyGroup ? "danger" : "danger"}>
                        {isPenaltyGroup ? "Penalty Deducted" : "Deducted"}
                      </Badge>
                      {l.detail && <span className="block text-xs text-muted">{l.detail}</span>}
                    </span>
                    <span className="shrink-0 font-medium tabular-nums text-danger">−{formatMoney(l.amountCents)}</span>
                  </li>
                );
              })}
              {extra.map((n) => (
                <li key={n.label} className="flex items-start justify-between gap-4 px-3 py-2 text-muted">
                  <span>
                    <span className="font-medium">{n.label}</span> <Badge>Not deducted</Badge>
                    <span className="block text-xs">
                      Government contributions are optional for now (company setting). Shown for information only.
                    </span>
                  </span>
                  <span className="shrink-0 tabular-nums line-through">{formatMoney(n.cents)}</span>
                </li>
              ))}
              {g === "Government" && rows.length === 0 && extra.length === 0 && (
                <li className="px-3 py-2 text-muted">
                  {statutoryDeducted === false
                    ? "Not deducted: government contributions are optional for now."
                    : "None in this period."}
                </li>
              )}
              {info && (
                <li className="px-3 py-2 text-muted">
                  <span className="font-medium">
                    Late {formatDuration(a.lateMinutes) || "0m"} · undertime {formatDuration(a.undertimeMinutes) || "0m"}
                  </span>{" "}
                  <Badge>Not deducted</Badge>
                  <span className="block text-xs">
                    Pay counts only the hours logged, so this time was simply not paid. Nothing more is taken.
                  </span>
                </li>
              )}
            </ul>
          </div>
        );
      })}
      <div className="rounded-xl border-2 border-line">
        <div className="flex justify-between px-3 py-2 text-sm">
          <span className="font-semibold">Total deductions</span>
          <span className="font-bold tabular-nums">−{formatMoney(total)}</span>
        </div>
        <div className="flex justify-between border-t border-line px-3 py-2">
          <span className="font-semibold">Net pay to receive</span>
          <span className="text-lg font-bold tabular-nums text-success">{formatMoney(net)}</span>
        </div>
      </div>
    </div>
  );
}

const PAY_TYPE = { MONTHLY: "per month", DAILY: "per day", HOURLY: "per hour" } as const;

function LineTable({
  title,
  rows,
}: {
  title: string;
  rows: { id: string; label: string; detail: string | null; amountCents: number }[];
}) {
  return (
    <div>
      <h3 className="mb-2 font-semibold">{title}</h3>
      {rows.length === 0 ? (
        <p className="text-sm text-muted">None.</p>
      ) : (
        <ul className="divide-y divide-line rounded-xl border border-line">
          {rows.map((l) => (
            <li key={l.id} className="flex items-start justify-between gap-4 px-3 py-2.5">
              <div className="min-w-0">
                <p className="font-medium">{l.label}</p>
                {l.detail && <p className="text-xs text-muted">{l.detail}</p>}
              </div>
              <p className="shrink-0 font-medium tabular-nums">{formatMoney(l.amountCents)}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const VERB = { IN: "in", OUT: "out", PAUSE_START: "start", PAUSE_END: "end" } as const;

export default async function PayslipPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireUser("/payslips");
  const settings = await getOrgSettings(me.organizationId);

  const s = await prisma.payslip.findFirst({
    where: { id, organizationId: me.organizationId },
    include: { lines: { orderBy: { sortOrder: "asc" } }, period: true, employee: { select: { userId: true } } },
  });
  if (!s) notFound();

  const hr = can(me, "payslips.view_all");
  const own = s.employee.userId === me.id;
  // HR sees any payslip, even a draft. An employee sees only their own, and only once payroll is final.
  if (!hr && !(own && s.period.status === "FINALIZED")) notFound();

  const [emp, payouts, activityMap] = await Promise.all([
    prisma.employee.findUnique({
      where: { id: s.employeeId },
      select: {
        user: { select: { role: { select: { key: true, name: true } } } },
        contracts: { select: { templateKey: true, title: true }, take: 1, orderBy: { createdAt: "desc" } },
      },
    }),
    prisma.payout.findMany({ where: { payslipId: s.id, organizationId: me.organizationId }, orderBy: { createdAt: "desc" } }),
    teamActivity(
      me.organizationId,
      [s.employeeId],
      keyOfDbDate(s.period.startDate),
      keyOfDbDate(s.period.endDate),
      dayKey(new Date(), settings.timezone),
      {
        timezone: settings.timezone,
        graceMinutes: settings.graceMinutes,
        daysPerYear: settings.daysPerYear,
        hoursPerDay: settings.hoursPerDay,
        otMultiplierBp: settings.otMultiplierBp,
      }
    ),
  ]);

  const isSubcontractor =
    emp?.user?.role?.key === "SUBCONTRACTOR" ||
    ["PROJECT_BASED", "CONSULTANT"].includes(emp?.contracts[0]?.templateKey ?? "");
  const engagementLabel = isSubcontractor ? "Subcontractor" : "Employee";
  const days = activityMap.get(s.employeeId) ?? [];

  const inputs = s.inputs as unknown as Inputs;
  const a = inputs.attendance;
  const earnings = s.lines.filter((l) => l.kind === "EARNING");
  const deductions = s.lines.filter((l) => l.kind === "DEDUCTION");
  const employer = s.lines.filter((l) => l.kind === "EMPLOYER");
  const fmt = (d: Date) => formatDay(keyOfDbDate(d), { month: "short", day: "numeric", year: "numeric" });
  const latest = payouts[0];

  // Daily rate computation
  const payType = inputs?.payType ?? "MONTHLY";
  const rateCents = inputs?.rateCents ?? 0;
  const f = inputs?.factors ?? { workDaysPerMonth: 22, hoursPerDay: 8, daysPerYear: 313 };
  const dpy = f.daysPerYear ?? (f.workDaysPerMonth ? f.workDaysPerMonth * 12 : 313);
  let dailyRateCents = 0;
  if (payType === "DAILY") dailyRateCents = rateCents;
  else if (payType === "HOURLY") dailyRateCents = rateCents * (f.hoursPerDay || 8);
  else dailyRateCents = dpy ? Math.round((rateCents * 12) / dpy) : Math.round(rateCents / (f.workDaysPerMonth || 22));

  const isDeducted = inputs.statutoryDeducted ?? false;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between print:hidden">
        <Link href={hr ? `/payroll/${s.periodId}` : "/payslips"} className="text-sm font-medium text-muted hover:text-ink">
          ← Back
        </Link>
        <PrintButton />
      </div>

      {s.period.status !== "FINALIZED" && (
        <div role="status" className="rounded-2xl border border-warning/40 bg-warning/10 p-3 text-sm font-medium text-warning print:hidden">
          Draft: payroll for this period is not final yet, so these numbers can still change.
        </div>
      )}

      <Card className="space-y-6">
        {/* Voucher Header with Employee / Subcontractor Badge */}
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">Official Payslip Voucher · {s.period.name}</p>
            <div className="flex items-center gap-2 mt-1">
              <h1 className="text-2xl font-bold tracking-tight text-ink">{s.employeeName}</h1>
              <Badge tone={isSubcontractor ? "brand" : "neutral"}>{engagementLabel}</Badge>
            </div>
            <p className="text-xs text-muted font-mono mt-0.5">
              ID: {s.employeeNo} · Period: {fmt(s.period.startDate)} – {fmt(s.period.endDate)} · Pay day: {fmt(s.period.payDate)}
            </p>
          </div>
          <Badge tone={s.period.status === "FINALIZED" ? "success" : "warning"}>
            {s.period.status === "FINALIZED" ? "Final / Released" : "Draft Preview"}
          </Badge>
        </div>

        {/* 4 Key Figures: How Much Per Day, Per Cut-off Gross, Deductions, Expecting to Receive */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 bg-bg/60 p-3.5 rounded-2xl border border-line">
          <div>
            <p className="text-xs text-muted">How Much Per Day</p>
            <p className="text-lg font-bold tabular-nums text-ink">{formatMoney(dailyRateCents)}</p>
            <span className="text-[11px] text-muted">Rate / day</span>
          </div>
          <div>
            <p className="text-xs text-muted">Per Cut-Off (Gross)</p>
            <p className="text-lg font-bold tabular-nums text-ink">{formatMoney(s.grossCents)}</p>
            <span className="text-[11px] text-muted">Total earnings</span>
          </div>
          <div>
            <p className="text-xs text-muted">Total Deductions</p>
            <p className="text-lg font-bold tabular-nums text-muted">{s.deductionsCents > 0 ? `−${formatMoney(s.deductionsCents)}` : "₱0.00"}</p>
            <span className="text-[11px] text-muted">Taxes & advances</span>
          </div>
          <div className="rounded-xl bg-success/10 p-2 text-right">
            <p className="text-xs font-medium text-success">Expecting to Receive</p>
            <p className="text-2xl font-black tabular-nums text-success">{formatMoney(s.netCents)}</p>
            <span className="text-[11px] font-semibold text-success">Net Take-Home Pay</span>
          </div>
        </div>

        {/* Mandated Statutory Benefits Status Box */}
        <div className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3 ${isDeducted ? "border-success/30 bg-success/5" : "border-line bg-bg/40"}`}>
          <div className="flex items-center gap-3">
            <span className="text-xl" aria-hidden>🇵🇭</span>
            <div>
              <p className="text-xs font-bold text-ink">Mandated Statutory Benefits (SSS, PhilHealth, Pag-IBIG, BIR Tax)</p>
              <p className="text-[11px] text-muted">
                {isDeducted
                  ? "Mandated contributions and withholding taxes are deducted from net pay."
                  : "Mandated contributions and taxes are computed for compliance/audit, but net pay is not reduced."}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-xs">🛡️ SSS</span>
            <span className="text-xs">🏥 PhilHealth</span>
            <span className="text-xs">🏠 Pag-IBIG</span>
            <span className="text-xs">⚖️ BIR</span>
            <Badge tone={isDeducted ? "success" : "warning"}>
              {isDeducted ? "Deducted" : "Show Only"}
            </Badge>
          </div>
        </div>

        {/* Itemized Earnings and Deductions */}
        <div className="grid gap-6 md:grid-cols-2">
          <LineTable title="Earnings" rows={earnings} />
          <DeductionSummary
            lines={deductions}
            notDeducted={inputs.govNotDeducted ?? []}
            statutoryDeducted={inputs.statutoryDeducted}
            a={a}
            byHours={!!inputs.factors?.payByLoggedHours && inputs.payType === "MONTHLY"}
            total={s.deductionsCents}
            net={s.netCents}
          />
        </div>

        {hr && employer.length > 0 && <LineTable title="Employer cost (not deducted from pay)" rows={employer} />}

        {/* DETAILED TIME STAMP & ATTENDANCE VOUCHER LOG TABLE */}
        <div className="space-y-3 pt-3 border-t border-line">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-ink flex items-center gap-1.5">
              <span>⏱️</span>
              <span>Detailed Time Stamp & Attendance Voucher Log ({engagementLabel})</span>
            </h3>
            <span className="text-xs text-muted">
              {a.presentDays} days worked · {formatDuration(regularMinutesOf(a)) || "0m"} regular time
            </span>
          </div>

          {days.length === 0 ? (
            <p className="text-xs text-muted italic">No daily time-stamp events recorded for this pay period.</p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-line bg-surface">
              <table className="w-full min-w-[46rem] text-xs">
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
                    <th className="px-3 py-2 text-right font-semibold">Day Pay</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {days.map((day) => {
                    const inStamp = day.stamps.find((st) => st.type === "IN");
                    const outStamp = day.stamps.filter((st) => st.type === "OUT").pop();
                    const isPaid = day.dayCents > 0;

                    return (
                      <tr key={day.day} className="hover:bg-bg/30">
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
                            formatTime(inStamp.at, settings.timezone)
                          ) : day.status === "ABSENT" ? (
                            <span className="text-danger font-medium">No Time In</span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="px-3 py-2 font-mono tabular-nums">
                          {outStamp ? (
                            formatTime(outStamp.at, settings.timezone)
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
                              {day.lateMinutes > 0 && `+${day.lateMinutes}m `}
                              {day.undertimeMinutes > 0 && `-${day.undertimeMinutes}m`}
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
          )}

          {/* Individual Punches with Source/Device (collapsible) */}
          {days.flatMap((d) => d.stamps).length > 0 && (
            <details className="text-xs text-muted print:hidden">
              <summary className="cursor-pointer font-semibold text-brand hover:underline">
                View punch events & GPS audit trace ({days.flatMap((d) => d.stamps).length} records)
              </summary>
              <div className="mt-2 max-h-48 overflow-y-auto rounded-lg border border-line bg-surface p-2.5 space-y-1">
                {days.flatMap((d) => d.stamps).map((st) => (
                  <div key={st.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-line/30 py-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-ink">{formatTime(st.at, settings.timezone)}</span>
                      <span>
                        <StampIcon value={st.icon} className="h-3.5 w-3.5 inline align-text-bottom" /> {st.name} ({VERB[st.type] ?? st.type})
                      </span>
                      {st.issue && <span className="text-danger font-semibold">(issue)</span>}
                      {st.source && <span className="rounded bg-line/60 px-1 py-0.2 text-[10px] text-muted">{st.source}</span>}
                    </div>
                    {st.lat != null && st.lng != null ? (
                      <a href={mapUrl(st.lat, st.lng)} target="_blank" rel="noopener noreferrer" className="text-brand hover:underline">
                        GPS: {st.lat.toFixed(4)}, {st.lng.toFixed(4)} {st.device ? `(${st.device})` : ""}
                      </a>
                    ) : (
                      <span className="text-muted">No GPS coordinates</span>
                    )}
                  </div>
                ))}
              </div>
            </details>
          )}
        </div>

        {/* Calculation Details */}
        <div className="border-t border-line pt-4">
          <h3 className="mb-2 font-semibold">How this was worked out</h3>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-3">
            {[
              ["Pay rate", `${formatMoney(inputs.rateCents)} ${PAY_TYPE[inputs.payType as keyof typeof PAY_TYPE] ?? ""}`],
              ["Rate per day", `${formatMoney(dailyRateCents)} a day`],
              ["Scheduled days", a.scheduledDays],
              ["Days worked", a.presentDays],
              ["Absent days", a.absentDays],
              ["Paid leave days", a.paidLeaveDays],
              ["Unpaid leave days", a.unpaidLeaveDays],
              ["Late", formatDuration(a.lateMinutes)],
              ["Undertime", formatDuration(a.undertimeMinutes)],
              ["Approved overtime", formatDuration(a.approvedOvertimeMinutes)],
              ["Hours logged (paid)", formatDuration(regularMinutesOf(a)) || "0m"],
            ].map(([k, v]) => (
              <div key={String(k)} className="flex justify-between gap-2 border-b border-line py-1">
                <dt className="text-muted">{k}</dt>
                <dd className="font-medium">{v}</dd>
              </div>
            ))}
          </dl>
          {hr && inputs.ph !== undefined && (
            <>
              <h3 className="mb-2 mt-4 font-semibold">Tax summary</h3>
              <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-3">
                {[
                  ["Taxable pay", formatMoney(s.taxableCents)],
                  ["Non-taxable pay", formatMoney(s.nonTaxableCents)],
                  ["Minimum wage exempt", formatMoney(s.mweExemptCents)],
                  ["Contributions and pre-tax", formatMoney(s.mandatoryEeCents)],
                  ["13th month and benefits exempt", formatMoney(s.benefitsExemptCents)],
                  ["Taxable benefits", formatMoney(s.benefitsTaxableCents)],
                  ["Tax withheld", formatMoney(s.taxWithheldCents)],
                ].map(([k, v]) => (
                  <div key={String(k)} className="flex justify-between gap-2 border-b border-line py-1">
                    <dt className="text-muted">{k}</dt>
                    <dd className="font-medium">{v}</dd>
                  </div>
                ))}
              </dl>
            </>
          )}
          {hr && (inputs.warnings ?? []).map((w) => <p key={w} className="mt-2 text-sm text-warning">{w}</p>)}
          <p className="mt-3 text-xs text-muted">
            Every line above shows its calculation. The inputs are saved with the payslip, so it can always be explained, even if records change later.
          </p>
        </div>
      </Card>

      {/* Payout Tracking */}
      {s.period.status === "FINALIZED" && (hr || own) && (
        <Card className="space-y-4 print:hidden">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">Payment received</h2>
            {latest ? (
              <Badge tone={latest.status === "CONFIRMED" ? "success" : latest.status === "DISPUTED" ? "danger" : "warning"}>
                {latest.status === "CONFIRMED" ? "Confirmed by employee" : latest.status === "DISPUTED" ? "Problem reported" : "Waiting for employee"}
              </Badge>
            ) : (
              <Badge>Not recorded yet</Badge>
            )}
          </div>
          {latest ? (
            <div className="space-y-2 text-sm">
              <p>
                <span className="text-2xl font-bold tabular-nums">{formatMoney(latest.amountCents)}</span> {latest.method}
                {latest.reference ? ` · ref ${latest.reference}` : ""} · paid {fmt(latest.paidOn)}
              </p>
              {latest.amountCents !== s.netCents && (
                <p className="font-semibold text-warning">
                  Differs from the net pay ({formatMoney(s.netCents)}) by {formatMoney(Math.abs(s.netCents - latest.amountCents))}.
                </p>
              )}
              {latest.proofKey ? (
                <a
                  href={`/payslips/${s.id}/proof/${latest.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-brand hover:underline"
                >
                  Open proof of payment ({latest.proofName})
                </a>
              ) : (
                <p className="text-muted">No proof uploaded.</p>
              )}
              {latest.status !== "WAITING" && (
                <p className="text-muted">
                  {latest.status === "CONFIRMED" ? "Employee confirmed" : "Employee reported a problem"} on{" "}
                  {latest.answeredAt?.toISOString().slice(0, 10)}
                  {latest.employeeNote ? `: “${latest.employeeNote}”` : "."}
                </p>
              )}
              {own && latest.status === "WAITING" && <AnswerPayoutForm payoutId={latest.id} amount={formatMoney(latest.amountCents)} />}
            </div>
          ) : (
            <p className="text-sm text-muted">
              {hr ? "Record what was actually paid, with proof. The employee is then asked to confirm." : "HR has not recorded the payment yet."}
            </p>
          )}
          {hr && (
            <details open={!latest || latest.status === "DISPUTED"}>
              <summary className="cursor-pointer text-sm font-semibold text-brand">
                {latest ? "Record a new payment (the earlier record is kept)" : "Record payment"}
              </summary>
              <div className="mt-3">
                <RecordPayoutForm payslipId={s.id} net={(s.netCents / 100).toFixed(2)} today={new Date().toISOString().slice(0, 10)} />
              </div>
            </details>
          )}
          {payouts.length > 1 && (
            <details>
              <summary className="cursor-pointer text-sm font-medium text-muted">Earlier records ({payouts.length - 1})</summary>
              <ul className="mt-2 space-y-1 text-sm text-muted">
                {payouts.slice(1).map((p) => (
                  <li key={p.id}>
                    {p.createdAt.toISOString().slice(0, 10)}: {formatMoney(p.amountCents)} · {p.method} · {p.status.toLowerCase()}
                    {p.employeeNote ? ` — “${p.employeeNote}”` : ""}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </Card>
      )}
    </div>
  );
}
