import { UserError } from "@/lib/user-error";
import { prisma } from "@/lib/prisma";
import { isDirectSupervisor, isHigherUpline, uplineChain } from "./scope";
import { type DtrApprovalRecord } from "./dtr-approval-types";

export * from "./dtr-approval-types";

/**
 * Loads DTR approval status records for a list of employee IDs across a set of day keys.
 */
export async function loadDtrApprovals(
  organizationId: string,
  employeeIds: string[],
  dayKeys: string[] | string
): Promise<Map<string, DtrApprovalRecord>> {
  const safeDays = Array.isArray(dayKeys) ? dayKeys : typeof dayKeys === "string" ? [dayKeys] : [];
  if (employeeIds.length === 0 || safeDays.length === 0 || !prisma.dtrApproval) return new Map();

  const approvals = await prisma.dtrApproval.findMany({
    where: {
      organizationId,
      employeeId: { in: employeeIds },
      dayKey: { in: safeDays },
    },
  });

  const map = new Map<string, DtrApprovalRecord>();
  for (const a of approvals) {
    map.set(`${a.employeeId}:${a.dayKey}`, a);
  }
  return map;
}

// Checks every approval shares: the day is a real date, the person is in this organization (also for the HR override),
// and nobody decides on their own time record.
function assertSubject(rows: { id: string }[], subordinateId: string, actorEmployeeId: string, dayKey: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dayKey)) throw new UserError("Choose a valid day.");
  if (!rows.some((r) => r.id === subordinateId)) throw new UserError("Employee not found.");
  if (subordinateId === actorEmployeeId) throw new UserError("You cannot decide on your own DTR.");
}

/**
 * Tier 1: Direct Line Manager approves a subordinate's DTR for a specific day.
 * Must be the direct manager (or HR admin).
 */
export async function approveDtrBySupervisor({
  organizationId,
  actorEmployeeId,
  subordinateId,
  dayKey,
  notes,
  isHr = false,
}: {
  organizationId: string;
  actorEmployeeId: string;
  subordinateId: string;
  dayKey: string;
  notes?: string;
  isHr?: boolean;
}) {
  const rows = await prisma.employee.findMany({
    where: { organizationId },
    select: { id: true, managerId: true },
  });

  assertSubject(rows, subordinateId, actorEmployeeId, dayKey);

  const isDirect = isDirectSupervisor(rows, subordinateId, actorEmployeeId);
  if (!isDirect && !isHr) {
    throw new UserError("Only the direct line supervisor or HR can perform Tier-1 DTR approval.");
  }

  return prisma.dtrApproval.upsert({
    where: {
      organizationId_employeeId_dayKey: {
        organizationId,
        employeeId: subordinateId,
        dayKey,
      },
    },
    create: {
      organizationId,
      employeeId: subordinateId,
      dayKey,
      status: "APPROVED_BY_SUPERVISOR",
      supervisorId: actorEmployeeId,
      supervisorApprovedAt: new Date(),
      supervisorNotes: notes || "Approved by direct line supervisor",
    },
    update: {
      status: "APPROVED_BY_SUPERVISOR",
      supervisorId: actorEmployeeId,
      supervisorApprovedAt: new Date(),
      supervisorNotes: notes || "Approved by direct line supervisor",
      // Reset higher approval if re-approved by supervisor
      uplineApprovedAt: null,
      uplineId: null,
      uplineNotes: null,
    },
  });
}

/**
 * Tier 2: Higher Supervisor / Upline / Dept Head approves subordinate's DTR.
 * NON-NEGOTIABLE RULE: Upline CANNOT approve until Tier 1 (Line Supervisor) has approved first!
 */
