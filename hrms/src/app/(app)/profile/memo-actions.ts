"use server";

import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { getMyEmployee } from "@/lib/employees";
import { can } from "@/lib/permissions";
import { audit } from "@/lib/audit";
import { isHigherUpline, isUplineSupervisor, uplineChain } from "@/lib/scope";
import { verifyLegalSignatureSubmission } from "@/lib/legal-signature";
import {
  addCalendarDays,
  decodeDecisionEnvelope,
  decodeMemoEnvelope,
  encodeDecisionEnvelope,
  encodeMemoEnvelope,
  encodeRecipientResponse,
  generateMemoReferenceNo,
  MEMO_TYPE_META,
  PROGRESSIVE_SANCTIONS,
  type MemoDocumentType,
  type ProgressiveSanctionKey,
} from "@/lib/disciplinary-envelope";
import { DisciplinaryCategory } from "@/generated/prisma/client";
import type { FormState } from "@/app/login/actions";

const VALID_DOC_TYPES: readonly MemoDocumentType[] = [
  "COACHING_MEMO",
  "NTE_SHOW_CAUSE",
  "HEARING_NOTICE",
  "NOTICE_OF_DECISION",
  "GENERAL_MEMO",
];

// What a signature is sealed over: the words themselves, so a later edit of the memo cannot pass as what was signed.
const sealOf = (...parts: (string | null)[]) => createHash("sha256").update(JSON.stringify(parts)).digest("hex");
const tooLong = (limits: [string, string | null, number][]) => limits.find(([, v, max]) => (v ?? "").length > max)?.[0];

const VALID_SANCTIONS = Object.keys(PROGRESSIVE_SANCTIONS) as ProgressiveSanctionKey[];

function revalidateMemoRoutes(employeeId?: string) {
  revalidatePath("/profile");
  revalidatePath("/schedule");
  revalidatePath("/dtr");
  revalidatePath("/", "layout");
  if (employeeId) revalidatePath(`/employees/${employeeId}`);
}

/**
 * Issues a Coaching Memo (for subordinates OR managers), Notice to Explain (NTE / Show-Cause),
 * Administrative Hearing Notice, Notice of Decision / Disciplinary Memo, or Official HR Memo,
 * authenticated with the Issuer's legally binding R.A. 8792 electronic signature.
 */
