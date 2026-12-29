import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "./db-client";
import { prisma } from "./prisma";
import { workAsyncStorage, type WorkStore } from "next/dist/server/app-render/work-async-storage.external";
import { enterOrg, orgContext } from "./tenant";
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

  // The same shape as requireUser(): the company is set deep inside an awaited function, the query runs in its caller.
  it("the company set by the sign-in check applies to the page that called it, and only to that request", async () => {
    const count = () => prisma.user.count({ where: { id: { in: [userA, userB] } } });
    const signInCheck = async (org: string) => { await new Promise((r) => setTimeout(r, 2)); enterOrg(org); };
    const request = (org?: string) => orgContext.exit(() => workAsyncStorage.run({} as WorkStore, async () => { if (org) await signInCheck(org); return await count(); }));
    expect(await Promise.all([request(orgA), request(), request(orgB)])).toEqual([1, 2, 1]);
  });

  // Requests overlap in real life: each must see its own company only, whatever the others are doing.
  it("overlapping requests of two companies never mix", async () => {
    const ids = [userA, userB];
    const seen = (org: string, own: string) => orgContext.run(org, () => Promise.all([
      prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true } }).then((r) => r.map((u) => u.id)),
      prisma.user.findUnique({ where: { id: userA }, select: { id: true } }).then((u) => (u ? [u.id] : [])).then((r) => (own === userA ? r : [...r, own])),
      prisma.user.findUnique({ where: { id: userB }, select: { id: true } }).then((u) => (u ? [u.id] : [])).then((r) => (own === userB ? r : [...r, own])),
      prisma.$transaction(async (tx) => { await tx.$queryRaw`SELECT pg_sleep(0.01)::text`; return (await tx.user.findMany({ where: { id: { in: ids } } })).map((u) => u.id); }),
      prisma.$transaction([prisma.user.findMany({ where: { id: { in: ids } } }), prisma.user.count({ where: { id: { in: ids } } })]).then(([r, n]) => { expect(n).toBe(1); return r.map((u) => u.id); }),
      prisma.$queryRaw<{ id: string }[]>`SELECT id FROM "User" WHERE id IN (${userA}, ${userB})`.then((r) => r.map((u) => u.id)),
    ]));
    const runs = await Promise.all(Array.from({ length: 30 }, (_, i) => (i % 2 ? seen(orgA, userA) : seen(orgB, userB))));
    runs.forEach((r, i) => expect(r).toEqual(Array(6).fill([i % 2 ? userA : userB])));
  });

  it("a request without a company does not inherit one from a request running at the same time", async () => {
    const [, all] = await Promise.all([
      orgContext.run(orgA, () => prisma.$transaction((tx) => tx.$queryRaw`SELECT pg_sleep(0.05)::text`)),
      orgContext.run(undefined as unknown as string, async () => await prisma.user.count({ where: { id: { in: [userA, userB] } } })),
    ]);
    expect(all).toBe(2);
  });
});
