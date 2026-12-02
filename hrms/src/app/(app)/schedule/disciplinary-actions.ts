"use server";

import { userMessage } from "@/lib/user-error";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { getMyEmployee } from "@/lib/employees";
import { can } from "@/lib/permissions";
import {
issueDisciplinaryAction,
decideDisciplinaryByUpline,
submitDisciplinaryExplanation,
} from "@/lib/disciplinary";
import { DisciplinaryCategory } from "@/generated/prisma/client";
import { audit } from "@/lib/audit";

export async function createDisciplinaryNoticeAction(formData: FormData) {
  const me = await requireUser("/schedule");
  const mine = await getMyEmployee(me);
  const hr = can(me, "discipline.manage");

  const targetEmployeeId = String(formData.get("targetEmployeeId") || "").trim();
  const incidentDate = String(formData.get("incidentDate") || "").trim();
  const category = String(formData.get("category") || "") as DisciplinaryCategory;
  const title = String(formData.get("title") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const proposedSanction = String(formData.get("proposedSanction") || "").trim();

  if (!targetEmployeeId || !/^\d{4}-\d{2}-\d{2}$/.test(incidentDate) || !Object.values(DisciplinaryCategory).includes(category) || !title || !description) {
    return { error: "Please fill out all required fields for the disciplinary notice." };
  }

  try {
    const record = await issueDisciplinaryAction({
      organizationId: me.organizationId,
      issuerEmployeeId: mine.id,
      targetEmployeeId,
      incidentDate,
      category,
      title,
      description,
      proposedSanction: proposedSanction || "Written Reprimand / Notice to Explain (NTE)",
      isHr: hr,
    });

    await audit(
      me.id,
      "disciplinary.notice_issued",
      "DisciplinaryAction",
      record.id,
      { targetEmployeeId, category, incidentDate },
      me.organizationId
    );

    revalidatePath("/schedule");
    revalidatePath("/dtr");
    return { ok: true, id: record.id, status: record.status };
  } catch (e: unknown) {
    return { error: userMessage(e, "Failed to issue disciplinary notice.") };
  }
}

export async function endorseDisciplinaryNoticeAction(
  actionId: string,
  approved: boolean,
  notes?: string
) {
  const me = await requireUser("/schedule");
  const mine = await getMyEmployee(me);
  const hr = can(me, "discipline.manage");

  try {
    const record = await decideDisciplinaryByUpline({
      organizationId: me.organizationId,
      actorEmployeeId: mine.id,
      actionId,
      approved,
      notes,
      isHr: hr,
    });

    await audit(
      me.id,
      approved ? "disciplinary.upline_endorsed" : "disciplinary.upline_rejected",
      "DisciplinaryAction",
      record.id,
      { approved, notes },
      me.organizationId
    );

    revalidatePath("/schedule");
    revalidatePath("/dtr");
    return { ok: true, status: record.status };
  } catch (e: unknown) {
    return { error: userMessage(e, "Failed to endorse disciplinary notice.") };
  }
}

export async function submitExplanationAction(actionId: string, explanation: string) {
  const me = await requireUser("/schedule");
  const mine = await getMyEmployee(me);

  if (!explanation?.trim()) {
    return { error: "Please provide your written explanation." };
  }

  try {
    const record = await submitDisciplinaryExplanation({
      organizationId: me.organizationId,
      employeeId: mine.id,
      actionId,
      explanation,
    });

    await audit(
      me.id,
      "disciplinary.explanation_submitted",
      "DisciplinaryAction",
      record.id,
      undefined,
      me.organizationId
    );

    revalidatePath("/schedule");
    revalidatePath("/dtr");
    return { ok: true, status: record.status };
  } catch (e: unknown) {
    return { error: userMessage(e, "Failed to submit explanation.") };
  }
}
