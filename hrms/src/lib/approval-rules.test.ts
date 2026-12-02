import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "./prisma";
import { approveDtrBySupervisor, approveDtrByUpline } from "./dtr-approval";
import { decideDisciplinaryByUpline, issueDisciplinaryAction, submitDisciplinaryExplanation } from "./disciplinary";

const stamp = Date.now();
const orgIds: string[] = [];
const DAY = "2026-03-02";
let org = "", head = "", lead = "", staff = "", outsider = "";

beforeAll(async () => {
  const mkOrg = async (n: string) => {
    const o = await prisma.organization.create({ data: { name: `ZZ Rules ${stamp} ${n}`, categoryKey: "bpo-it", industryKey: "x", sizeKey: "small" } });
    orgIds.push(o.id);
    return o.id;
  };
  org = await mkOrg("a");
  const other = await mkOrg("b");
  const person = async (organizationId: string, n: string, managerId?: string) =>
    (await prisma.employee.create({ data: { organizationId, employeeNo: `ZZ-${n}-${stamp}`, firstName: "ZZ", lastName: n, hireDate: new Date("2026-01-05"), managerId } })).id;
  head = await person(org, "head");
  lead = await person(org, "lead", head);
  staff = await person(org, "staff", lead);
  outsider = await person(other, "outsider");
});
afterAll(async () => {
  const where = { organizationId: { in: orgIds } };
  await prisma.disciplinaryAction.deleteMany({ where });
  await prisma.dtrApproval.deleteMany({ where });
  await prisma.employee.updateMany({ where, data: { managerId: null } });
  await prisma.employee.deleteMany({ where });
  await prisma.organization.deleteMany({ where: { id: { in: orgIds } } });
});

describe("DTR approval", () => {
  const base = () => ({ organizationId: org, dayKey: DAY });
  it("refuses another company's employee, your own record and a bad date, even with the HR override", async () => {
    await expect(approveDtrBySupervisor({ ...base(), actorEmployeeId: head, subordinateId: outsider, isHr: true })).rejects.toThrow(/not found/i);
    await expect(approveDtrBySupervisor({ ...base(), actorEmployeeId: head, subordinateId: head, isHr: true })).rejects.toThrow(/your own/i);
    await expect(approveDtrBySupervisor({ ...base(), dayKey: "yesterday", actorEmployeeId: lead, subordinateId: staff })).rejects.toThrow(/valid day/i);
  });
  it("needs two different people", async () => {
    await approveDtrBySupervisor({ ...base(), actorEmployeeId: lead, subordinateId: staff });
    await expect(approveDtrByUpline({ ...base(), actorEmployeeId: lead, subordinateId: staff, isHr: true })).rejects.toThrow(/different person/i);
    expect((await approveDtrByUpline({ ...base(), actorEmployeeId: head, subordinateId: staff })).status).toBe("APPROVED_BY_UPLINE");
  });
});

describe("disciplinary notices", () => {
  const notice = () => issueDisciplinaryAction({ organizationId: org, issuerEmployeeId: lead, targetEmployeeId: staff, incidentDate: DAY, category: "HABITUAL_TARDINESS", title: "Late", description: "Late three times", proposedSanction: "Warning" });
  it("cannot be issued to yourself or to another company's employee", async () => {
    await expect(issueDisciplinaryAction({ organizationId: org, issuerEmployeeId: head, targetEmployeeId: outsider, incidentDate: DAY, category: "HABITUAL_TARDINESS", title: "x", description: "x", proposedSanction: "x", isHr: true })).rejects.toThrow(/not found/i);
    await expect(issueDisciplinaryAction({ organizationId: org, issuerEmployeeId: head, targetEmployeeId: head, incidentDate: DAY, category: "HABITUAL_TARDINESS", title: "x", description: "x", proposedSanction: "x", isHr: true })).rejects.toThrow(/yourself/i);
  });
  it("is reviewed once by another person, and only then answered", async () => {
    const n = await notice();
    await expect(submitDisciplinaryExplanation({ organizationId: org, employeeId: staff, actionId: n.id, explanation: "no" })).rejects.toThrow(/not open/i);
    await expect(decideDisciplinaryByUpline({ organizationId: org, actorEmployeeId: staff, actionId: n.id, approved: false, isHr: true })).rejects.toThrow(/about yourself/i);
    await expect(decideDisciplinaryByUpline({ organizationId: org, actorEmployeeId: lead, actionId: n.id, approved: true, isHr: true })).rejects.toThrow(/different person/i);
    await decideDisciplinaryByUpline({ organizationId: org, actorEmployeeId: head, actionId: n.id, approved: true });
    await expect(decideDisciplinaryByUpline({ organizationId: org, actorEmployeeId: head, actionId: n.id, approved: false })).rejects.toThrow(/not waiting/i);
    expect((await submitDisciplinaryExplanation({ organizationId: org, employeeId: staff, actionId: n.id, explanation: "I was sick" })).status).toBe("RESOLVED");
  });
});