export async function issueHrMemoAction(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireUser("/profile");
  const mine = await getMyEmployee(me);
  const isHr = me.role.key === "SUPER_ADMIN" || can(me, "discipline.manage");

  const targetEmployeeId = String(form.get("targetEmployeeId") ?? "").trim();
  const docTypeRaw = String(form.get("docType") ?? "COACHING_MEMO").trim() as MemoDocumentType;
  const incidentDate = String(form.get("incidentDate") ?? "").trim();
  const categoryRaw = String(form.get("category") ?? "POLICY_VIOLATION").trim() as DisciplinaryCategory;
  const title = String(form.get("title") ?? "").trim();
  const body = String(form.get("body") ?? "").trim();
  const policyCited = String(form.get("policyCited") ?? "").trim() || null;
  const coachingActionPlan = String(form.get("coachingActionPlan") ?? "").trim() || null;
  const followUpDate = String(form.get("followUpDate") ?? "").trim() || null;
  const hearingSchedule = String(form.get("hearingSchedule") ?? "").trim() || null;
  const sanctionKeyRaw = String(form.get("sanctionKey") ?? "COACHING_DEVELOPMENT").trim() as ProgressiveSanctionKey;
  const customSanction = String(form.get("proposedSanction") ?? "").trim();
  const responseDeadlineRaw = String(form.get("responseDeadline") ?? "").trim();

  if (!targetEmployeeId) return { error: "Select the employee or manager receiving this memo." };
  if (!VALID_DOC_TYPES.includes(docTypeRaw)) return { error: "Select a valid HR document / memo type." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(incidentDate)) return { error: "Select a valid incident or memo date." };
  if (!Object.values(DisciplinaryCategory).includes(categoryRaw)) return { error: "Select a valid category." };
  if (title.length < 4 || title.length > 160) return { error: "Enter a clear subject/title (4 to 160 characters)." };
  if (body.length < 15) return { error: "Enter the full memo details (at least 15 characters)." };
  const long = tooLong([["The memo details", body, 10_000], ["The policy cited", policyCited, 300], ["The coaching plan", coachingActionPlan, 5_000], ["The hearing schedule", hearingSchedule, 200], ["The sanction", customSanction, 160]]);
  if (long) return { error: `${long} is too long.` };

  const sanctionKey: ProgressiveSanctionKey = VALID_SANCTIONS.includes(sanctionKeyRaw)
    ? sanctionKeyRaw
    : "COACHING_DEVELOPMENT";

  // Verify hierarchy authorization: upline supervisor (can coach/discipline both subordinates & managers under them) or HR/Super Admin
  const orgEmployees = await prisma.employee.findMany({
    where: { organizationId: me.organizationId },
    select: {
      id: true,
      userId: true,
      managerId: true,
      employeeNo: true,
      firstName: true,
      lastName: true,
      position: { select: { title: true, level: true } },
    },
  });

  const target = orgEmployees.find((e) => e.id === targetEmployeeId);
  const issuer = orgEmployees.find((e) => e.id === mine.id);
  if (!target || !issuer) return { error: "Employee record not found in your organization." };
  if (target.id === issuer.id) return { error: "You cannot issue a memo or disciplinary notice to yourself." };

  const isSupervisor = isUplineSupervisor(orgEmployees, target.id, issuer.id);
  if (!isSupervisor && !isHr) {
    return {
      error: "Only a supervisor/manager in this person's reporting chain or HR can issue a memo or disciplinary notice.",
    };
  }

  // Enforce DOLE D.O. 147-15 minimum 5-calendar-day response window for NTEs
  const minNteDeadline = addCalendarDays(incidentDate, 5);
  const responseDeadline =
    docTypeRaw === "NTE_SHOW_CAUSE"
      ? responseDeadlineRaw && responseDeadlineRaw >= minNteDeadline
        ? responseDeadlineRaw
        : minNteDeadline
      : responseDeadlineRaw || null;

  const referenceNo = generateMemoReferenceNo(docTypeRaw, incidentDate);

  // Verify Issuer's R.A. 8792 Legal E-Signature
  const verified = await verifyLegalSignatureSubmission(me.id, form, {
    documentRef: `hr-memo:${referenceNo}:${target.id}`,
    contentHash: sealOf(title, body, policyCited, coachingActionPlan, hearingSchedule, sanctionKey, customSanction, responseDeadline),
    signerEmployeeNo: issuer.employeeNo,
    signerTitle: issuer.position?.title ?? me.role.name,
  });
  if ("error" in verified) return { error: verified.error };

  const isTargetManager =
    target.position?.level === "TEAM_LEAD" ||
    target.position?.level === "MANAGER" ||
    target.position?.level === "ASSISTANT_HEAD" ||
    target.position?.level === "DEPT_HEAD" ||
    target.position?.level === "EXECUTIVE";

  const encodedDescription = encodeMemoEnvelope({
    v: 1,
    docType: docTypeRaw,
    referenceNo,
    body,
    policyCited,
    responseDeadline,
    coachingActionPlan,
    followUpDate: followUpDate && /^\d{4}-\d{2}-\d{2}$/.test(followUpDate) ? followUpDate : null,
    hearingSchedule,
    sanctionKey,
    targetAudience: isTargetManager ? "MANAGER" : "SUBORDINATE",
    issuerSignature: verified.record,
  });

  const issuerUpline = uplineChain(orgEmployees, issuer.id);
  const higherUplineId = issuerUpline[0] || null;

  // Coaching Memos & Official General Memos serve directly so constructive coaching isn't blocked.
  // Formal Disciplinary NTEs / Decisions issued by non-HR mid-level supervisors route to their higher upline for endorsement;
  // when issued by HR/Super Admin or top executive (no higher upline), they are served immediately.
  const needsUplineEndorsement =
    !isHr &&
    !!higherUplineId &&
    (docTypeRaw === "NTE_SHOW_CAUSE" || docTypeRaw === "NOTICE_OF_DECISION" || docTypeRaw === "HEARING_NOTICE");

  const proposedSanctionLabel =
    customSanction || PROGRESSIVE_SANCTIONS[sanctionKey].label;

  const created = await prisma.disciplinaryAction.create({
    data: {
      organizationId: me.organizationId,
      employeeId: target.id,
      issuerId: issuer.id,
      uplineApproverId: higherUplineId,
      incidentDate,
      category: categoryRaw,
      title,
      description: encodedDescription,
      proposedSanction: proposedSanctionLabel,
      status: needsUplineEndorsement ? "PENDING_UPLINE_APPROVAL" : "SERVED",
    },
  });

  const meta = MEMO_TYPE_META[docTypeRaw];

  // Notify recipient if served immediately, or notify higher upline for endorsement
  if (!needsUplineEndorsement && target.userId) {
    await prisma.notification.create({
      data: {
        organizationId: me.organizationId,
        userId: target.userId,
        title: `${meta.shortLabel} (${referenceNo}): ${title}`,
        href: "/profile?tab=memos",
      },
    });
  } else if (needsUplineEndorsement && higherUplineId) {
    const uplineEmp = orgEmployees.find((e) => e.id === higherUplineId);
    if (uplineEmp?.userId) {
      await prisma.notification.create({
        data: {
          organizationId: me.organizationId,
          userId: uplineEmp.userId,
          title: `Endorsement needed: ${meta.shortLabel} for ${target.firstName} ${target.lastName}`,
          href: "/profile?tab=memos",
        },
      });
    }
  }

  await audit(
    me.id,
    "hr_memo.issued",
    "DisciplinaryAction",
    created.id,
    {
      referenceNo,
      docType: docTypeRaw,
      targetEmployeeId: target.id,
      sanctionKey,
      status: created.status,
      consentVersion: verified.record.consentVersion,
      issuerSealHash: verified.record.sealHash,
    },
    me.organizationId
  );

  revalidateMemoRoutes(target.id);
  return {
    ok: needsUplineEndorsement
      ? `${meta.shortLabel} (${referenceNo}) legally signed and routed to your higher upline for endorsement.`
      : `${meta.shortLabel} (${referenceNo}) legally signed and served to ${target.firstName} ${target.lastName}.`,
  };
}

