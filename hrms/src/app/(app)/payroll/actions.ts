"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { requirePerm, requireUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { MAX_BYTES, safeName, saveFile, sniffType } from "@/lib/documents";
import { notify } from "@/lib/notify";
import { formatMoney, parsePesos } from "@/lib/money";
import { PAYOUT_METHODS } from "@/lib/payout";
import { calculatePeriod } from "@/lib/payroll-data";
import { getOrgSettings } from "@/lib/settings";
import { ROLES } from "@/lib/roles";
import { daysBetween, dbDate, keyOfDbDate, dayKey } from "@/lib/time";
import { teamActivity, type ActivityDay } from "@/lib/pay-breakdown";
import { toDayItems } from "@/lib/payroll-days";
import type { ActivityDayItem } from "./[id]/PeriodPeopleTable";
import { newPenaltyRows } from "@/lib/attendance-penalties";
import type { FormState } from "@/app/login/actions";

const key = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose all three dates.");
const done = (id?: string) => {
  revalidatePath("/payroll");
  if (id) revalidatePath(`/payroll/${id}`);
};

export async function createPeriod(_: FormState, form: FormData): Promise<FormState> {
  const me = await requirePerm("/payroll", "payroll.manage");
  const parsed = z
    .object({
      name: z.string().trim().min(2, "Give the period a name.").max(60),
      startDate: key, endDate: key, payDate: key,
      periodsPerMonth: z.coerce.number().int().refine((n) => [1, 2, 4].includes(n), "Choose how often you pay."),
      kind: z.enum(["REGULAR", "THIRTEENTH_MONTH", "GOV_INCENTIVE"]).default("REGULAR"),
      incentiveCode: z.string().trim().optional(),
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  if (d.startDate > d.endDate) return { error: "The period ends before it starts." };
  if (daysBetween(d.startDate, d.endDate).length > 62) return { error: "A pay period is at most 62 days." };
  if (d.payDate < d.endDate) return { error: "Pay day cannot be before the period ends." };
  const settings = await getOrgSettings(me.organizationId);
  if (d.kind !== "REGULAR" && settings.statutoryProfile !== "PHILIPPINES") return { error: "13th month and government bonus payrolls need the Philippine rules switched on in Pay setup." };
  if (d.kind === "GOV_INCENTIVE" && !d.incentiveCode) return { error: "Choose which government bonus or incentive this pays. Add its rule first if it is not listed." };
  // Regular payrolls must not overlap, or the same days would be paid twice. A 13th month or bonus run pays no days, so it may share dates.
  if (d.kind === "REGULAR") {
    const overlap = await prisma.payrollPeriod.findFirst({ where: { organizationId: me.organizationId, kind: "REGULAR", startDate: { lte: dbDate(d.endDate) }, endDate: { gte: dbDate(d.startDate) } } });
    if (overlap) return { error: `These dates overlap “${overlap.name}”. Overlapping periods would pay the same days twice.` };
  } else {
    const dup = await prisma.payrollPeriod.findFirst({ where: { organizationId: me.organizationId, kind: d.kind, incentiveCode: d.kind === "GOV_INCENTIVE" ? d.incentiveCode : null, payDate: { gte: dbDate(`${d.payDate.slice(0, 4)}-01-01`), lte: dbDate(`${d.payDate.slice(0, 4)}-12-31`) } } });
    if (dup) return { error: `“${dup.name}” already pays this in ${d.payDate.slice(0, 4)}. Paying it twice would double it.` };
  }

  const p = await prisma.payrollPeriod.create({
    data: { organizationId: me.organizationId, name: d.name, startDate: dbDate(d.startDate), endDate: dbDate(d.endDate), payDate: dbDate(d.payDate), periodsPerMonth: d.periodsPerMonth, kind: d.kind, incentiveCode: d.kind === "GOV_INCENTIVE" ? d.incentiveCode : null, yearEnd: form.get("yearEnd") === "on", createdById: me.id },
  });
  await audit(me.id, "payroll.period_created", "PayrollPeriod", p.id, { name: p.name }, me.organizationId);
  done();
  redirect(`/payroll/${p.id}`);
}

export async function calculate(periodId: string): Promise<FormState> {
  const me = await requirePerm("/payroll", "payroll.manage");
  const r = await calculatePeriod(me, periodId);
  if ("error" in r) return { error: r.error };
  await audit(me.id, "payroll.calculated", "PayrollPeriod", periodId, { payslips: r.count, skipped: r.skipped.length }, me.organizationId);
  done(periodId);
  const skip = r.skipped.length ? ` Skipped ${r.skipped.length}: ${r.skipped.slice(0, 5).map((s) => `${s.name} (${s.reason})`).join(", ")}${r.skipped.length > 5 ? "…" : ""}.` : "";
  return { ok: `Calculated ${r.count} payslip${r.count === 1 ? "" : "s"}.${skip}` };
}

// Maker-checker: the person who calculated should not also approve. A Super Admin may, and it is recorded.
export async function approve(periodId: string): Promise<FormState> {
  const me = await requirePerm("/payroll", "payroll.manage");
  const p = await prisma.payrollPeriod.findFirst({ where: { id: periodId, organizationId: me.organizationId } });
  if (!p) return { error: "Pay period not found." };
  if (p.status !== "CALCULATED") return { error: "Only a calculated payroll can be approved." };
  if (!p.calculatedById) return { error: "These are the live, automatic numbers. Press Calculate to confirm the final numbers, then a second person approves." };
  if (p.calculatedById === me.id && me.role.key !== ROLES.SUPER_ADMIN) return { error: "A second person must approve. You calculated this payroll." };
  await prisma.payrollPeriod.update({ where: { id: p.id }, data: { status: "APPROVED", approvedAt: new Date(), approvedById: me.id } });
  await audit(me.id, "payroll.approved", "PayrollPeriod", p.id, { self: p.calculatedById === me.id }, me.organizationId);
  done(p.id);
  return { ok: "Approved. Finalize it to lock the numbers and release payslips." };
}

export async function finalize(periodId: string): Promise<FormState> {
  const me = await requirePerm("/payroll", "payroll.manage");
  const p = await prisma.payrollPeriod.findFirst({ where: { id: periodId, organizationId: me.organizationId } });
  if (!p) return { error: "Pay period not found." };
  if (p.status !== "APPROVED") return { error: "Approve the payroll before finalizing it." };
  await prisma.payrollPeriod.update({ where: { id: p.id }, data: { status: "FINALIZED", finalizedAt: new Date(), finalizedById: me.id } });
  await audit(me.id, "payroll.finalized", "PayrollPeriod", p.id, undefined, me.organizationId);
  const slips = await prisma.payslip.findMany({ where: { periodId: p.id, organizationId: me.organizationId }, select: { id: true, inputs: true, employee: { select: { userId: true } } } });
  // Cash advance installments taken by this payroll become repayment records. Once only, even if finalize runs twice.
  const payments = slips.flatMap((s) => ((s.inputs as { cashAdvances?: { id: string; cents: number }[] } | null)?.cashAdvances ?? []).map((c) => ({ advanceId: c.id, payslipId: s.id, amountCents: c.cents, paidOn: p.payDate })));
  if (payments.length) await prisma.cashAdvancePayment.createMany({ data: payments, skipDuplicates: true });

  // Mark all included accepted incentives as PAID and link to their payslip
  for (const s of slips) {
    const incIds = (s.inputs as { incentiveIds?: string[] } | null)?.incentiveIds ?? [];
    if (incIds.length > 0) {
      await prisma.incentive.updateMany({
        where: { id: { in: incIds }, organizationId: me.organizationId, status: "ACCEPTED" },
        data: { status: "PAID", payslipId: s.id },
      });
    }
  }

  for (const s of slips) if (s.employee.userId) await notify(me.organizationId, [s.employee.userId], { title: `Your payslip for ${p.name} is ready`, href: `/payslips/${s.id}` }, me.id);
  done(p.id);
  return { ok: "Finalized. The numbers are locked and employees can see their payslips." };
}

export async function deletePeriod(periodId: string) {
  const me = await requirePerm("/payroll", "payroll.manage");
  const p = await prisma.payrollPeriod.findFirst({ where: { id: periodId, organizationId: me.organizationId } });
  if (!p || p.status === "FINALIZED") return;
  await prisma.$transaction([
    prisma.payslip.deleteMany({ where: { periodId } }),
    prisma.payrollAdjustment.deleteMany({ where: { periodId } }),
    prisma.payrollPeriod.delete({ where: { id: periodId } }),
  ]);
  await audit(me.id, "payroll.period_deleted", "PayrollPeriod", periodId, { name: p.name }, me.organizationId);
  done();
  redirect("/payroll");
}

// One-off correction or penalty. Fixes to a finalized payroll go into the next period, never into the locked one.
export async function addAdjustment(periodId: string, _: FormState, form: FormData): Promise<FormState> {
  const me = await requirePerm("/payroll", "payroll.manage");
  const parsed = z
    .object({
      employeeId: z.string().min(1, "Choose an employee."),
      kind: z.enum(["EARNING", "DEDUCTION"]),
      label: z.string().trim().min(2, "Name the adjustment or penalty.").max(80),
      calcType: z.enum(["FIXED", "PERCENT_DAILY", "PERCENT_BASIC"]).default("FIXED"),
      reason: z.string().trim().min(5, "Give a reason (at least 5 characters).").max(300),
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const [period, emp] = await Promise.all([
    prisma.payrollPeriod.findFirst({ where: { id: periodId, organizationId: me.organizationId } }),
    prisma.employee.findFirst({ where: { id: parsed.data.employeeId, organizationId: me.organizationId } }),
  ]);
  if (!period || !emp) return { error: "Pay period or employee not found." };
  if (period.status === "FINALIZED") return { error: "This payroll is finalized. Add the adjustment to the next period instead." };

  let cents = 0;
  const rawAmount = String(form.get("amount") ?? "").trim();
  const rawPercent = String(form.get("percent") ?? "").trim();

  if (parsed.data.calcType === "PERCENT_DAILY" || parsed.data.calcType === "PERCENT_BASIC") {
    const pctVal = parseFloat(rawPercent || rawAmount);
    if (isNaN(pctVal) || pctVal <= 0) return { error: "Enter a percentage greater than 0, for example 25 or 50%." };

    const settings = await getOrgSettings(me.organizationId);
    const comp = await prisma.compensation.findFirst({
      where: { employeeId: emp.id, organizationId: me.organizationId, effectiveFrom: { lte: period.endDate } },
      orderBy: [{ effectiveFrom: "desc" }, { createdAt: "desc" }],
    });
    if (!comp) return { error: "Cannot calculate percentage: no compensation rate found on file for this employee." };

    const dpy = settings.daysPerYear ?? (settings.workDaysPerMonth * 12);
    const dailyRate =
      comp.payType === "DAILY"
        ? comp.rateCents
        : comp.payType === "HOURLY"
        ? comp.rateCents * (settings.hoursPerDay || 8)
        : Math.round((comp.rateCents * 12) / dpy);

    const baseAmount =
      parsed.data.calcType === "PERCENT_DAILY"
        ? dailyRate
        : Math.round(comp.rateCents / (period.periodsPerMonth || 2));

    cents = Math.round((baseAmount * pctVal) / 100);
  } else {
    const parsedAmount = parsePesos(rawAmount);
    if (!parsedAmount || parsedAmount <= 0) return { error: "Enter an amount in pesos, for example 250.00." };
    cents = parsedAmount;
  }

  const a = await prisma.payrollAdjustment.create({
    data: {
      organizationId: me.organizationId,
      periodId,
      employeeId: emp.id,
      kind: parsed.data.kind,
      label: parsed.data.label,
      amountCents: cents,
      reason: parsed.data.reason,
      createdById: me.id,
    },
  });

  // The numbers on screen no longer match, so it must be calculated again.
  if (period.status !== "DRAFT") await prisma.payrollPeriod.update({ where: { id: periodId }, data: { status: "DRAFT", approvedAt: null, approvedById: null } });
  await audit(me.id, "payroll.adjustment_added", "PayrollAdjustment", a.id, { employeeId: emp.id, kind: a.kind, cents }, me.organizationId);
  done(periodId);
  return { ok: `Adjustment / penalty added (${(cents / 100).toFixed(2)} pesos). Calculate again to include it.` };
}

export async function removeAdjustment(id: string) {
  const me = await requirePerm("/payroll", "payroll.manage");
  const a = await prisma.payrollAdjustment.findFirst({ where: { id, organizationId: me.organizationId }, include: { period: true } });
  if (!a || a.period.status === "FINALIZED") return;
  await prisma.payrollAdjustment.delete({ where: { id } });
  if (a.period.status !== "DRAFT") await prisma.payrollPeriod.update({ where: { id: a.periodId }, data: { status: "DRAFT", approvedAt: null, approvedById: null } });
  await audit(me.id, "payroll.adjustment_removed", "PayrollAdjustment", id, undefined, me.organizationId);
  done(a.periodId);
}

// People left out of one payroll (for example someone not eligible for a bonus). The payroll must be calculated again.
export async function setSkipped(periodId: string, _: FormState, form: FormData): Promise<FormState> {
  const me = await requirePerm("/payroll", "payroll.manage");
  const p = await prisma.payrollPeriod.findFirst({ where: { id: periodId, organizationId: me.organizationId } });
  if (!p) return { error: "Pay period not found." };
  if (p.status === "FINALIZED") return { error: "This payroll is finalized." };
  const ids = form.getAll("skip").map(String);
  const valid = (await prisma.employee.findMany({ where: { organizationId: me.organizationId, id: { in: ids } }, select: { id: true } })).map((e) => e.id);
  await prisma.payrollPeriod.update({ where: { id: p.id }, data: { skipEmployeeIds: valid, ...(p.status !== "DRAFT" ? { status: "DRAFT", approvedAt: null, approvedById: null } : {}) } });
  await audit(me.id, "payroll.skip_list_saved", "PayrollPeriod", p.id, { count: valid.length }, me.organizationId);
  done(p.id);
  return { ok: valid.length ? `${valid.length} left out. Calculate again.` : "Everyone is included. Calculate again." };
}

// Automatically audits this cut-off's attendance logs, generates itemized penalty adjustments
// for infractions (no time in, no log out / system time-out, undertime, lates) with full timestamp trace,
// and recalculates payroll so deductions are applied with 100% precision.
export async function autoDeductAttendancePenalties(periodId: string): Promise<FormState> {
  const me = await requirePerm("/payroll", "payroll.manage");
  const p = await prisma.payrollPeriod.findFirst({
    where: { id: periodId, organizationId: me.organizationId },
    include: {
      payslips: { select: { employeeId: true, employeeName: true, inputs: true } },
      adjustments: true,
    },
  });
  if (!p) return { error: "Pay period not found." };
  if (p.status === "FINALIZED") return { error: "This payroll is finalized. Penalties cannot be modified." };

  const settings = await getOrgSettings(me.organizationId);
  const from = keyOfDbDate(p.startDate);
  const to = keyOfDbDate(p.endDate);
  const today = dayKey(new Date(), settings.timezone);
  const empIds = p.payslips.map((s) => s.employeeId);

  const [comps, activityMap] = await Promise.all([
    prisma.compensation.findMany({
      where: { organizationId: me.organizationId, employeeId: { in: empIds }, effectiveFrom: { lte: p.endDate } },
      orderBy: [{ effectiveFrom: "asc" }, { createdAt: "asc" }],
    }),
    teamActivity(me.organizationId, empIds, from, to, today, {
      timezone: settings.timezone,
      graceMinutes: settings.graceMinutes,
      daysPerYear: settings.daysPerYear,
      hoursPerDay: settings.hoursPerDay,
      otMultiplierBp: settings.otMultiplierBp,
    }),
  ]);

  const dpy = settings.daysPerYear ?? settings.workDaysPerMonth * 12;
  const dailyRates = new Map<string, number>();
  for (const c of comps) {
    // Rows are oldest first, so the rate in force at the end of the period wins.
    dailyRates.set(c.employeeId, c.payType === "DAILY" ? c.rateCents : c.payType === "HOURLY" ? c.rateCents * (settings.hoursPerDay || 8) : Math.round((c.rateCents * 12) / dpy));
  }
  const toCreate = newPenaltyRows(empIds, dailyRates, activityMap, p.adjustments, settings.hoursPerDay).map((r) => ({
    ...r, organizationId: me.organizationId, periodId: p.id, kind: "DEDUCTION" as const, createdById: me.id,
  }));

  if (toCreate.length === 0) {
    return { ok: "No new unapplied attendance infractions found in this pay period. All penalties are up to date." };
  }

  await prisma.payrollAdjustment.createMany({ data: toCreate });
  // The numbers changed: an earlier approval no longer applies, even if the recalculation below fails.
  await prisma.payrollPeriod.update({ where: { id: periodId }, data: { status: "DRAFT", approvedAt: null, approvedById: null } });
  // Recalculate period to immediately reflect deductions
  const recalculated = await calculatePeriod(me, periodId);
  if ("error" in recalculated) {
    done(periodId);
    return { error: `The deductions were added, but the payroll could not be recalculated: ${recalculated.error} Calculate again.` };
  }
  await audit(me.id, "payroll.penalties_autodeducted", "PayrollPeriod", periodId, { count: toCreate.length }, me.organizationId);
  done(periodId);
  return { ok: `Successfully audited and deducted ${toCreate.length} attendance infraction penalties with full timestamp trace. Payroll updated!` };
}

// One person's days of a pay period (time stamps, tags, pay), for whoever may see payroll. Both screens that show them
// load them when a row is opened instead of receiving everyone's days with the page.
async function personActivity(periodId: string, employeeId: string) {
  const me = await requirePerm("/payroll", "payroll.view");
  const [period, person] = await Promise.all([
    prisma.payrollPeriod.findFirst({ where: { id: periodId, organizationId: me.organizationId }, select: { startDate: true, endDate: true } }),
    prisma.employee.findFirst({ where: { id: employeeId, organizationId: me.organizationId }, select: { id: true } }),
  ]);
  if (!period || !person) return [];
  const settings = await getOrgSettings(me.organizationId);
  const today = dayKey(new Date(), settings.timezone);
  const map = await teamActivity(me.organizationId, [employeeId], keyOfDbDate(period.startDate), keyOfDbDate(period.endDate), today, {
    timezone: settings.timezone,
    graceMinutes: settings.graceMinutes,
    daysPerYear: settings.daysPerYear,
    hoursPerDay: settings.hoursPerDay,
    otMultiplierBp: settings.otMultiplierBp,
  });
  return map.get(employeeId) ?? [];
}

export async function loadPersonDays(periodId: string, employeeId: string): Promise<ActivityDayItem[]> {
  return toDayItems(await personActivity(periodId, employeeId));
}

export async function loadStandingDays(periodId: string, employeeId: string): Promise<ActivityDay[]> {
  return personActivity(periodId, employeeId);
}

/**
 * Mark an employee or subcontractor in a payroll list as Paid with mandatory proof of payment
 * (Bank Account, Cash, or E-Wallet receipt/screenshot in PDF, PNG, or JPEG).
 * Settling immediately clears pending payout status so HR can reconcile every line in the register.
 */
export async function markPayslipPaid(payslipId: string, _: FormState, form: FormData): Promise<FormState> {
  const me = await requireUser("/payroll");
  if (!can(me, "payslips.record_payment") && !can(me, "payroll.manage")) {
    return { error: "Only authorized HR or Payroll managers can mark payroll payments as paid." };
  }

  const parsed = z
    .object({
      method: z.enum(PAYOUT_METHODS, { error: "Choose Bank Account, Cash, or E-Wallet." }),
      reference: z.string().trim().max(120).optional().transform((v) => v || null),
      paidOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose the payment date."),
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const cents = parsePesos(form.get("amount"));
  if (cents === null || cents < 0) return { error: "Enter a valid amount paid in pesos." };

  const slip = await prisma.payslip.findFirst({
    where: { id: payslipId, organizationId: me.organizationId },
    include: {
      period: { select: { id: true, name: true } },
      employee: { select: { userId: true } },
    },
  });
  if (!slip) return { error: "Payslip not found in this organization." };

  // Proof of payment is strictly required (PDF, PNG, or JPEG — magic-byte verified).
  const file = form.get("proof");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Proof of payment is required. Upload a PDF, PNG, or JPEG receipt or transfer screenshot." };
  }
  if (file.size > MAX_BYTES) {
    return { error: `The proof file is too large. The limit is ${Math.round(MAX_BYTES / 1024 / 1024)} MB.` };
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const detected = sniffType(bytes);
  if (!detected || detected.mime === "image/svg+xml") {
    return { error: "Upload proof of payment as a PDF, PNG, or JPEG file." };
  }

  const proofKey = await saveFile(me.organizationId, bytes);
  const proofName = safeName(file.name);
  const settleNow = form.get("settleImmediately") === "on";

  const payout = await prisma.payout.create({
    data: {
      organizationId: me.organizationId,
      payslipId: slip.id,
      amountCents: cents,
      method: parsed.data.method,
      reference: parsed.data.reference,
      paidOn: dbDate(parsed.data.paidOn),
      proofKey,
      proofName,
      proofMime: detected.mime,
      recordedById: me.id,
      status: settleNow ? "CONFIRMED" : "WAITING",
      answeredAt: settleNow ? new Date() : null,
      employeeNote: settleNow ? "Marked paid and settled by Payroll/HR with uploaded proof of payment." : null,
    },
  });

  await audit(
    me.id,
    "payout.marked_paid",
    "Payout",
    payout.id,
    {
      payslipId: slip.id,
      periodId: slip.period.id,
      amountCents: cents,
      netCents: slip.netCents,
      method: payout.method,
      reference: payout.reference,
      settled: settleNow,
      proof: true,
    },
    me.organizationId
  );

  if (slip.employee.userId) {
    await notify(
      me.organizationId,
      [slip.employee.userId],
      {
        title: settleNow
          ? `Salary paid for ${slip.period.name}: ${formatMoney(cents)}`
          : `Please confirm your pay for ${slip.period.name}: ${formatMoney(cents)}`,
        body: `${payout.method}${payout.reference ? ` · Ref: ${payout.reference}` : ""} · Proof of payment attached`,
        href: `/payslips/${slip.id}`,
      },
      me.id
    );
  }

  revalidatePath("/payroll");
  revalidatePath(`/payroll/${slip.period.id}`);
  revalidatePath("/payslips");
  revalidatePath(`/payslips/${slip.id}`);

  return {
    ok: settleNow
      ? `Marked Paid (${formatMoney(cents)} via ${payout.method}) with proof uploaded.`
      : `Payment recorded (${formatMoney(cents)} via ${payout.method}). Waiting for employee confirmation.`,
  };
}

/**
 * Mark everyone in a finalized payroll who is not yet Paid as Paid in one click.
 * Each person gets a settled payout for their own net pay. One shared proof (e.g. the bulk bank-transfer
 * slip) is attached; it is stored once per payout because Payout.proofKey is unique.
 */
export async function markPeriodPaid(periodId: string, _: FormState, form: FormData): Promise<FormState> {
  const me = await requireUser("/payroll");
  if (!can(me, "payslips.record_payment") && !can(me, "payroll.manage")) {
    return { error: "Only authorized HR or Payroll managers can mark payroll payments as paid." };
  }

  const parsed = z
    .object({
      method: z.enum(PAYOUT_METHODS, { error: "Choose Bank Account, Cash, or E-Wallet." }),
      reference: z.string().trim().max(120).optional().transform((v) => v || null),
      paidOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose the payment date."),
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const period = await prisma.payrollPeriod.findFirst({
    where: { id: periodId, organizationId: me.organizationId },
    select: { id: true, name: true, status: true },
  });
  if (!period) return { error: "Payroll not found in this organization." };
  if (period.status !== "FINALIZED") return { error: "Finalize the payroll before marking it paid." };

  const file = form.get("proof");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Proof of payment is required. Upload a PDF, PNG, or JPEG receipt or transfer screenshot." };
  }
  if (file.size > MAX_BYTES) {
    return { error: `The proof file is too large. The limit is ${Math.round(MAX_BYTES / 1024 / 1024)} MB.` };
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const detected = sniffType(bytes);
  if (!detected || detected.mime === "image/svg+xml") {
    return { error: "Upload proof of payment as a PDF, PNG, or JPEG file." };
  }
  const proofName = safeName(file.name);

  const slips = await prisma.payslip.findMany({
    where: {
      periodId: period.id,
      organizationId: me.organizationId,
      netCents: { gt: 0 },
      payouts: { none: { status: "CONFIRMED" } },
    },
    select: { id: true, netCents: true, employee: { select: { userId: true } } },
  });
  if (slips.length === 0) return { error: "Everyone in this payroll is already marked Paid." };

  const proofKeys = await Promise.all(slips.map(() => saveFile(me.organizationId, bytes)));
  const now = new Date();
  const payouts = await prisma.$transaction(
    slips.map((s, i) =>
      prisma.payout.create({
        data: {
          organizationId: me.organizationId,
          payslipId: s.id,
          amountCents: s.netCents,
          method: parsed.data.method,
          reference: parsed.data.reference,
          paidOn: dbDate(parsed.data.paidOn),
          proofKey: proofKeys[i],
          proofName,
          proofMime: detected.mime,
          recordedById: me.id,
          status: "CONFIRMED",
          answeredAt: now,
          employeeNote: "Marked paid and settled in bulk by Payroll/HR with uploaded proof of payment.",
        },
        select: { id: true },
      })
    )
  );

  await audit(
    me.id,
    "payout.bulk_marked_paid",
    "PayrollPeriod",
    period.id,
    {
      count: slips.length,
      totalCents: slips.reduce((t, s) => t + s.netCents, 0),
      method: parsed.data.method,
      reference: parsed.data.reference,
      payoutIds: payouts.map((p) => p.id),
    },
    me.organizationId
  );

  await Promise.all(
    slips
      .filter((s) => s.employee.userId)
      .map((s) =>
        notify(
          me.organizationId,
          [s.employee.userId as string],
          {
            title: `Salary paid for ${period.name}: ${formatMoney(s.netCents)}`,
            body: `${parsed.data.method}${parsed.data.reference ? ` · Ref: ${parsed.data.reference}` : ""} · Proof of payment attached`,
            href: `/payslips/${s.id}`,
          },
          me.id
        )
      )
  );

  revalidatePath("/payroll");
  revalidatePath(`/payroll/${period.id}`);
  revalidatePath("/payslips");

  return { ok: `Marked ${slips.length} ${slips.length === 1 ? "person" : "people"} Paid via ${parsed.data.method}.` };
}
