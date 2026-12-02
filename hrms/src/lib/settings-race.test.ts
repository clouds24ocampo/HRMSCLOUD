import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "./prisma";
import { getOrgSettings } from "./settings";

const stamp = Date.now();
let orgId = "";
afterAll(async () => {
  if (!orgId) return;
  await prisma.shiftTemplate.deleteMany({ where: { organizationId: orgId } });
  await prisma.leaveType.deleteMany({ where: { organizationId: orgId } });
  await prisma.orgSettings.deleteMany({ where: { organizationId: orgId } });
  await prisma.organization.deleteMany({ where: { id: orgId } });
});

describe("a new company's first settings", () => {
  it("survive many pages asking at the same moment (no crash, one set of settings, starter shifts and leave types added once)", async () => {
    const org = await prisma.organization.create({ data: { name: `ZZ Settings ${stamp}`, categoryKey: "bpo-it", industryKey: "x", sizeKey: "small" } });
    orgId = org.id;
    const results = await Promise.all(Array.from({ length: 12 }, () => getOrgSettings(org.id)));
    expect(new Set(results.map((r) => r.id)).size).toBe(1);
    expect(await prisma.orgSettings.count({ where: { organizationId: org.id } })).toBe(1);
    const shifts = await prisma.shiftTemplate.count({ where: { organizationId: org.id } });
    const leaves = await prisma.leaveType.count({ where: { organizationId: org.id } });
    expect(shifts).toBeGreaterThan(0);
    expect(leaves).toBeGreaterThan(0);
    await getOrgSettings(org.id); // asking again adds nothing
    expect(await prisma.shiftTemplate.count({ where: { organizationId: org.id } })).toBe(shifts);
    expect(await prisma.leaveType.count({ where: { organizationId: org.id } })).toBe(leaves);
  });
});