/**
 * Higher upline supervisor or HR reviews and endorses (or rejects) a pending disciplinary notice,
 * authenticating the decision with their R.A. 8792 legal signature.
 */
export async function endorseHrMemoAction(actionId: string, _: FormState, form: FormData): Promise<FormState> {
  const me = await requireUser("/profile");
  const mine = await getMyEmployee(me);
  const isHr = me.role.key === "SUPER_ADMIN" || can(me, "discipline.manage");

  const decision = String(form.get("decision") ?? "APPROVE");
  const approved = decision === "APPROVE";
  const notes = String(form.get("notes") ?? "").trim().slice(0, 1_000);

  const existing = await prisma.disciplinaryAction.findFirst({
    where: { id: actionId, organizationId: me.organizationId },
    include: { employee: { select: { id: true, userId: true, firstName: true, lastName: true } } },
  });
  if (!existing) return { error: "Memo / disciplinary record not found." };
  if (existing.status !== "PENDING_UPLINE_APPROVAL") return { error: "This notice is no longer waiting for endorsement." };
  if (mine.id === existing.employeeId) return { error: "You cannot endorse a notice issued to yourself." };
  if (mine.id === existing.issuerId) return { error: "A higher supervisor or HR (not the issuer) must endorse this notice." };

  const orgEmployees = await prisma.employee.findMany({
    where: { organizationId: me.organizationId },
    select: { id: true, managerId: true, employeeNo: true, position: { select: { title: true } } },
  });
  const isHigher =
    existing.uplineApproverId === mine.id ||
    isHigherUpline(orgEmployees, existing.employeeId, mine.id) ||
    isHr;
  if (!isHigher) return { error: "Only the assigned higher supervisor or HR can endorse this notice." };

  const actorEmp = orgEmployees.find((e) => e.id === mine.id);
  const verified = await verifyLegalSignatureSubmission(me.id, form, {
    documentRef: `hr-memo-endorse:${existing.id}:${approved ? "SERVED" : "REJECTED"}`,
    signerEmployeeNo: actorEmp?.employeeNo ?? null,
    signerTitle: actorEmp?.position?.title ?? me.role.name,
  });
  if ("error" in verified) return { error: verified.error };

  const prevDecision = decodeDecisionEnvelope(existing.uplineNotes) ?? { v: 1 as const };
  const encodedNotes = encodeDecisionEnvelope({
    ...prevDecision,
    v: 1,
    uplineNotes: notes || (approved ? "Endorsed and approved for service under DOLE due process." : "Returned / rejected by higher supervisor."),
  });

  await prisma.disciplinaryAction.update({
    where: { id: existing.id },
    data: {
      status: approved ? "SERVED" : "REJECTED_BY_UPLINE",
      uplineNotes: encodedNotes,
      uplineDecidedAt: new Date(),
    },
  });

  if (approved && existing.employee.userId) {
    const parsedMemo = decodeMemoEnvelope(existing.description, existing.title, existing.proposedSanction);
    await prisma.notification.create({
      data: {
        organizationId: me.organizationId,
        userId: existing.employee.userId,
        title: `Action Required — ${MEMO_TYPE_META[parsedMemo.docType].shortLabel}: ${existing.title}`,
        href: "/profile?tab=memos",
      },
    });
  }

  await audit(
    me.id,
    approved ? "hr_memo.upline_endorsed" : "hr_memo.upline_rejected",
    "DisciplinaryAction",
    existing.id,
    { approved, notes, sealHash: verified.record.sealHash },
    me.organizationId
  );

  revalidateMemoRoutes(existing.employeeId);
  return {
    ok: approved
      ? `Endorsed with your legal signature and served to ${existing.employee.firstName} ${existing.employee.lastName}.`
      : "Notice rejected and closed with your legal signature.",
  };
}

