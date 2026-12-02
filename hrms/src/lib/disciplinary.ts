import { UserError } from "@/lib/user-error";
import { prisma } from "@/lib/prisma";
import type { DisciplinaryCategory } from "@/generated/prisma/client";
import { isHigherUpline, isUplineSupervisor, uplineChain } from "./scope";

export * from "./disciplinary-types";

/**
 * Creates and issues a Disciplinary Action / Notice for attendance behavior.
 * Issuer must be the supervisor of the employee or HR.
 */
export async function issueDisciplinaryAction({
  organizationId,
  issuerEmployeeId,
  targetEmployeeId,
  incidentDate,
  category,
  title,
  description,
  proposedSanction,
  isHr = false,
}: {
  organizationId: string;
  issuerEmployeeId: string;
  targetEmployeeId: string;
  incidentDate: string;
  category: DisciplinaryCategory;
  title: string;
  description: string;
  proposedSanction: string;
  isHr?: boolean;
}) {
  const rows = await prisma.employee.findMany({
    where: { organizationId },
    select: { id: true, managerId: true },
  });

  if (!rows.some((r) => r.id === targetEmployeeId)) throw new UserError("Employee not found.");
  if (targetEmployeeId === issuerEmployeeId) throw new UserError("You cannot issue a notice to yourself.");
  const isSupervisor = isUplineSupervisor(rows, targetEmployeeId, issuerEmployeeId);
  if (!isSupervisor && !isHr) {
    throw new UserError("Only a supervisor in the employee's upline chain or HR can issue a disciplinary notice.");
  }

  // Find the higher upline supervisor above the issuer to route for endorsement
  const issuerUpline = uplineChain(rows, issuerEmployeeId);
  const higherUplineId = issuerUpline[0] || null;

  return prisma.disciplinaryAction.create({
    data: {
      organizationId,
      employeeId: targetEmployeeId,
      issuerId: issuerEmployeeId,
      uplineApproverId: higherUplineId,
      incidentDate,
      category,
      title,
      description,
      proposedSanction,
      status: higherUplineId ? "PENDING_UPLINE_APPROVAL" : "APPROVED_BY_UPLINE",
    },
  });
}

/**
 * Loads disciplinary action notices for a list of employees or related to an actor.
 */
export async function loadDisciplinaryActions({
  organizationId,
  actorEmployeeId,
  subordinateIds = [],
  isHr = false,
}: {
  organizationId: string;
  actorEmployeeId: string;
  subordinateIds?: string[];
  isHr?: boolean;
}) {
  if (!prisma.disciplinaryAction) return [];

  const actorConditions = actorEmployeeId
    ? [
        { employeeId: actorEmployeeId },
        { issuerId: actorEmployeeId },
        { uplineApproverId: actorEmployeeId },
      ]
    : [];
  const subConditions =
    subordinateIds && subordinateIds.length > 0
      ? [{ employeeId: { in: subordinateIds } }]
      : [];
  const combinedOr = [...actorConditions, ...subConditions];

  if (!isHr && combinedOr.length === 0) return [];

  const whereClause = isHr
    ? { organizationId }
    : {
        organizationId,
        OR: combinedOr,
      };

  const records = await prisma.disciplinaryAction.findMany({
    where: whereClause,
    include: {
      employee: {
        select: {
          firstName: true,
          lastName: true,
          employeeNo: true,
          position: { select: { title: true } },
        },
      },
      issuer: {
        select: {
          firstName: true,
          lastName: true,
          employeeNo: true,
        },
      },
      uplineApprover: {
        select: {
          firstName: true,
          lastName: true,
          employeeNo: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return records.map((r) => ({
    id: r.id,
    organizationId: r.organizationId,
    employeeId: r.employeeId,
    employeeName: `${r.employee.firstName} ${r.employee.lastName}`,
    employeeNo: r.employee.employeeNo,
    positionTitle: r.employee.position?.title ?? null,
    issuerId: r.issuerId,
    issuerName: `${r.issuer.firstName} ${r.issuer.lastName}`,
    uplineApproverId: r.uplineApproverId,
    uplineApproverName: r.uplineApprover ? `${r.uplineApprover.firstName} ${r.uplineApprover.lastName}` : null,
    incidentDate: r.incidentDate,
    category: r.category,
    title: r.title,
    description: r.description,
    proposedSanction: r.proposedSanction,
    status: r.status,
    uplineNotes: r.uplineNotes,
    uplineDecidedAt: r.uplineDecidedAt,
    employeeExplanation: r.employeeExplanation,
    employeeRespondedAt: r.employeeRespondedAt,
    createdAt: r.createdAt,
  }));
}

/**
 * Higher Supervisor / Upline reviews and endorses the disciplinary action.
 */
export async function decideDisciplinaryByUpline({
  organizationId,
  actorEmployeeId,
  actionId,
  approved,
  notes,
  isHr = false,
}: {
  organizationId: string;
  actorEmployeeId: string;
  actionId: string;
  approved: boolean;
  notes?: string;
  isHr?: boolean;
}) {
  const action = await prisma.disciplinaryAction.findFirst({
    where: { id: actionId, organizationId },
  });
  if (!action) throw new UserError("Disciplinary action record not found.");
  // A decision is made once, and never by the person it is about or the person who wrote it.
  if (action.status !== "PENDING_UPLINE_APPROVAL") throw new UserError("This notice is not waiting for a decision.");
  if (actorEmployeeId === action.employeeId) throw new UserError("You cannot decide on a notice about yourself.");
  if (actorEmployeeId === action.issuerId) throw new UserError("A different person must review a notice you issued.");

  const rows = await prisma.employee.findMany({
    where: { organizationId },
    select: { id: true, managerId: true },
  });

  const isHigher =
    action.uplineApproverId === actorEmployeeId ||
    isHigherUpline(rows, action.employeeId, actorEmployeeId) ||
    isHr;

  if (!isHigher) {
    throw new UserError("Only the assigned higher supervisor / upline or HR can decide on this disciplinary action.");
  }

  return prisma.disciplinaryAction.update({
    where: { id: actionId },
    data: {
      status: approved ? "SERVED" : "REJECTED_BY_UPLINE",
      uplineNotes: notes || (approved ? "Endorsed by higher supervisor" : "Rejected by higher supervisor"),
      uplineDecidedAt: new Date(),
    },
  });
}

/**
 * Subordinate employee submits their written explanation / response.
 */
export async function submitDisciplinaryExplanation({
  organizationId,
  employeeId,
  actionId,
  explanation,
}: {
  organizationId: string;
  employeeId: string;
  actionId: string;
  explanation: string;
}) {
  const action = await prisma.disciplinaryAction.findFirst({
    where: { id: actionId, organizationId, employeeId },
  });
  if (!action) throw new UserError("Disciplinary notice not found.");
  // An explanation answers a served notice. It must not close one that is still waiting for review, or was rejected.
  if (action.status !== "SERVED" && action.status !== "APPROVED_BY_UPLINE") throw new UserError("This notice is not open for your explanation.");

  return prisma.disciplinaryAction.update({
    where: { id: actionId },
    data: {
      employeeExplanation: explanation.trim(),
      employeeRespondedAt: new Date(),
      status: "RESOLVED",
    },
  });
}
