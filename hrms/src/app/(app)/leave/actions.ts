"use server";

import { can } from "@/lib/permissions";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { requireUser } from "@/lib/auth";
import { getMyEmployee } from "@/lib/employees";
import { countLeaveDays } from "@/lib/leave";
import { loadSchedules, resolvePerson } from "@/lib/schedule-data";
import { approverUserIds, notify, userIdOfEmployee } from "@/lib/notify";
import { daysBetween } from "@/lib/time";
import { getOrgSettings } from "@/lib/settings";
import { canViewEmployee } from "@/lib/scope";
import { ROLES } from "@/lib/roles";
import { addDays, dayKey, dbDate } from "@/lib/time";
import { evaluateEntitlement } from "@/lib/leave-engine";
import { leavePresetsFor } from "@/lib/ph/leaves";
import { sectorOf } from "@/lib/industries";
import type { FormState } from "@/app/login/actions";

const key = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose both dates.");
const done = () => {
  revalidatePath("/leave");
  revalidatePath("/dashboard");
};

export async function requestLeave(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireUser("/leave");
  const parsed = z
    .object({
      leaveTypeId: z.string().min(1, "Choose a leave type."),
      from: key,
      to: key,
      reason: z.string().trim().min(3, "Give a short reason.").max(300),
      documentUrl: z.string().trim().optional(),
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  if (d.from > d.to) return { error: "The end date is before the start date." };

  const settings = await getOrgSettings(me.organizationId);
  const emp = await getMyEmployee(me, settings.timezone);
  const today = dayKey(new Date(), settings.timezone);
  const year = parseInt(today.slice(0, 4), 10);
  if (d.from < addDays(today, -30))
    return { error: "Leave can be filed up to 30 days after the fact. Ask HR for older dates." };
  if (d.to > addDays(today, 366)) return { error: "That is too far ahead." };

  const type = await prisma.leaveType.findFirst({
    where: { id: d.leaveTypeId, organizationId: me.organizationId, archivedAt: null },
  });
  if (!type) return { error: "Choose a leave type from the list." };

  const sched = await loadSchedules(me.organizationId, [emp.id], d.from, d.to);
  const resolved = resolvePerson(sched.get(emp.id), daysBetween(d.from, d.to));
  const days = countLeaveDays(
    d.from,
    d.to,
    new Map([...resolved].map(([k, r]) => [k, r.shift !== null])),
  );
  if (days === 0) return { error: "Those dates are all days off. Nothing to file." };

  const overlap = await prisma.leaveRequest.findFirst({
    where: {
      employeeId: emp.id,
      organizationId: me.organizationId,
      status: { in: ["PENDING", "APPROVED"] },
      startDate: { lte: dbDate(d.to) },
      endDate: { gte: dbDate(d.from) },
    },
  });
  if (overlap) return { error: "You already have a leave request that overlaps these dates." };

  // Evaluate DOLE & Company Entitlements (STARTS AT ZERO UNTIL ENTITLED)
  const empRecord = await prisma.employee.findUnique({
    where: { id: emp.id },
    include: { contracts: { take: 1, orderBy: { createdAt: "desc" } } },
  });
  const contractTemplate = empRecord?.contracts[0]?.templateKey ?? "REGULAR";
  const evaluation = evaluateEntitlement(
    { id: emp.id, hireDate: emp.hireDate, contractTemplate },
    type,
    { today: new Date() },
  );

  if (type.paid) {
    const existingGrant = await prisma.leaveCreditGrant.findUnique({
      where: { employeeId_leaveTypeId_year: { employeeId: emp.id, leaveTypeId: type.id, year } },
    });

    let creditedDays = 0;
    if (type.creditMode === "FOR_APPROVAL") {
      if (existingGrant?.status === "ACTIVE") {
        creditedDays = existingGrant.days;
      } else if (existingGrant?.status === "PENDING_APPROVAL") {
        return {
          error: `Your credit entitlement for ${type.name} is currently waiting for HR / Supervisor Credit Approval. Please submit the required documents (${evaluation.documentRequirements}) to HR.`,
        };
      } else {
        return {
          error: `Under company policy & DOLE statutory rules, ${type.name} starts at 0 and requires prior HR / Supervisor credit approval and document validation (${evaluation.documentRequirements}). Please request credit approval first.`,
        };
      }
    } else {
      // AUTOMATIC MODE: starts at 0 until qualified
      if (!evaluation.entitled) {
        return {
          error: `Not entitled to ${type.name}: ${evaluation.reason}`,
        };
      }
      creditedDays = evaluation.entitledDays;
    }

    const taken = await prisma.leaveRequest.aggregate({
      where: {
        employeeId: emp.id,
        leaveTypeId: type.id,
        status: { in: ["PENDING", "APPROVED"] },
        startDate: { gte: dbDate(`${year}-01-01`), lte: dbDate(`${year}-12-31`) },
      },
      _sum: { days: true },
    });

    const left = creditedDays - (taken._sum.days ?? 0);
    if (days > left) {
      return {
        error: `Not enough ${type.name.toLowerCase()} available. You have ${Math.max(left, 0)} day${left === 1 ? "" : "s"} available (${evaluation.reason}), but this request requires ${days} day(s).`,
      };
    }
  }

  const r = await prisma.leaveRequest.create({
    data: {
      organizationId: me.organizationId,
      employeeId: emp.id,
      leaveTypeId: type.id,
      startDate: dbDate(d.from),
      endDate: dbDate(d.to),
      days,
      reason: d.reason,
      documentUrl: d.documentUrl || null,
      statutoryBasis: evaluation.legalBasis,
    },
  });
  await audit(
    me.id,
    "leave.requested",
    "LeaveRequest",
    r.id,
    { type: type.name, days, from: d.from, to: d.to, basis: evaluation.legalBasis },
    me.organizationId,
  );
  await notify(
    me.organizationId,
    await approverUserIds(me.organizationId, emp.id),
    {
      title: `${me.name} asked for ${days} day${days === 1 ? "" : "s"} of ${type.name.toLowerCase()}`,
      body: `${d.from} to ${d.to} · ${evaluation.legalBasis}`,
      href: "/leave",
    },
    me.id,
  );
  done();
  return { ok: `Request sent for ${days} day${days === 1 ? "" : "s"}. Your supervisor will review it.` };
}

export async function cancelLeave(id: string) {
  const me = await requireUser("/leave");
  const emp = await getMyEmployee(me);
  const r = await prisma.leaveRequest.findFirst({
    where: { id, employeeId: emp.id, organizationId: me.organizationId, status: "PENDING" },
  });
  if (!r) return;
  await prisma.leaveRequest.update({ where: { id }, data: { status: "CANCELLED" } });
  await audit(me.id, "leave.cancelled", "LeaveRequest", id, undefined, me.organizationId);
  done();
}

// Approver rules: HR and Super Admin decide for anyone; a Manager decides for people below them.
export async function decideLeave(
  id: string,
  decision: "APPROVED" | "REJECTED",
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const me = await requireUser("/leave");
  if (decision !== "APPROVED" && decision !== "REJECTED") return { error: "Choose approve or reject." };
  const note = z.string().trim().max(300).optional().parse(form.get("note") ?? undefined);
  if (decision === "REJECTED" && (note ?? "").length < 3)
    return { error: "Give a short reason for rejecting." };

  const r = await prisma.leaveRequest.findFirst({
    where: { id, organizationId: me.organizationId, status: "PENDING" },
  });
  if (!r) return { error: "This request was already handled." };
  const mine = await getMyEmployee(me);
  const own = r.employeeId === mine.id;
  if (own && me.role.key !== ROLES.SUPER_ADMIN)
    return { error: "You cannot approve your own request." };
  const allowed =
    can(me, "leave.approve_all") ||
    (can(me, "team.manage") && (await canViewEmployee(me, mine.id, r.employeeId)));
  if (!allowed) return { error: "This request is not yours to decide." };

  await prisma.leaveRequest.update({
    where: { id },
    data: { status: decision, decidedById: me.id, decidedAt: new Date(), decisionNote: note || null },
  });
  await audit(
    me.id,
    decision === "APPROVED" ? "leave.approved" : "leave.rejected",
    "LeaveRequest",
    id,
    { own, note },
    me.organizationId,
  );
  const uid = await userIdOfEmployee(me.organizationId, r.employeeId);
  if (uid)
    await notify(
      me.organizationId,
      [uid],
      {
        title: `Your leave was ${decision === "APPROVED" ? "approved" : "rejected"}`,
        body: note || undefined,
        href: "/leave",
      },
      me.id,
    );
  done();
  return { ok: decision === "APPROVED" ? "Approved." : "Rejected." };
}

// ───────────── Leave Credit Grants & Approvals ─────────────

// Request Credit Approval for a FOR_APPROVAL leave type (e.g. Solo Parent, Magna Carta, Paternity)
export async function requestCreditApproval(
  leaveTypeId: string,
  _prev: FormState,
  form: FormData,
): Promise<FormState> {
  const me = await requireUser("/leave");
  const emp = await getMyEmployee(me);
  const type = await prisma.leaveType.findFirst({
    where: { id: leaveTypeId, organizationId: me.organizationId, archivedAt: null },
  });
  if (!type) return { error: "Leave type not found." };

  const parsedNotes = z.string().trim().min(3, "State your qualification or document details.").max(500).safeParse(form.get("notes"));
  if (!parsedNotes.success) return { error: parsedNotes.error.issues[0].message };
  const notes = parsedNotes.data;
  const year = new Date().getFullYear();
  const current = await prisma.leaveCreditGrant.findUnique({ where: { employeeId_leaveTypeId_year: { employeeId: emp.id, leaveTypeId: type.id, year } }, select: { status: true } });
  if (current?.status === "ACTIVE") return { error: `Your ${type.name} credit is already active this year.` };

  const empRecord = await prisma.employee.findUnique({
    where: { id: emp.id },
    include: { contracts: { take: 1, orderBy: { createdAt: "desc" } } },
  });
  const contractTemplate = empRecord?.contracts[0]?.templateKey ?? "REGULAR";
  const evaluation = evaluateEntitlement(
    { id: emp.id, hireDate: emp.hireDate, contractTemplate },
    type,
    { today: new Date() },
  );

  await prisma.leaveCreditGrant.upsert({
    where: { employeeId_leaveTypeId_year: { employeeId: emp.id, leaveTypeId: type.id, year } },
    update: {
      status: "PENDING_APPROVAL",
      days: type.annualDays,
      notes,
      qualification: `Tenure: ${evaluation.tenureMonths} mos · Contract: ${contractTemplate}`,
      legalBasis: evaluation.legalBasis,
    },
    create: {
      organizationId: me.organizationId,
      employeeId: emp.id,
      leaveTypeId: type.id,
      year,
      days: type.annualDays,
      mode: "FOR_APPROVAL",
      status: "PENDING_APPROVAL",
      notes,
      qualification: `Tenure: ${evaluation.tenureMonths} mos · Contract: ${contractTemplate}`,
      legalBasis: evaluation.legalBasis,
    },
  });

  await audit(
    me.id,
    "leave.credit_requested",
    "LeaveCreditGrant",
    type.id,
    { type: type.name, days: type.annualDays, notes },
    me.organizationId,
  );
  done();
  return { ok: `Credit application for ${type.name} submitted for HR / Supervisor review.` };
}

// Decide Credit Grant (HR Admin or Manager approving the entitlement of an employee)
export async function decideCreditGrant(
  grantId: string,
  decision: "ACTIVE" | "REJECTED",
  _prev: FormState,
  form: FormData,
): Promise<FormState> {
  const me = await requireUser("/leave");
  if (!can(me, "leave.approve_all") && !can(me, "team.manage")) {
    return { error: "Only HR Administrators or Managers can approve leave credit entitlements." };
  }

  const grant = await prisma.leaveCreditGrant.findUnique({
    where: { id: grantId },
    include: { employee: true, leaveType: true },
  });
  if (!grant || grant.organizationId !== me.organizationId) {
    return { error: "Leave credit grant not found." };
  }

  if (decision !== "ACTIVE" && decision !== "REJECTED") return { error: "Choose approve or reject." };
  // The same rules as a leave request: not your own, only people you may decide for, and each application once.
  const mine = await getMyEmployee(me);
  if (grant.employeeId === mine.id && me.role.key !== ROLES.SUPER_ADMIN) return { error: "You cannot approve your own request." };
  if (!can(me, "leave.approve_all") && !(await canViewEmployee(me, mine.id, grant.employeeId))) return { error: "This request is not yours to decide." };
  if (grant.status !== "PENDING_APPROVAL") return { error: "This request was already handled." };

  const note = z.string().trim().max(300).optional().parse(form.get("note") ?? undefined);

  await prisma.leaveCreditGrant.update({
    where: { id: grantId },
    data: {
      status: decision,
      decidedById: me.id,
      decidedAt: new Date(),
      decisionNote: note || null,
    },
  });

  await audit(
    me.id,
    decision === "ACTIVE" ? "leave.credit_approved" : "leave.credit_rejected",
    "LeaveCreditGrant",
    grantId,
    { employee: grant.employee.firstName + " " + grant.employee.lastName, type: grant.leaveType.name },
    me.organizationId,
  );

  const uid = await userIdOfEmployee(me.organizationId, grant.employeeId);
  if (uid) {
    await notify(
      me.organizationId,
      [uid],
      {
        title: `Your ${grant.leaveType.name} credit grant was ${decision === "ACTIVE" ? "approved" : "rejected"}`,
        body: note || (decision === "ACTIVE" ? `You now have ${grant.days} days available to file.` : undefined),
        href: "/leave",
      },
      me.id,
    );
  }

  done();
  return { ok: decision === "ACTIVE" ? "Leave credit approved and activated." : "Leave credit rejected." };
}

// Toggle Leave Credit Mode (AUTOMATIC vs FOR_APPROVAL)
export async function updateLeaveTypePolicy(
  leaveTypeId: string,
  creditMode: "AUTOMATIC" | "FOR_APPROVAL",
  requiresRegular: boolean,
  minMonthsTenure: number,
): Promise<FormState> {
  const me = await requireUser("/leave");
  if (!can(me, "leave.manage_policy")) return { error: "Only HR can configure leave credit policies." };
  // Server actions can be called with anything: check the values, not only their types.
  if ((creditMode !== "AUTOMATIC" && creditMode !== "FOR_APPROVAL") || typeof requiresRegular !== "boolean" || !Number.isInteger(minMonthsTenure) || minMonthsTenure < 0 || minMonthsTenure > 600) {
    return { error: "Check the policy values and try again." };
  }

  await prisma.leaveType.update({
    where: { id: leaveTypeId, organizationId: me.organizationId },
    data: {
      creditMode,
      requiresRegular,
      minMonthsTenure,
    },
  });

  await audit(
    me.id,
    "leave_type.policy_updated",
    "LeaveType",
    leaveTypeId,
    { creditMode, requiresRegular, minMonthsTenure },
    me.organizationId,
  );
  done();
  return { ok: "Leave policy updated." };
}

// Seed all official DOLE Statutory Leaves for the organization
export async function seedDoleStatutoryLeaves(): Promise<FormState> {
  const me = await requireUser("/leave");
  if (!can(me, "leave.manage_policy")) return { error: "Only HR can seed statutory leaves." };

  // Only the leave that applies to this kind of organization.
  for (const preset of leavePresetsFor(sectorOf(me.organization.categoryKey) === "GOVERNMENT" ? "GOVERNMENT" : "PRIVATE")) {
    await prisma.leaveType.upsert({
      where: {
        organizationId_name: { organizationId: me.organizationId, name: preset.name },
      },
      // An existing leave type keeps what HR set (days, who qualifies, how it is credited): only the reference text is filled in.
      update: {
        code: preset.code,
        legalBasis: preset.legalBasis,
        documentReq: preset.documentRequirements,
      },
      create: {
        organizationId: me.organizationId,
        name: preset.name,
        code: preset.code,
        annualDays: preset.annualDays,
        paid: preset.paid,
        minMonthsTenure: preset.minMonthsTenure,
        requiresRegular: preset.requiresRegular,
        creditMode: preset.creditMode,
        legalBasis: preset.legalBasis,
        documentReq: preset.documentRequirements,
      },
    });
  }

  await audit(me.id, "leave_types.statutory_seeded", "Organization", me.organizationId, undefined, me.organizationId);
  done();
  return { ok: "All Philippine DOLE statutory leave types have been seeded and synchronized." };
}
