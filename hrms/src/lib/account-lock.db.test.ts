import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { checkPassword, clearWrongPasswords, lockMessage, recordWrongPassword, unlockAccount } from "@/lib/account-lock";
import bcrypt from "bcryptjs";

// Runs against the real database: nine wrong passwords in a row, with the waits skipped by editing the saved lock time.
const stamp = Date.now();
let orgId = "";
let userId = "";
let hash = "";

const state = () => prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { failedLogins: true, lockLevel: true, lockedUntil: true, lockedAt: true } });
const wrong = async (n: number) => {
  for (let i = 0; i < n; i++) await recordWrongPassword(userId);
};

beforeAll(async () => {
  const role = await prisma.role.upsert({ where: { key: "EMPLOYEE" }, update: {}, create: { key: "EMPLOYEE", name: "Employee" } }); // a fresh CI database has no seeded roles
  const org = await prisma.organization.create({ data: { name: `Lock ${stamp}`, categoryKey: "bpo-it", industryKey: "bpo", sizeKey: "small" } });
  orgId = org.id;
  hash = await bcrypt.hash("right-password-123", 4);
  const u = await prisma.user.create({ data: { organizationId: org.id, email: `lock.${stamp}@example.test`, name: "Lock Test", passwordHash: hash, roleId: role.id } });
  userId = u.id;
});
afterAll(async () => {
  await prisma.session.deleteMany({ where: { userId } });
  await prisma.user.deleteMany({ where: { organizationId: orgId } });
  await prisma.organization.delete({ where: { id: orgId } });
});

describe("account lock in the database", () => {
  it("3 wrong: 6 minutes. 3 more: 12 minutes. 3 more: 30 minutes, and it always opens by itself.", async () => {
    await wrong(3);
    let s = await state();
    expect(s.lockLevel).toBe(1);
    expect(lockMessage(s)).toMatch(/Try again in [56] minutes/);

    // a wrong password while locked is refused without being counted
    expect(await checkPassword(userId, hash, "anything")).toEqual({ error: expect.stringMatching(/Too many wrong passwords/) });
    expect((await state()).failedLogins).toBe(0);

    await prisma.user.update({ where: { id: userId }, data: { lockedUntil: new Date(Date.now() - 1000) } }); // the 6 minutes pass
    expect(lockMessage(await state())).toBeNull();
    await wrong(3);
    s = await state();
    expect(s.lockLevel).toBe(2);
    expect(s.lockedUntil!.getTime() - Date.now()).toBeGreaterThan(11 * 60_000);

    await prisma.user.update({ where: { id: userId }, data: { lockedUntil: new Date(Date.now() - 1000) } });
    await prisma.session.create({ data: { userId, tokenHash: `lock-${stamp}`, expiresAt: new Date(Date.now() + 3_600_000) } });
    await wrong(3);
    s = await state();
    expect(s.lockedAt).toBeNull();
    expect(s.lockLevel).toBe(3);
    expect(s.lockedUntil!.getTime() - Date.now()).toBeGreaterThan(29 * 60_000);
    expect(await prisma.session.count({ where: { userId } })).toBe(1); // a stranger's guesses must not sign the owner out

    await unlockAccount(userId);
    expect(lockMessage(await state())).toBeNull();
    expect(await checkPassword(userId, hash, "right-password-123")).toEqual({ ok: true });
  });

  it("a right password clears the wrong tries", async () => {
    await wrong(2);
    expect((await state()).failedLogins).toBe(2);
    await clearWrongPasswords(userId);
    expect(await state()).toMatchObject({ failedLogins: 0, lockLevel: 0 });
  });

  it("a lock caused by guesses made while signed in signs that account out everywhere", async () => {
    await unlockAccount(userId);
    await prisma.user.update({ where: { id: userId }, data: { lockLevel: 2, failedLogins: 2 } }); // one more wrong try starts the next lock
    await prisma.session.create({ data: { userId, tokenHash: `lock2-${stamp}`, expiresAt: new Date(Date.now() + 3_600_000) } });
    expect(await checkPassword(userId, hash, "wrong-password-xyz")).toEqual({ error: "Wrong password." });
    expect((await state()).lockLevel).toBe(3);
    expect(await prisma.session.count({ where: { userId } })).toBe(0);
  });

  it("three wrong tries at once are all counted", async () => {
    await unlockAccount(userId);
    await Promise.all(Array.from({ length: 3 }, () => recordWrongPassword(userId)));
    expect((await state()).lockLevel).toBe(1);
  });
});