/**
 * Recipient (subordinate or manager) submits their written explanation / coaching commitment
 * and affixes their legally binding R.A. 8792 electronic signature.
 */
export async function signAndRespondMemoAction(actionId: string, _: FormState, form: FormData): Promise<FormState> {
  const me = await requireUser("/profile");
  const mine = await getMyEmployee(me);

  const existing = await prisma.disciplinaryAction.findFirst({
    where: { id: actionId, organizationId: me.organizationId, employeeId: mine.id },
    include: {
      issuer: { select: { userId: true } },
      employee: { select: { employeeNo: true, firstName: true, lastName: true, position: { select: { title: true } } } },
    },
  });
  if (!existing) return { error: "Memo or disciplinary record not found." };
  if (existing.status !== "SERVED" && existing.status !== "APPROVED_BY_UPLINE") {
    return { error: "This record is not open for response or signature." };
  }

  const parsedMemo = decodeMemoEnvelope(existing.description, existing.title, existing.proposedSanction);
  const responseText = String(form.get("responseText") ?? "").trim();
  const commitmentNote = String(form.get("commitmentNote") ?? "").trim() || null;

  if (responseText.length > 10_000 || (commitmentNote ?? "").length > 2_000) return { error: "Your answer is too long. Keep it under 10,000 characters." };
  if (parsedMemo.docType === "NTE_SHOW_CAUSE" && responseText.length < 10) {
    return { error: "Please write your complete explanation (at least 10 characters) for this Notice to Explain." };
  }

  const verified = await verifyLegalSignatureSubmission(me.id, form, {
    documentRef: `hr-memo-sign:${existing.id}:${parsedMemo.referenceNo}`,
    contentHash: sealOf(existing.description, responseText, commitmentNote),
    signerEmployeeNo: existing.employee.employeeNo,
    signerTitle: existing.employee.position?.title ?? me.role.name,
  });
  if ("error" in verified) return { error: verified.error };

  const encodedResponse = encodeRecipientResponse({
    v: 1,
    responseText: responseText || "Received, read in full, and formally acknowledged.",
    commitmentNote,
    recipientSignature: verified.record,
  });

  await prisma.disciplinaryAction.update({
    where: { id: existing.id },
    data: {
      employeeExplanation: encodedResponse,
      employeeRespondedAt: new Date(),
      status: "RESOLVED",
    },
  });

  if (existing.issuer.userId) {
    await prisma.notification.create({
      data: {
        organizationId: me.organizationId,
        userId: existing.issuer.userId,
        title: `${existing.employee.firstName} ${existing.employee.lastName} legally signed ${MEMO_TYPE_META[parsedMemo.docType].shortLabel} (${parsedMemo.referenceNo})`,
        href: "/profile?tab=memos",
      },
    });
  }

  await audit(
    me.id,
    "hr_memo.recipient_signed",
    "DisciplinaryAction",
    existing.id,
    {
      referenceNo: parsedMemo.referenceNo,
      docType: parsedMemo.docType,
      consentVersion: verified.record.consentVersion,
      sealHash: verified.record.sealHash,
    },
    me.organizationId
  );

  revalidateMemoRoutes(mine.id);
  return {
    ok:
      parsedMemo.docType === "NTE_SHOW_CAUSE"
        ? "Your written explanation and R.A. 8792 legal signature have been formally recorded."
        : "Your acknowledgment and R.A. 8792 legal signature have been permanently recorded.",
  };
}

