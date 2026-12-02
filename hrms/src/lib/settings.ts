import { prisma } from "@/lib/prisma";
import { DEFAULT_LEAVE_TYPES, shiftPresetFor } from "@/lib/defaults";

// Work settings for an organization. The first call creates them, plus industry-based starter shifts and leave types.
export async function getOrgSettings(organizationId: string) {
  const found = await prisma.orgSettings.findUnique({ where: { organizationId } });
  if (found) return found;

  const org = await prisma.organization.findUniqueOrThrow({ where: { id: organizationId }, select: { categoryKey: true } });
  return prisma.$transaction(async (tx) => {
    // A new company's first page asks for its settings from several places at once. One at a time: the others wait here,
    // then find what the first one created (an upsert alone is not safe against this: both try to create and one crashes the page).
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`org-settings:${organizationId}`}))`;
    const existing = await tx.orgSettings.findUnique({ where: { organizationId } });
    if (existing) return existing;
    const settings = await tx.orgSettings.create({ data: { organizationId } });
    if ((await tx.shiftTemplate.count({ where: { organizationId } })) === 0) {
      await tx.shiftTemplate.createMany({ data: shiftPresetFor(org.categoryKey).map((s) => ({ ...s, organizationId })) });
    }
    if ((await tx.leaveType.count({ where: { organizationId } })) === 0) {
      await tx.leaveType.createMany({ data: DEFAULT_LEAVE_TYPES.map((l) => ({ ...l, organizationId })) });
    }
    return settings;
  });
}
