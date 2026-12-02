"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { audit } from "@/lib/audit";

/**
 * Sends an instant live GPS check-in request notification to an employee (e.g., field staff or staff on trip).
 * Strictly limited to Super Admin and users explicitly granted `location.track`.
 */
export async function requestEmployeeLocationPingAction(
  employeeId: string,
  reason?: string
): Promise<{ ok?: string; error?: string }> {
  const me = await requireUser("/location");
  if (!can(me, "location.track")) {
    return { error: "Access Denied: Only Super Admin or users granted GPS location tracking access can request a check-in." };
  }

  const target = await prisma.employee.findFirst({
    where: { id: employeeId, organizationId: me.organizationId, status: { not: "SEPARATED" } },
    select: { id: true, userId: true, firstName: true, lastName: true },
  });
  if (!target) return { error: "Employee not found." };
  if (!target.userId) return { error: `${target.firstName} ${target.lastName} does not have an active sign-in account.` };

  const note = (reason ?? "").trim().slice(0, 140);
  await prisma.notification.create({
    data: {
      organizationId: me.organizationId,
      userId: target.userId,
      title: note
        ? `📍 Live GPS Check-In Requested: ${note} — Tap to share your current location`
        : "📍 Live GPS Check-In Requested — Tap here to share your current field / trip location",
      href: "/dtr?checkin=1",
    },
  });

  await audit(
    me.id,
    "location.ping_requested",
    "Employee",
    target.id,
    { reason: note || "Routine field/trip location check-in" },
    me.organizationId
  );

  revalidatePath("/location");
  return { ok: `Live GPS check-in request sent to ${target.firstName} ${target.lastName}.` };
}
