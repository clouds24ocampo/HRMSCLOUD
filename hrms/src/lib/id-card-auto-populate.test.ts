import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { idCardFor } from "@/lib/id-card";

const stamp = Date.now();
let orgId = "", full = "", blank = "";

beforeAll(async () => {
  const org = await prisma.organization.create({ data: { name: `ZZ IdCard ${stamp}`, categoryKey: "bpo-it", industryKey: "x", sizeKey: "small" } });
  orgId = org.id;
  const base = { organizationId: org.id, firstName: "ZZ", hireDate: new Date("2026-01-05") };
  full = (await prisma.employee.create({
    data: { ...base, lastName: "Full", employeeNo: `ZZ-F-${stamp}`, address: "1 Test Street", phone: "0900-test", emergencyContactName: "Test Contact", emergencyContactPhone: "0901-test", bloodType: "AB-", sssNo: "3412345678", tinNo: "123456789000" },
  })).id;
  blank = (await prisma.employee.create({ data: { ...base, lastName: "Blank", employeeNo: `ZZ-B-${stamp}` } })).id;
});
afterAll(async () => {
  await prisma.employee.deleteMany({ where: { organizationId: orgId } });
  await prisma.idCardSettings.deleteMany({ where: { organizationId: orgId } });
  await prisma.organization.deleteMany({ where: { id: orgId } });
});

describe("what goes on an ID card", () => {
  it("fills itself from the employee record", async () => {
    const card = (await idCardFor(orgId, full, { revealNumbers: true }))!;
    expect(card.name).toBe("ZZ Full");
    expect(card.contact).toMatchObject({ address: "1 Test Street", phone: "0900-test" });
    expect(card.emergencyContact).toEqual({ name: "Test Contact", phone: "0901-test" });
    expect(card.bloodType).toBe("AB-");
    expect(card.govRaw?.sss).toContain("3412345678".slice(-4));
    expect(card.qr).toMatch(/^data:image\/png;base64,/);
  });
  it("never invents anything that is not on file (a made-up blood type or contact on a real ID is dangerous)", async () => {
    const card = (await idCardFor(orgId, blank, { revealNumbers: true }))!;
    expect(card.bloodType).toBe("");
    expect(card.emergencyContact).toEqual({ name: "", phone: "" });
    expect(card.contact).toMatchObject({ address: "", phone: "" });
    expect(card.govRaw).toEqual({ sss: "", tin: "", philhealth: "", pagibig: "" });
    expect(card.position).toBeNull();
    expect(card.department).toBeNull();
    expect(card.shiftStarts).toBe("");
  });
  it("never sends full government numbers to a viewer who may only see them masked", async () => {
    const card = (await idCardFor(orgId, full))!;
    const sent = JSON.stringify(card);
    expect(sent).not.toContain("3412345678");
    expect(sent).not.toContain("123456789000");
  });
});