export async function approveDtrByUpline({
  organizationId,
  actorEmployeeId,
  subordinateId,
  dayKey,
  notes,
  isHr = false,
}: {
  organizationId: string;
  actorEmployeeId: string;
  subordinateId: string;
  dayKey: string;
  notes?: string;
  isHr?: boolean;
}) {
  const rows = await prisma.employee.findMany({
    where: { organizationId },
    select: { id: true, managerId: true },
  });

  assertSubject(rows, subordinateId, actorEmployeeId, dayKey);

  const isUpline = isHigherUpline(rows, subordinateId, actorEmployeeId);
  if (!isUpline && !isHr) {
    throw new UserError("Only an upline supervisor (above line manager) or HR can perform Tier-2 DTR endorsement.");
  }

  // Verify Tier 1 status
  const existing = await prisma.dtrApproval.findUnique({
    where: {
      organizationId_employeeId_dayKey: {
        organizationId,
        employeeId: subordinateId,
        dayKey,
      },
    },
  });

  if (!existing || existing.status !== "APPROVED_BY_SUPERVISOR") {
    throw new UserError(
      "Workflow requirement: The direct line supervisor must review and approve this DTR first before the higher upline can approve."
    );
  }
  if (existing.supervisorId === actorEmployeeId) throw new UserError("A different person must give the second approval.");

  return prisma.dtrApproval.update({
    where: { id: existing.id },
    data: {
      status: "APPROVED_BY_UPLINE",
      uplineId: actorEmployeeId,
      uplineApprovedAt: new Date(),
      uplineNotes: notes || "Final DTR approval endorsed by higher upline supervisor",
    },
  });
}

/**
 * Disapprove or reject a DTR entry with required notes.
 */
export async function rejectDtrApproval({
  organizationId,
  actorEmployeeId,
  subordinateId,
  dayKey,
  notes,
  isHr = false,
}: {
  organizationId: string;
  actorEmployeeId: string;
  subordinateId: string;
  dayKey: string;
  notes: string;
  isHr?: boolean;
}) {
  const rows = await prisma.employee.findMany({
    where: { organizationId },
    select: { id: true, managerId: true },
  });

  assertSubject(rows, subordinateId, actorEmployeeId, dayKey);

  const chain = uplineChain(rows, subordinateId);
  const isAuthorized = chain.includes(actorEmployeeId) || isHr;
  if (!isAuthorized) {
    throw new UserError("Only a supervisor in the employee's upline chain or HR can reject a DTR.");
  }

  return prisma.dtrApproval.upsert({
    where: {
      organizationId_employeeId_dayKey: {
        organizationId,
        employeeId: subordinateId,
        dayKey,
      },
    },
    create: {
      organizationId,
      employeeId: subordinateId,
      dayKey,
      status: "REJECTED",
      supervisorId: actorEmployeeId,
      supervisorNotes: notes,
    },
    update: {
      status: "REJECTED",
      supervisorId: actorEmployeeId,
      supervisorNotes: notes,
      supervisorApprovedAt: null,
      uplineApprovedAt: null,
    },
  });
}

/**
 * Summarizes DTR approvals across a cutoff period for payroll gating.
 */
export async function checkCutoffDtrApprovals(
  organizationId: string,
  employeeIds: string[],
  startDate: string,
  endDate: string
) {
  if (employeeIds.length === 0 || !prisma.dtrApproval) {
    return {
      fullyApprovedCount: 0,
      pendingUplineCount: 0,
      pendingSupervisorCount: 0,
      rejectedCount: 0,
      totalRecords: 0,
      byEmployee: new Map<string, { fullyApproved: number; pendingUpline: number; pendingSupervisor: number; rejected: number }>(),
    };
  }

  const approvals = await prisma.dtrApproval.findMany({
    where: {
      organizationId,
      employeeId: { in: employeeIds },
      dayKey: { gte: startDate, lte: endDate },
    },
  });

  let fullyApprovedCount = 0;
  let pendingUplineCount = 0;
  let pendingSupervisorCount = 0;
  let rejectedCount = 0;

  const byEmployee = new Map<
    string,
    { fullyApproved: number; pendingUpline: number; pendingSupervisor: number; rejected: number }
  >();

  for (const empId of employeeIds) {
    byEmployee.set(empId, { fullyApproved: 0, pendingUpline: 0, pendingSupervisor: 0, rejected: 0 });
  }

  for (const a of approvals) {
    const stats = byEmployee.get(a.employeeId) || { fullyApproved: 0, pendingUpline: 0, pendingSupervisor: 0, rejected: 0 };
    if (a.status === "APPROVED_BY_UPLINE") {
      fullyApprovedCount++;
      stats.fullyApproved++;
    } else if (a.status === "APPROVED_BY_SUPERVISOR") {
      pendingUplineCount++;
      stats.pendingUpline++;
    } else if (a.status === "REJECTED") {
      rejectedCount++;
      stats.rejected++;
    } else {
      pendingSupervisorCount++;
      stats.pendingSupervisor++;
    }
    byEmployee.set(a.employeeId, stats);
  }

  return {
    fullyApprovedCount,
    pendingUplineCount,
    pendingSupervisorCount,
    rejectedCount,
    totalRecords: approvals.length,
    byEmployee,
  };
}
