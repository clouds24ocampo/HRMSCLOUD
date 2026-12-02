"use server";

import { userMessage } from "@/lib/user-error";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { getMyEmployee } from "@/lib/employees";
import { can } from "@/lib/permissions";
import {
approveDtrBySupervisor,
approveDtrByUpline,
rejectDtrApproval,
} from "@/lib/dtr-approval";
import { audit } from "@/lib/audit";

export async function approveSupervisorDtrAction(
  subordinateId: string,
  dayKey: string,
  notes?: string
) {
  const me = await requireUser("/schedule");
  const mine = await getMyEmployee(me);
  const hr = can(me, "dtr.correct");

  try {
    const result = await approveDtrBySupervisor({
      organizationId: me.organizationId,
      actorEmployeeId: mine.id,
      subordinateId,
      dayKey,
      notes,
      isHr: hr,
    });

    await audit(
      me.id,
      "dtr.supervisor_approved",
      "DtrApproval",
      result.id,
      { subordinateId, dayKey },
      me.organizationId
    );

    revalidatePath("/schedule");
    revalidatePath("/dtr");
    return { ok: true, status: result.status };
  } catch (e: unknown) {
    return { error: userMessage(e, "Failed to approve DTR.") };
  }
}

export async function approveUplineDtrAction(
  subordinateId: string,
  dayKey: string,
  notes?: string
) {
  const me = await requireUser("/schedule");
  const mine = await getMyEmployee(me);
  const hr = can(me, "dtr.correct");

  try {
    const result = await approveDtrByUpline({
      organizationId: me.organizationId,
      actorEmployeeId: mine.id,
      subordinateId,
      dayKey,
      notes,
      isHr: hr,
    });

    await audit(
      me.id,
      "dtr.upline_endorsed",
      "DtrApproval",
      result.id,
      { subordinateId, dayKey },
      me.organizationId
    );

    revalidatePath("/schedule");
    revalidatePath("/dtr");
    return { ok: true, status: result.status };
  } catch (e: unknown) {
    return { error: userMessage(e, "Failed to endorse DTR.") };
  }
}

export async function rejectDtrAction(
  subordinateId: string,
  dayKey: string,
  notes: string
) {
  const me = await requireUser("/schedule");
  const mine = await getMyEmployee(me);
  const hr = can(me, "dtr.correct");

  if (!notes?.trim()) {
    return { error: "Please provide a reason or correction instructions for rejecting this DTR." };
  }

  try {
    const result = await rejectDtrApproval({
      organizationId: me.organizationId,
      actorEmployeeId: mine.id,
      subordinateId,
      dayKey,
      notes: notes.trim(),
      isHr: hr,
    });

    await audit(
      me.id,
      "dtr.rejected",
      "DtrApproval",
      result.id,
      { subordinateId, dayKey, reason: notes },
      me.organizationId
    );

    revalidatePath("/schedule");
    revalidatePath("/dtr");
    return { ok: true, status: result.status };
  } catch (e: unknown) {
    return { error: userMessage(e, "Failed to reject DTR.") };
  }
}
