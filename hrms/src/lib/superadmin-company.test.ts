import { describe, it, expect } from "vitest";
import { prisma } from "@/lib/prisma";
import { idCardFor } from "@/lib/id-card";
import { tooManyAttempts, clearAttempts } from "@/lib/rate-limit";

// These checks look at the real company set up on a developer's machine. A fresh database (CI) has no such company, so they skip there.
const hasCompany = !!(await prisma.user.findFirst({ where: { username: "superadmin001", organization: { name: { contains: "Quantum Cloud", mode: "insensitive" } } }, select: { id: true } }));

describe.skipIf(!hasCompany)("SuperAdmin as Company Identity & Logo Sync", () => {
  it("has superadmin001 configured as the primary Super Admin user", async () => {
    const superAdmin = await prisma.user.findFirst({
      where: {
        role: { key: "SUPER_ADMIN" },
        organization: { name: { contains: "Quantum Cloud", mode: "insensitive" } },
      },
      include: { employee: true, role: true, organization: true },
    });

    expect(superAdmin).not.toBeNull();
    expect(superAdmin?.username).toBe("superadmin001");
    expect(superAdmin?.role.key).toBe("SUPER_ADMIN");
    expect(superAdmin?.employee).toBeDefined();
    expect(superAdmin?.employee?.employeeNo).toBe("EMP-0001");
  });

  it("synchronizes the Super Admin picture with the Company Logo", async () => {
    const org = await prisma.organization.findFirst({
      where: { name: { contains: "Quantum Cloud", mode: "insensitive" } },
      include: { idCard: true },
    });
    expect(org).not.toBeNull();
    if (!org) return;

    const superAdmin = await prisma.user.findFirst({
      where: { organizationId: org.id, role: { key: "SUPER_ADMIN" } },
      include: { employee: true },
    });
    expect(superAdmin).not.toBeNull();
    if (!superAdmin?.employee) return;

    // Verify idCardSettings logoKey matches the Super Admin's photoKey
    const idSettings = await prisma.idCardSettings.findUnique({
      where: { organizationId: org.id },
    });
    expect(idSettings?.logoKey).toBe(superAdmin.employee.photoKey);

    // Verify idCardFor resolves logoUrl correctly
    const card = await idCardFor(org.id, superAdmin.employee.id);
    expect(card).not.toBeNull();
    expect(card?.logoUrl).toBeTruthy();
    expect(card?.logoUrl).toContain("/id/logo");
    expect(card?.position).toBeTruthy();
  });
});

describe("login rate limit", () => {
  it("enforces rate limiting security on login attempts", () => {
    const testKey = "test-security-attacker@example.com";
    clearAttempts(testKey);

    // First 5 attempts should not be limited
    for (let i = 0; i < 5; i++) {
      expect(tooManyAttempts(testKey, 5, 60_000)).toBe(false);
    }

    // 6th attempt must be blocked
    expect(tooManyAttempts(testKey, 5, 60_000)).toBe(true);

    clearAttempts(testKey);
    expect(tooManyAttempts(testKey, 5, 60_000)).toBe(false);
  });
});