/**
 * Issues a formal Notice of Decision (DOLE Second Written Notice) with final Progressive Discipline
 * sanction and legal e-signature on an existing NTE / disciplinary case.
 */
export async function issueDecisionOnMemoAction(actionId: string, _: FormState, form: FormData): Promise<FormState> {
  const me = await requireUser("/profile");
  const mine = await getMyEmployee(me);
  const isHr = me.role.key === "SUPER_ADMIN" || can(me, "discipline.manage");

  const existing = await prisma.disciplinaryAction.findFirst({
    where: { id: actionId, organizationId: me.organizationId },
    include: { employee: { select: { id: true, userId: true, firstName: true, lastName: true } } },
  });
  if (!existing) return { error: "Case record not found." };
  if (existing.employeeId === mine.id) return { error: "You cannot issue a Notice of Decision on your own case." };
  // Not before the notice was endorsed and served, and only once: a second decision would replace the first and keep the old receipt signature on it.
  if (existing.status === "PENDING_UPLINE_APPROVAL" || existing.status === "REJECTED_BY_UPLINE") return { error: "This notice has not been endorsed and served, so no decision can be issued yet." };
  if (decodeDecisionEnvelope(existing.uplineNotes)?.decisionIssuedAt) return { error: "A Notice of Decision was already issued on this case." };

  const orgEmployees = await prisma.employee.findMany({
    where: { organizationId: me.organizationId },
    select: { id: true, managerId: true, employeeNo: true, firstName: true, lastName: true, position: { select: { title: true } } },
  });
  const canDecide = isHr || isUplineSupervisor(orgEmployees, existing.employeeId, mine.id);
  if (!canDecide) return { error: "Only HR or an upline supervisor can issue a Notice of Decision." };

  const finalSanctionKeyRaw = String(form.get("finalSanctionKey") ?? "FIRST_WRITTEN_WARNING").trim() as ProgressiveSanctionKey;
  const finalSanctionKey: ProgressiveSanctionKey = VALID_SANCTIONS.includes(finalSanctionKeyRaw)
    ? finalSanctionKeyRaw
    : "FIRST_WRITTEN_WARNING";
  const customSanctionText = String(form.get("customSanctionLabel") ?? "").trim();
  const decisionRationale = String(form.get("decisionRationale") ?? "").trim();
  const effectiveDate = String(form.get("effectiveDate") ?? "").trim();

  if (decisionRationale.length > 10_000 || customSanctionText.length > 160) return { error: "The decision text is too long." };
  if (decisionRationale.length < 15) {
    return { error: "Enter the formal findings and decision rationale (at least 15 characters)." };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(effectiveDate)) {
    return { error: "Choose the effective date of the decision." };
  }

  const actorEmp = orgEmployees.find((e) => e.id === mine.id);
  const verified = await verifyLegalSignatureSubmission(me.id, form, {
    documentRef: `hr-decision:${existing.id}:${finalSanctionKey}:${effectiveDate}`,
    contentHash: sealOf(existing.description, decisionRationale, finalSanctionKey, customSanctionText, effectiveDate),
    signerEmployeeNo: actorEmp?.employeeNo ?? null,
    signerTitle: actorEmp?.position?.title ?? me.role.name,
  });
  if ("error" in verified) return { error: verified.error };

  const prevDec = decodeDecisionEnvelope(existing.uplineNotes) ?? { v: 1 as const };
  const finalSanctionLabel = customSanctionText || PROGRESSIVE_SANCTIONS[finalSanctionKey].label;

  const updatedDecision = encodeDecisionEnvelope({
    ...prevDec,
    v: 1,
    decisionIssuedAt: new Date().toISOString(),
    finalSanctionKey,
    finalSanctionLabel,
    decisionRationale,
    effectiveDate,
    decisionIssuerName: actorEmp ? `${actorEmp.firstName} ${actorEmp.lastName}` : me.name,
    decisionSignature: verified.record,
  });

  await prisma.disciplinaryAction.update({
    where: { id: existing.id },
    data: {
      proposedSanction: finalSanctionLabel,
      uplineNotes: updatedDecision,
      uplineDecidedAt: new Date(),
      status: "RESOLVED",
    },
  });

  if (existing.employee.userId) {
    await prisma.notification.create({
      data: {
        organizationId: me.organizationId,
        userId: existing.employee.userId,
        title: `Notice of Decision Issued: ${finalSanctionLabel} — Please review and sign receipt`,
        href: "/profile?tab=memos",
      },
    });
  }

  await audit(
    me.id,
    "hr_memo.decision_issued",
    "DisciplinaryAction",
    existing.id,
    { finalSanctionKey, finalSanctionLabel, effectiveDate, sealHash: verified.record.sealHash },
    me.organizationId
  );

  revalidateMemoRoutes(existing.employeeId);
  return { ok: `Notice of Decision (${finalSanctionLabel}) legally signed and issued to ${existing.employee.firstName} ${existing.employee.lastName}.` };
}

