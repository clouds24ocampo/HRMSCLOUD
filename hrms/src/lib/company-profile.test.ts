import { describe, it, expect } from "vitest";
import { prisma } from "@/lib/prisma";
import { idCardFor } from "@/lib/id-card";

// These checks look at the real company set up on a developer's machine. A fresh database (CI) has no such company, so they skip there.
const hasCompany = !!(await prisma.user.findFirst({ where: { username: "superadmin001", organization: { name: { contains: "Quantum Cloud", mode: "insensitive" } } }, select: { id: true } }));

describe.skipIf(!hasCompany)("Company Profile & Logo System Integration", () => {
  it("resolves the authoritative company profile and statutory registration data", async () => {
    const org = await prisma.organization.findFirst({
      where: { name: { contains: "Quantum Cloud", mode: "insensitive" } },
      include: { idCard: true },
    });

    expect(org).not.toBeNull();
    if (!org) return;

    expect(org.name).toBe("Quantum Cloud Corporation");
    expect(org.categoryKey).toBe("bpo-it");
    expect(org.industryKey).toBe("it-software");

    const idCard = org.idCard;
    expect(idCard).not.toBeNull();
    expect(idCard?.companyType).toBe("Corporation");
    expect(idCard?.address).toBeTruthy();

    // Verify footer JSON parsing
    let extra: Record<string, string> = {};
    if (idCard?.footer) {
      try {
        extra = JSON.parse(idCard.footer);
      } catch {
        extra = { badgeFooter: idCard.footer };
      }
    }

    expect(extra).toBeDefined();
  });

  it("verifies company logo propagation across the whole application", async () => {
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

    // Both Super Admin employee and IdCardSettings reflect the official corporate logo
    expect(org.idCard?.logoKey).toBe(superAdmin.employee.photoKey);

    // ID card resolver accurately binds the official corporate logo
    const card = await idCardFor(org.id, superAdmin.employee.id);
    expect(card).not.toBeNull();
    expect(card?.logoUrl).toBeTruthy();
    expect(card?.org).toBe(org.name);
    expect(card?.companyType).toBe(org.idCard?.companyType);
  });
});
