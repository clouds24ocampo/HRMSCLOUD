// Who may see whom. One place, used by every page and action that touches employee data.
//   Employee            -> self
//   Team access (team.manage) -> self + everyone below them in the supervisor chain
//   employees.view_all  -> everyone in the organization (HR Admin, Super Admin, or any role that was given it)
import { prisma } from "@/lib/prisma";
import { ROLES } from "@/lib/roles";

export type Actor = { id: string; organizationId: string; name: string; role: { key: string }; perms: ReadonlySet<string> };

export const isHr = (roleKey: string) => roleKey === ROLES.SUPER_ADMIN || roleKey === ROLES.HR_ADMIN;

// Pure: the root plus everyone who reports to them, directly or not.
export function descendantIds(rows: { id: string; managerId: string | null }[], rootId: string): string[] {
  const kids = new Map<string, string[]>();
  for (const r of rows) if (r.managerId) kids.set(r.managerId, [...(kids.get(r.managerId) ?? []), r.id]);
  const out = new Set<string>([rootId]);
  const stack = [rootId];
  while (stack.length) {
    for (const k of kids.get(stack.pop()!) ?? []) {
      if (out.has(k)) continue;
      out.add(k);
      stack.push(k);
    }
  }
  return [...out];
}

// null means "everyone in the organization".
export async function visibleEmployeeIds(actor: Actor, myEmployeeId: string): Promise<string[] | null> {
  if (actor.perms.has("employees.view_all")) return null;
  const rows = await prisma.employee.findMany({ where: { organizationId: actor.organizationId }, select: { id: true, managerId: true } });
  const hasSubordinates = rows.some((r) => r.managerId === myEmployeeId);
  if (actor.perms.has("team.manage") || hasSubordinates) {
    return descendantIds(rows, myEmployeeId);
  }
  return [myEmployeeId];
}

// Upline supervisor chain: direct manager, manager's manager, etc.
export function uplineChain(rows: { id: string; managerId: string | null }[], employeeId: string): string[] {
  const byId = new Map(rows.map((r) => [r.id, r.managerId]));
  const upline: string[] = [];
  let curr = byId.get(employeeId);
  const seen = new Set<string>();
  while (curr && !seen.has(curr)) {
    seen.add(curr);
    upline.push(curr);
    curr = byId.get(curr);
  }
  return upline;
}

// Checks if `supervisorId` is the immediate direct line manager of `employeeId`.
export function isDirectSupervisor(rows: { id: string; managerId: string | null }[], employeeId: string, supervisorId: string): boolean {
  const emp = rows.find((r) => r.id === employeeId);
  return emp?.managerId === supervisorId;
}

// Checks if `approverId` is in the upline chain (direct or higher) of `employeeId`.
export function isUplineSupervisor(rows: { id: string; managerId: string | null }[], employeeId: string, approverId: string): boolean {
  const chain = uplineChain(rows, employeeId);
  return chain.includes(approverId);
}

// Checks if `approverId` is a higher supervisor strictly above the immediate direct supervisor.
export function isHigherUpline(rows: { id: string; managerId: string | null }[], employeeId: string, approverId: string): boolean {
  const chain = uplineChain(rows, employeeId);
  return chain.length > 1 && chain.slice(1).includes(approverId);
}

// Prisma where-fragment for employee queries: always org-scoped, plus the chain limit.
export async function employeeScope(actor: Actor, myEmployeeId: string) {
  const ids = await visibleEmployeeIds(actor, myEmployeeId);
  return { organizationId: actor.organizationId, ...(ids ? { id: { in: ids } } : {}) };
}

export async function canViewEmployee(actor: Actor, myEmployeeId: string, employeeId: string): Promise<boolean> {
  const ids = await visibleEmployeeIds(actor, myEmployeeId);
  if (ids) return ids.includes(employeeId);
  return !!(await prisma.employee.findFirst({ where: { id: employeeId, organizationId: actor.organizationId }, select: { id: true } }));
}