/**
 * Recipient signs receipt & acknowledgment of a Notice of Decision (DOLE Second Written Notice proof of service).
 */
export async function acknowledgeDecisionOnMemoAction(actionId: string, _: FormState, form: FormData): Promise<FormState> {
  const me = await requireUser("/profile");
  const mine = await getMyEmployee(me);

  const existing = await prisma.disciplinaryAction.findFirst({
    where: { id: actionId, organizationId: me.organizationId, employeeId: mine.id },
    include: {
      employee: { select: { employeeNo: true, position: { select: { title: true } } } },
    },
  });
  if (!existing) return { error: "Decision record not found." };

  const dec = decodeDecisionEnvelope(existing.uplineNotes);
  if (!dec?.decisionIssuedAt) return { error: "No Notice of Decision has been issued on this case yet." };
  if (dec.decisionRecipientSignature) return { error: "You have already signed receipt of this Notice of Decision." };

  const verified = await verifyLegalSignatureSubmission(me.id, form, {
    documentRef: `hr-decision-receipt:${existing.id}`,
    signerEmployeeNo: existing.employee.employeeNo,
    signerTitle: existing.employee.position?.title ?? me.role.name,
  });
  if ("error" in verified) return { error: verified.error };

  const updated = encodeDecisionEnvelope({
    ...dec,
    v: 1,
    decisionAcknowledgedAt: new Date().toISOString(),
    decisionRecipientSignature: verified.record,
  });

  await prisma.disciplinaryAction.update({
    where: { id: existing.id },
    data: { uplineNotes: updated },
  });

  await audit(
    me.id,
    "hr_memo.decision_acknowledged",
    "DisciplinaryAction",
    existing.id,
    { sealHash: verified.record.sealHash, consentVersion: verified.record.consentVersion },
    me.organizationId
  );

  revalidateMemoRoutes(mine.id);
  return { ok: "Receipt of Notice of Decision has been legally signed and recorded under R.A. 8792." };
}
