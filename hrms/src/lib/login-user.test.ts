import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "./prisma";
import { findLoginUser } from "./login-user";

const stamp = Date.now();
const orgIds: string[] = [];

async function account(label: string, employeeNo: string, username: string | null = null) {
  const role = await prisma.role.upsert({ where: { key: "SUPER_ADMIN" }, update: {}, create: { key: "SUPER_ADMIN", name: "Super Admin" } });
  const org = await prisma.organization.create({ data: { name: `ZZ Login ${stamp} ${label}`, categoryKey: "bpo-it", industryKey: "x", sizeKey: "small" } });
  orgIds.push(org.id);
  const user = await prisma.user.create({ data: { organizationId: org.id, email: `zz.${label}.${stamp}@example.test`, username, name: `ZZ ${label}`, passwordHash: "x", roleId: role.id } });
  await prisma.employee.create({ data: { organizationId: org.id, userId: user.id, employeeNo, firstName: "ZZ", lastName: label, hireDate: new Date("2026-01-05") } });
  return user;
}

let a: { id: string }, b: { id: string };
beforeAll(async () => {
  a = await account("a", `ZZ-SHARED-${stamp}`, `zzname${stamp}`);
  b = await account("b", `ZZ-SHARED-${stamp}`);
  await account("c", `ZZ-ONLY-${stamp}`);
});
afterAll(async () => {
  await prisma.employee.deleteMany({ where: { organizationId: { in: orgIds } } });
  await prisma.user.deleteMany({ where: { organizationId: { in: orgIds } } });
  await prisma.organization.deleteMany({ where: { id: { in: orgIds } } });
});

describe("which account a sign-in name means", () => {
  it("finds by email and by username, ignoring case", async () => {
    expect((await findLoginUser(`ZZ.B.${stamp}@example.test`))?.id).toBe(b.id);
    expect((await findLoginUser(`ZZNAME${stamp}`))?.id).toBe(a.id);
  });
  it("uses an employee number only when one account has it", async () => {
    expect(await findLoginUser(`zz-only-${stamp}`)).not.toBeNull();
    expect(await findLoginUser(`zz-shared-${stamp}`)).toBeNull(); // two organizations use it: never guess
  });
  it("has no alias that picks a Super Admin", async () => {
    for (const alias of ["superadmin", "admin001-" + stamp]) {
      const found = await findLoginUser(alias);
      expect(found === null || found.username?.toLowerCase() === alias).toBe(true);
    }
  });
});
