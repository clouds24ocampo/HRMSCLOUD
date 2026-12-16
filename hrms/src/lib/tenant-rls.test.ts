import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "./db-client";
import { prisma } from "./prisma";
import { orgContext } from "./tenant";
import { ROLES } from "./roles";

const stamp = Date.now();
let roleId = "";
let orgA = "";
let orgB = "";
let userA = "";
let userB = "";

beforeAll(async () => {
  const role = await db.role.upsert({ where: { key: ROLES.EMPLOYEE }, update: {}, create: { key: ROLES.EMPLOYEE, name: "Employee" } });
  roleId = role.id;
  orgA = (await db.organization.create({ data: { name: `A${stamp}`, categoryKey: "bpo-it", industryKey: "bpo", sizeKey: "small" } })).id;
  orgB = (await db.organization.create({ data: { name: `B${stamp}`, categoryKey: "bpo-it", industryKey: "bpo", sizeKey: "small" } })).id;
  userA = (await db.user.create({ data: { organizationId: orgA, email: `a-${stamp}@example.test`, name: "A", passwordHash: "x", roleId } })).id;
  userB = (await db.user.create({ data: { organizationId: orgB, email: `b-${stamp}@example.test`, name: "B", passwordHash: "x", roleId } })).id;
});

afterAll(async () => {
  await db.user.deleteMany({ where: { id: { in: [userA, userB].filter(Boolean) } } });
  await db.organization.deleteMany({ where: { id: { in: [orgA, orgB].filter(Boolean) } } });
  await db.$disconnect();
  await prisma.$disconnect();
});

describe("tenant row policies", () => {
  it("a signed-in company cannot read the other company's accounts", async () => {
    orgContext.enterWith(orgA);
    const rows = await prisma.user.findMany({ where: { id: { in: [userA, userB] } }, select: { id: true } });
    expect(rows.map((r) => r.id)).toEqual([userA]);
    const txRows = await prisma.$transaction((tx) =>
      tx.user.findMany({ where: { id: { in: [userA, userB] } }, select: { id: true } }),
    );
    expect(txRows.map((r) => r.id)).toEqual([userA]);
  });
});
