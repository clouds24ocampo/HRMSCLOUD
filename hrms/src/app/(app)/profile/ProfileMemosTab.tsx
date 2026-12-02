"use client";

import React, { useMemo, useRef, useState } from "react";
import { Badge, Card, EmptyState, inputClass } from "@/components/ui";
import { Alert } from "@/components/Fields";
import { useKeptForm } from "@/components/useKeptForm";
import { LegalConsentDisclosure, formatExactDateTime } from "@/components/DualPartySignoff";
import {
  LEGAL_ESIGN_CONSENT_TEXT,
  LEGAL_ESIGN_CONSENT_VERSION,
  type LegalSignatureRecord,
} from "@/lib/legal-signature-constants";
import {
  addCalendarDays,
  decodeDecisionEnvelope,
  decodeMemoEnvelope,
  decodeRecipientResponse,
  HR_MEMO_TEMPLATES,
  MEMO_TYPE_META,
  PROGRESSIVE_SANCTIONS,
  type MemoDocumentType,
  type ProgressiveSanctionKey,
} from "@/lib/disciplinary-envelope";
import {
  DISCIPLINARY_CATEGORY_LABEL,
  DISCIPLINARY_STATUS_LABEL,
  getDisciplinaryStage,
  type DisciplinaryRecord,
} from "@/lib/disciplinary-types";
import {
  acknowledgeDecisionOnMemoAction,
  endorseHrMemoAction,
  issueDecisionOnMemoAction,
  issueHrMemoAction,
  signAndRespondMemoAction,
} from "./memo-actions";
import type { FormState } from "@/app/login/actions";

export type ManageableRecipient = {
  id: string;
  employeeNo: string;
  name: string;
  positionTitle: string | null;
  positionLevel: string | null;
  departmentName: string | null;
  isManager: boolean;
};

type SubTabKey = "mine" | "team" | "issue" | "guide";

/**
 * Reusable R.A. 8792 Legal E-Signature Pad fields embedded directly inside any form.
 */
function LegalSignPadFields({
  idPrefix,
  defaultName,
  signerLabel = "Your full legal name",
  submitLabel,
  pending,
  state,
}: {
  idPrefix: string;
  defaultName: string;
  signerLabel?: string;
  submitLabel: string;
  pending: boolean;
  state: FormState;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const [hasDrawn, setHasDrawn] = useState(false);
  const [signatureData, setSignatureData] = useState("");
  const [fullName, setFullName] = useState(defaultName);
  const [agreed, setAgreed] = useState(false);

  const coords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = canvasRef.current;
    if (!c) return { x: 0, y: 0 };
    const r = c.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * c.width,
      y: ((e.clientY - r.top) / r.height) * c.height,
    };
  };

  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = canvasRef.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    c.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const p = coords(e);
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#0f172a";
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  };

  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const c = canvasRef.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    const p = coords(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    if (!hasDrawn) setHasDrawn(true);
  };

  const onUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore pointer release fallback
    }
    if (canvasRef.current) {
      setSignatureData(canvasRef.current.toDataURL("image/png"));
    }
  };

  const clear = () => {
    const c = canvasRef.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    setHasDrawn(false);
    setSignatureData("");
  };

  return (
    <div className="space-y-3 rounded-xl border border-line/80 bg-surface/80 p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={`${idPrefix}-name`} className="block text-xs font-semibold text-ink">
            {signerLabel} <span className="text-danger">*</span>
          </label>
          <input
            id={`${idPrefix}-name`}
            type="text"
            name="signedName"
            required
            minLength={3}
            maxLength={120}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="mt-1 w-full rounded-xl border border-line bg-bg px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor={`${idPrefix}-pw`} className="block text-xs font-semibold text-ink">
            Account Password (Non-Repudiation) <span className="text-danger">*</span>
          </label>
          <input
            id={`${idPrefix}-pw`}
            type="password"
            name="password"
            required
            autoComplete="current-password"
            placeholder="Enter your login password to verify identity"
            className="mt-1 w-full rounded-xl border border-line bg-bg px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none"
          />
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-ink">Draw your legal signature here</span>
          <button type="button" onClick={clear} className="text-xs font-medium text-muted hover:text-ink">
            Clear pad
          </button>
        </div>
        <div className="mt-1 overflow-hidden rounded-xl border-2 border-dashed border-line bg-white">
          <canvas
            ref={canvasRef}
            width={600}
            height={160}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerLeave={onUp}
            aria-label="Draw your legal signature"
            className="h-32 w-full touch-none cursor-crosshair bg-white"
          />
        </div>
        <input type="hidden" name="signature" value={signatureData} />
      </div>

      <LegalConsentDisclosure compact />

      <label className="flex items-start gap-2.5 text-xs text-ink/90 cursor-pointer">
        <input
          type="checkbox"
          name="agree"
          required
          checked={agreed}
          onChange={(e) => setAgreed(e.target.checked)}
          className="mt-0.5 h-4 w-4 rounded accent-[#8275f5]"
        />
        <span className="leading-relaxed">{LEGAL_ESIGN_CONSENT_TEXT}</span>
      </label>
      <input type="hidden" name="legalConsent" value={agreed ? "on" : ""} />
      <input type="hidden" name="consentVersion" value={LEGAL_ESIGN_CONSENT_VERSION} />

      {state?.error && <Alert kind="error">{state.error}</Alert>}
      {state?.ok && <Alert kind="success">{state.ok}</Alert>}

      <button
        type="submit"
        disabled={pending || !agreed || !hasDrawn}
        className="w-full rounded-xl bg-[#8275f5] hover:bg-[#7264e8] active:scale-[0.99] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition disabled:cursor-not-allowed disabled:opacity-50"
      >
        {pending ? "Authenticating & Legally Signing…" : !hasDrawn ? "Draw your signature above to sign" : submitLabel}
      </button>
    </div>
  );
}

/**
 * Compact verified legal signature badge card shown on executed memos, NTEs, and decisions.
 */
function SignedSealBox({
  roleTitle,
  fallbackName,
  sig,
  timezone,
}: {
  roleTitle: string;
  fallbackName: string;
  sig: LegalSignatureRecord | null | undefined;
  timezone: string;
}) {
  return (
    <div className="rounded-xl border border-line/70 bg-bg/60 p-3.5 space-y-2 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-bold uppercase tracking-wider text-muted">{roleTitle}</span>
        {sig ? (
          <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
            ✓ R.A. 8792 Signed
          </span>
        ) : (
          <span className="rounded bg-line/60 px-1.5 py-0.5 text-[10px] font-semibold text-muted">
            Recorded
          </span>
        )}
      </div>
      {sig?.signatureImage && (
        // eslint-disable-next-line @next/next/no-img-element -- inline verified PNG signature capture
        <img
          src={sig.signatureImage}
          alt={`Signature of ${sig.signedName}`}
          className="h-14 max-w-[200px] rounded-lg border border-line bg-white object-contain p-1"
        />
      )}
      <div>
        <p className="font-bold text-ink">{sig?.signedName ?? fallbackName}</p>
        {sig?.signerTitle && <p className="text-[11px] text-muted">{sig.signerTitle}</p>}
      </div>
      {sig && (
        <div className="border-t border-line/60 pt-1.5 text-[10px] text-muted space-y-0.5 font-mono">
          <p>🕒 {formatExactDateTime(sig.signedAt, timezone)}</p>
          <p className="truncate">Seal: {sig.sealHash.slice(0, 24)}… · {sig.consentVersion}</p>
        </div>
      )}
    </div>
  );
}

/**
 * Form for Recipient to submit Written Explanation (NTE) or Coaching Commitment & Legally Sign.
 */
function RecipientSignMemoForm({
  recordId,
  docType,
  defaultName,
}: {
  recordId: string;
  docType: MemoDocumentType;
  defaultName: string;
}) {
  const f = useKeptForm(signAndRespondMemoAction.bind(null, recordId));
  const isNte = docType === "NTE_SHOW_CAUSE";
  const isCoaching = docType === "COACHING_MEMO";

  return (
    <form {...f.formProps} className="space-y-3 border-t border-line pt-4">
      <div className="space-y-1">
        <label htmlFor={`resp-${recordId}`} className="block text-xs font-bold text-ink">
          {isNte
            ? "Your Written Explanation (Required under DOLE D.O. 147-15)"
            : isCoaching
            ? "Your Coaching Reflection & Action Commitment"
            : "Your Acknowledgment / Remarks (Optional)"}
          {isNte && <span className="text-danger"> *</span>}
        </label>
        <textarea
          id={`resp-${recordId}`}
          name="responseText"
          rows={isNte ? 4 : 3}
          required={isNte}
          placeholder={
            isNte
              ? "State your clear, factual explanation regarding the cited incident and any supporting circumstances…"
              : isCoaching
              ? "Confirm your understanding of the coaching discussion and your agreed action steps…"
              : "Add any acknowledgment note or comments (optional)…"
          }
          className={inputClass}
        />
      </div>

      {isCoaching && (
        <div className="space-y-1">
          <label htmlFor={`commit-${recordId}`} className="block text-xs font-semibold text-ink">
            Support Needed from Supervisor / HR (Optional)
          </label>
          <input
            id={`commit-${recordId}`}
            name="commitmentNote"
            type="text"
            placeholder="e.g. Weekly 15-minute alignment or access to training resource"
            className={inputClass}
          />
        </div>
      )}

      <LegalSignPadFields
        idPrefix={`sign-resp-${recordId}`}
        defaultName={defaultName}
        submitLabel={
          isNte
            ? "Submit Written Explanation & Legally Sign (R.A. 8792)"
            : isCoaching
            ? "Acknowledge Coaching Plan & Legally Sign (R.A. 8792)"
            : "Acknowledge Receipt & Legally Sign (R.A. 8792)"
        }
        pending={f.pending}
        state={f.state}
      />
    </form>
  );
}

/**
 * Form for Higher Upline / HR to Endorse or Reject a pending disciplinary notice with legal signature.
 */
function UplineEndorseForm({ recordId, defaultName }: { recordId: string; defaultName: string }) {
  const f = useKeptForm(endorseHrMemoAction.bind(null, recordId));
  const [decision, setDecision] = useState<"APPROVE" | "REJECT">("APPROVE");

  return (
    <form {...f.formProps} className="space-y-3 border-t border-line pt-4">
      <div className="flex flex-wrap gap-3">
        <label className="flex items-center gap-2 rounded-xl border border-line bg-bg px-3 py-2 text-xs font-semibold cursor-pointer">
          <input
            type="radio"
            name="decision"
            value="APPROVE"
            checked={decision === "APPROVE"}
            onChange={() => setDecision("APPROVE")}
            className="accent-brand"
          />
          <span>✅ Endorse &amp; Serve to Employee</span>
        </label>
        <label className="flex items-center gap-2 rounded-xl border border-line bg-bg px-3 py-2 text-xs font-semibold cursor-pointer">
          <input
            type="radio"
            name="decision"
            value="REJECT"
            checked={decision === "REJECT"}
            onChange={() => setDecision("REJECT")}
            className="accent-danger"
          />
          <span>⛔ Reject / Return to Issuer</span>
        </label>
      </div>
      <div>
        <label htmlFor={`endorse-notes-${recordId}`} className="block text-xs font-semibold text-ink">
          Higher Upline / HR Review Notes
        </label>
        <textarea
          id={`endorse-notes-${recordId}`}
          name="notes"
          rows={2}
          placeholder="Add endorsement remarks or reason for returning…"
          className={inputClass}
        />
      </div>
      <LegalSignPadFields
        idPrefix={`endorse-${recordId}`}
        defaultName={defaultName}
        submitLabel={decision === "APPROVE" ? "Endorse & Serve with Legal Signature" : "Reject Notice with Legal Signature"}
        pending={f.pending}
        state={f.state}
      />
    </form>
  );
}

/**
 * Form for Manager / HR to issue a formal Notice of Decision (DOLE 2nd Written Notice) on an NTE case.
 */
function IssueDecisionForm({
  recordId,
  defaultName,
  todayKey,
}: {
  recordId: string;
  defaultName: string;
  todayKey: string;
}) {
  const f = useKeptForm(issueDecisionOnMemoAction.bind(null, recordId));
  const [sanctionKey, setSanctionKey] = useState<ProgressiveSanctionKey>("FIRST_WRITTEN_WARNING");

  return (
    <form {...f.formProps} className="space-y-3 border-t border-line pt-4">
      <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-ink">
        <strong>Notice of Decision (DOLE Second Written Notice):</strong> Record management&apos;s impartial evaluation of the NTE, written explanation, and imposed progressive discipline sanction (or exoneration).
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-xs font-semibold text-ink">
          Final Sanction / Disposition <span className="text-danger">*</span>
          <select
            name="finalSanctionKey"
            value={sanctionKey}
            onChange={(e) => setSanctionKey(e.target.value as ProgressiveSanctionKey)}
            className={inputClass}
          >
            {(Object.keys(PROGRESSIVE_SANCTIONS) as ProgressiveSanctionKey[]).map((k) => (
              <option key={k} value={k}>
                {PROGRESSIVE_SANCTIONS[k].label}
              </option>
            ))}
          </select>
        </label>

        <label className="block text-xs font-semibold text-ink">
          Effective Date <span className="text-danger">*</span>
          <input type="date" name="effectiveDate" defaultValue={todayKey} required className={inputClass} />
        </label>
      </div>

      <label className="block text-xs font-semibold text-ink">
        Specific Sanction Details (Optional — e.g. &ldquo;3-Day Suspension Without Pay: Dec 5–7, 2026&rdquo;)
        <input
          type="text"
          name="customSanctionLabel"
          placeholder={PROGRESSIVE_SANCTIONS[sanctionKey].label}
          className={inputClass}
        />
      </label>

      <label className="block text-xs font-semibold text-ink">
        Evaluated Findings &amp; Decision Rationale <span className="text-danger">*</span>
        <textarea
          name="decisionRationale"
          rows={3}
          required
          minLength={15}
          placeholder="Summarize the findings after reviewing the employee's written explanation and supporting evidence, citing the applicable Code of Discipline provision…"
          className={inputClass}
        />
      </label>

      <LegalSignPadFields
        idPrefix={`decision-${recordId}`}
        defaultName={defaultName}
        submitLabel="Issue Legally Signed Notice of Decision"
        pending={f.pending}
        state={f.state}
      />
    </form>
  );
}

/**
 * Form for Recipient to sign receipt of a Notice of Decision.
 */
function AcknowledgeDecisionForm({ recordId, defaultName }: { recordId: string; defaultName: string }) {
  const f = useKeptForm(acknowledgeDecisionOnMemoAction.bind(null, recordId));
  return (
    <form {...f.formProps} className="space-y-3 border-t border-line pt-4">
      <p className="text-xs text-muted">
        Signing below confirms your receipt of this Notice of Decision in compliance with Philippine DOLE procedural due process.
      </p>
      <LegalSignPadFields
        idPrefix={`ack-dec-${recordId}`}
        defaultName={defaultName}
        submitLabel="Confirm Receipt of Notice of Decision (R.A. 8792)"
        pending={f.pending}
        state={f.state}
      />
    </form>
  );
}

/**
 * Single rich Memo / Coaching / NTE / Notice of Decision Card.
 */
function MemoCaseCard({
  rec,
  currentEmployeeId,
  currentUserName,
  isHr,
  todayKey,
  timezone,
}: {
  rec: DisciplinaryRecord;
  currentEmployeeId: string;
  currentUserName: string;
  isHr: boolean;
  todayKey: string;
  timezone: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const [showDecisionComposer, setShowDecisionComposer] = useState(false);

  const memo = useMemo(
    () => decodeMemoEnvelope(rec.description, rec.title, rec.proposedSanction),
    [rec.description, rec.title, rec.proposedSanction]
  );
  const resp = useMemo(() => decodeRecipientResponse(rec.employeeExplanation), [rec.employeeExplanation]);
  const decision = useMemo(() => decodeDecisionEnvelope(rec.uplineNotes), [rec.uplineNotes]);

  const typeMeta = MEMO_TYPE_META[memo.docType];
  const statusMeta = DISCIPLINARY_STATUS_LABEL[rec.status];

  const isRecipient = rec.employeeId === currentEmployeeId;
  const isIssuer = rec.issuerId === currentEmployeeId;

  const canRecipientSign =
    isRecipient && (rec.status === "SERVED" || rec.status === "APPROVED_BY_UPLINE") && !resp?.recipientSignature;
  const canRecipientAckDecision =
    isRecipient && !!decision?.decisionIssuedAt && !decision.decisionRecipientSignature;
  const canUplineEndorse =
    rec.status === "PENDING_UPLINE_APPROVAL" &&
    !isRecipient &&
    !isIssuer &&
    (rec.uplineApproverId === currentEmployeeId || isHr);
  const canIssueDecision =
    !isRecipient &&
    memo.docType === "NTE_SHOW_CAUSE" &&
    !decision?.decisionIssuedAt &&
    (rec.status === "SERVED" || rec.status === "APPROVED_BY_UPLINE" || rec.status === "RESOLVED") &&
    (isHr || isIssuer || rec.uplineApproverId === currentEmployeeId);

  const needsAction = canRecipientSign || canRecipientAckDecision || canUplineEndorse;

  return (
    <Card className={`space-y-4 ${needsAction ? "border-amber-500/45 ring-1 ring-amber-500/15" : ""}`}>
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone={typeMeta.badgeTone}>{typeMeta.shortLabel}</Badge>
            <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
            {memo.targetAudience === "MANAGER" && <Badge tone="brand">Manager Coaching / Action</Badge>}
            {needsAction && <Badge tone="warning">Action Required</Badge>}
            <span className="font-mono text-[11px] text-muted">{memo.referenceNo}</span>
          </div>
          <h4 className="text-base font-bold text-ink">{rec.title}</h4>
          <p className="text-xs text-muted">
            To: <strong className="text-ink">{rec.employeeName}</strong> ({rec.employeeNo}
            {rec.positionTitle ? ` · ${rec.positionTitle}` : ""}) · From:{" "}
            <strong className="text-ink">{rec.issuerName}</strong> · Date: {rec.incidentDate}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-brand hover:text-brand"
          >
            {expanded ? "Collapse" : needsAction ? "Review & Sign →" : "Open Full Record"}
          </button>
        </div>
      </div>

      {/* Key Metadata Pills */}
      <div className="flex flex-wrap gap-2 text-xs">
        <span className="rounded-lg border border-line/70 bg-bg/70 px-2.5 py-1 text-muted">
          Category: <strong className="text-ink">{DISCIPLINARY_CATEGORY_LABEL[rec.category]}</strong>
        </span>
        <span className="rounded-lg border border-line/70 bg-bg/70 px-2.5 py-1 text-muted">
          {memo.docType === "COACHING_MEMO" ? "Focus:" : "Sanction / Disposition:"}{" "}
          <strong className="text-ink">{decision?.finalSanctionLabel || rec.proposedSanction}</strong>
        </span>
        {memo.responseDeadline && (
          <span className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 font-semibold text-amber-800 dark:text-amber-300">
            ⏳ DOLE 5-Day Response Deadline: {memo.responseDeadline}
          </span>
        )}
        {memo.followUpDate && (
          <span className="rounded-lg border border-brand/30 bg-brand/10 px-2.5 py-1 font-semibold text-brand">
            📅 Coaching Follow-Up: {memo.followUpDate}
          </span>
        )}
      </div>

      {/* Expanded Official Memo Body & Due-Process Trail */}
      {(expanded || needsAction) && (
        <div className="space-y-4 border-t border-line pt-4">
          {/* DOLE Twin-Notice Due Process Stepper for Disciplinary Cases */}
          {(memo.docType === "NTE_SHOW_CAUSE" || memo.docType === "NOTICE_OF_DECISION" || memo.docType === "HEARING_NOTICE") && (
            <div className="rounded-xl border border-line/70 bg-bg/50 p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted mb-2">
                DOLE Due Process Tracker ({typeMeta.doleReference})
              </p>
              <div className="grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
                <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
                  1. Notice Issued ✓
                </div>
                <div
                  className={`rounded-lg border px-2.5 py-1.5 font-semibold ${
                    rec.status === "PENDING_UPLINE_APPROVAL"
                      ? "bg-amber-500/10 border-amber-500/35 text-amber-700 dark:text-amber-300"
                      : rec.status === "REJECTED_BY_UPLINE"
                      ? "bg-danger/10 border-danger/35 text-danger"
                      : "bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400"
                  }`}
                >
                  2. Upline / HR {rec.status === "PENDING_UPLINE_APPROVAL" ? "Pending" : rec.status === "REJECTED_BY_UPLINE" ? "Rejected" : "Cleared ✓"}
                </div>
                <div
                  className={`rounded-lg border px-2.5 py-1.5 font-semibold ${
                    resp
                      ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400"
                      : "bg-surface border-line text-muted"
                  }`}
                >
                  3. Written Explanation {resp ? "Signed ✓" : "Awaiting"}
                </div>
                <div
                  className={`rounded-lg border px-2.5 py-1.5 font-semibold ${
                    decision?.decisionIssuedAt || memo.docType === "NOTICE_OF_DECISION"
                      ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400"
                      : "bg-surface border-line text-muted"
                  }`}
                >
                  4. Notice of Decision {decision?.decisionIssuedAt || memo.docType === "NOTICE_OF_DECISION" ? "Issued ✓" : "Pending"}
                </div>
              </div>
            </div>
          )}

          {/* Formal Memo Body */}
          <div className="rounded-xl border border-line bg-bg/40 p-4 space-y-3 text-sm">
            {memo.policyCited && (
              <p className="text-xs text-muted">
                <strong className="text-ink">Policy / Legal Basis Cited:</strong> {memo.policyCited}
              </p>
            )}
            <div className="whitespace-pre-wrap leading-relaxed text-ink">{memo.body}</div>

            {memo.coachingActionPlan && (
              <div className="rounded-xl border border-brand/25 bg-brand/5 p-3.5 space-y-1">
                <p className="text-xs font-bold text-brand uppercase tracking-wider">
                  🎯 Agreed Coaching Action Plan &amp; Improvement Milestones
                </p>
                <div className="whitespace-pre-wrap text-xs leading-relaxed text-ink">
                  {memo.coachingActionPlan}
                </div>
              </div>
            )}

            {memo.hearingSchedule && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-ink">
                <strong>Administrative Hearing Schedule &amp; Venue:</strong> {memo.hearingSchedule}
              </div>
            )}
          </div>

          {/* Recipient's Written Explanation / Coaching Response */}
          {resp && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/[0.04] p-4 space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                {memo.docType === "NTE_SHOW_CAUSE"
                  ? "📝 Employee Written Explanation (On Record)"
                  : "✍️ Recipient Acknowledgment & Commitment"}
              </p>
              <p className="whitespace-pre-wrap text-sm text-ink leading-relaxed">{resp.responseText}</p>
              {resp.commitmentNote && (
                <p className="text-xs text-muted">
                  <strong>Requested Support / Note:</strong> {resp.commitmentNote}
                </p>
              )}
            </div>
          )}

          {/* Notice of Decision Block (if issued on an NTE case) */}
          {decision?.decisionIssuedAt && (
            <div className="rounded-xl border border-danger/35 bg-danger/[0.04] p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wider text-danger">
                  ⚖️ Official Notice of Decision (DOLE Second Written Notice)
                </p>
                {decision.effectiveDate && (
                  <Badge tone="danger">Effective {decision.effectiveDate}</Badge>
                )}
              </div>
              <p className="text-sm font-bold text-ink">
                Final Disposition / Sanction: {decision.finalSanctionLabel}
              </p>
              {decision.decisionRationale && (
                <p className="whitespace-pre-wrap text-xs leading-relaxed text-ink">
                  {decision.decisionRationale}
                </p>
              )}
              <div className="grid gap-3 pt-2 sm:grid-cols-2">
                <SignedSealBox
                  roleTitle="Decision Issuing Authority"
                  fallbackName={decision.decisionIssuerName || rec.uplineApproverName || rec.issuerName}
                  sig={decision.decisionSignature}
                  timezone={timezone}
                />
                {decision.decisionRecipientSignature ? (
                  <SignedSealBox
                    roleTitle="Employee Receipt of Decision"
                    fallbackName={rec.employeeName}
                    sig={decision.decisionRecipientSignature}
                    timezone={timezone}
                  />
                ) : (
                  <div className="flex items-center justify-center rounded-xl border border-dashed border-line p-3 text-xs text-muted">
                    Awaiting recipient&apos;s legal receipt signature
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Dual-Party Legal Signatures Grid (Issuer + Recipient) */}
          <div className="grid gap-3 sm:grid-cols-2">
            <SignedSealBox
              roleTitle="Issuing Supervisor / Manager / HR"
              fallbackName={rec.issuerName}
              sig={memo.issuerSignature}
              timezone={timezone}
            />
            {resp?.recipientSignature ? (
              <SignedSealBox
                roleTitle="Recipient Signatory"
                fallbackName={rec.employeeName}
                sig={resp.recipientSignature}
                timezone={timezone}
              />
            ) : (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line bg-bg/40 p-3.5 text-center text-xs text-muted">
                <p className="font-semibold text-ink">Recipient Legal Signature</p>
                <p className="mt-0.5">
                  {rec.status === "PENDING_UPLINE_APPROVAL"
                    ? "Pending higher upline endorsement before service."
                    : rec.status === "REJECTED_BY_UPLINE"
                    ? "Notice rejected by higher upline."
                    : "Pending recipient's R.A. 8792 electronic signature."}
                </p>
              </div>
            )}
          </div>

          {/* Interactive Action Forms */}
          {canUplineEndorse && <UplineEndorseForm recordId={rec.id} defaultName={currentUserName} />}

          {canRecipientSign && (
            <RecipientSignMemoForm recordId={rec.id} docType={memo.docType} defaultName={currentUserName} />
          )}

          {canRecipientAckDecision && (
            <AcknowledgeDecisionForm recordId={rec.id} defaultName={currentUserName} />
          )}

          {canIssueDecision && (
            <div className="pt-2">
              {!showDecisionComposer ? (
                <button
                  type="button"
                  onClick={() => setShowDecisionComposer(true)}
                  className="rounded-xl border border-danger/40 bg-danger/10 px-4 py-2 text-xs font-bold text-danger transition hover:bg-danger/15"
                >
                  ⚖️ Issue Formal Notice of Decision &amp; Sanction (DOLE 2nd Notice)
                </button>
              ) : (
                <IssueDecisionForm recordId={rec.id} defaultName={currentUserName} todayKey={todayKey} />
              )}
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

/**
 * Composer for Supervisors, Managers, Dept Heads, Executives, HR, and Super Admin
 * to issue Coaching Memos (for subordinates AND managers), NTEs, Hearing Notices,
 * Notices of Decision, or Official Memos — authenticated with Issuer's R.A. 8792 Legal Signature.
 */
function IssueHrMemoComposer({
  recipients,
  defaultIssuerName,
  todayKey,
  onIssued,
}: {
  recipients: ManageableRecipient[];
  defaultIssuerName: string;
  todayKey: string;
  onIssued: () => void;
}) {
  const [docType, setDocType] = useState<MemoDocumentType>("COACHING_MEMO");
  const [targetId, setTargetId] = useState(recipients[0]?.id ?? "");
  const [incidentDate, setIncidentDate] = useState(todayKey);
  const [category, setCategory] = useState<DisciplinaryRecord["category"]>("POLICY_VIOLATION");
  const [sanctionKey, setSanctionKey] = useState<ProgressiveSanctionKey>("COACHING_DEVELOPMENT");
  const [title, setTitle] = useState(HR_MEMO_TEMPLATES[0].title);
  const [policyCited, setPolicyCited] = useState(HR_MEMO_TEMPLATES[0].policyCited);
  const [body, setBody] = useState(HR_MEMO_TEMPLATES[0].body);
  const [coachingActionPlan, setCoachingActionPlan] = useState(HR_MEMO_TEMPLATES[0].coachingActionPlan ?? "");
  const [followUpDate, setFollowUpDate] = useState(addCalendarDays(todayKey, 14));
  const [responseDeadline, setResponseDeadline] = useState(addCalendarDays(todayKey, 5));
  const [hearingSchedule, setHearingSchedule] = useState("");

  const f = useKeptForm(async (prev: FormState, fd: FormData) => {
    const res = await issueHrMemoAction(prev, fd);
    if (res?.ok) {
      onIssued();
    }
    return res;
  });

  const applyTemplate = (tplId: string) => {
    const tpl = HR_MEMO_TEMPLATES.find((t) => t.id === tplId);
    if (!tpl) return;
    setDocType(tpl.docType);
    setCategory(tpl.category);
    setSanctionKey(tpl.sanctionKey);
    setTitle(tpl.title);
    setPolicyCited(tpl.policyCited);
    setBody(tpl.body);
    setCoachingActionPlan(tpl.coachingActionPlan ?? "");
    if (tpl.docType === "NTE_SHOW_CAUSE") {
      setResponseDeadline(addCalendarDays(incidentDate, 5));
    }
  };

  const managersList = recipients.filter((r) => r.isManager);
  const staffList = recipients.filter((r) => !r.isManager);

  return (
    <Card className="space-y-5">
      <div className="border-b border-line pb-3">
        <h3 className="text-base font-bold text-ink">Issue Official Memo, Coaching Memo, NTE or Notice of Decision</h3>
        <p className="text-xs text-muted mt-0.5">
          Aligned with Philippine DOLE Due Process (Labor Code Art. 297 &amp; D.O. 147-15). Coaching Memos can be issued to improve both subordinates and managers; every document requires legally binding electronic signatures.
        </p>
      </div>

      {/* Quick HR Templates */}
      <div className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-wider text-muted">Quick HR &amp; DOLE Templates</p>
        <div className="flex flex-wrap gap-2">
          {HR_MEMO_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => applyTemplate(tpl.id)}
              className="rounded-xl border border-line bg-bg/70 px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-brand hover:bg-brand/5 hover:text-brand"
            >
              {tpl.label}
            </button>
          ))}
        </div>
      </div>

      <form {...f.formProps} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-xs font-semibold text-ink">
            Document / Memo Type <span className="text-danger">*</span>
            <select
              name="docType"
              value={docType}
              onChange={(e) => {
                const next = e.target.value as MemoDocumentType;
                setDocType(next);
                if (next === "NTE_SHOW_CAUSE") setResponseDeadline(addCalendarDays(incidentDate, 5));
                if (next === "COACHING_MEMO") setSanctionKey("COACHING_DEVELOPMENT");
              }}
              className={inputClass}
            >
              {(Object.keys(MEMO_TYPE_META) as MemoDocumentType[]).map((k) => (
                <option key={k} value={k}>
                  {MEMO_TYPE_META[k].label}
                </option>
              ))}
            </select>
            <span className="mt-1 block text-[11px] font-normal text-muted">
              {MEMO_TYPE_META[docType].description}
            </span>
          </label>

          <label className="block text-xs font-semibold text-ink">
            Recipient (Subordinate or Manager) <span className="text-danger">*</span>
            <select
              name="targetEmployeeId"
              value={targetId}
              onChange={(e) => setTargetId(e.target.value)}
              required
              className={inputClass}
            >
              {managersList.length > 0 && (
                <optgroup label="Managers, Team Leads & Supervisors">
                  {managersList.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r.employeeNo}){r.positionTitle ? ` · ${r.positionTitle}` : ""}
                    </option>
                  ))}
                </optgroup>
              )}
              {staffList.length > 0 && (
                <optgroup label="Subordinates / Staff">
                  {staffList.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r.employeeNo}){r.positionTitle ? ` · ${r.positionTitle}` : ""}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </label>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <label className="block text-xs font-semibold text-ink">
            Incident / Memo Date <span className="text-danger">*</span>
            <input
              type="date"
              name="incidentDate"
              required
              value={incidentDate}
              onChange={(e) => {
                setIncidentDate(e.target.value);
                if (docType === "NTE_SHOW_CAUSE") setResponseDeadline(addCalendarDays(e.target.value, 5));
              }}
              className={inputClass}
            />
          </label>

          <label className="block text-xs font-semibold text-ink">
            HR Category <span className="text-danger">*</span>
            <select
              name="category"
              value={category}
              onChange={(e) => setCategory(e.target.value as DisciplinaryRecord["category"])}
              className={inputClass}
            >
              {(Object.keys(DISCIPLINARY_CATEGORY_LABEL) as DisciplinaryRecord["category"][]).map((c) => (
                <option key={c} value={c}>
                  {DISCIPLINARY_CATEGORY_LABEL[c]}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-xs font-semibold text-ink">
            Progressive Discipline / Action Level
            <select
              name="sanctionKey"
              value={sanctionKey}
              onChange={(e) => setSanctionKey(e.target.value as ProgressiveSanctionKey)}
              className={inputClass}
            >
              {(Object.keys(PROGRESSIVE_SANCTIONS) as ProgressiveSanctionKey[]).map((k) => (
                <option key={k} value={k}>
                  {PROGRESSIVE_SANCTIONS[k].label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-xs font-semibold text-ink">
            Memo Subject / Title <span className="text-danger">*</span>
            <input
              type="text"
              name="title"
              required
              minLength={4}
              maxLength={160}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={inputClass}
            />
          </label>
          <label className="block text-xs font-semibold text-ink">
            Cited Company Policy / Labor Code Basis
            <input
              type="text"
              name="policyCited"
              value={policyCited}
              onChange={(e) => setPolicyCited(e.target.value)}
              placeholder="e.g. Employee Handbook Sec. 4 / Labor Code Art. 297"
              className={inputClass}
            />
          </label>
        </div>

        {/* Conditional Fields by Memo Type */}
        {docType === "NTE_SHOW_CAUSE" && (
          <div className="grid gap-4 rounded-xl border border-amber-500/35 bg-amber-500/5 p-3.5 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-ink">
              Written Explanation Deadline (Min. 5 Calendar Days — D.O. 147-15)
              <input
                type="date"
                name="responseDeadline"
                value={responseDeadline}
                min={addCalendarDays(incidentDate, 5)}
                onChange={(e) => setResponseDeadline(e.target.value)}
                className={inputClass}
              />
            </label>
            <div className="flex items-center text-xs text-muted">
              Philippine DOLE Department Order 147-15 requires granting at least 5 calendar days for the employee to prepare and submit their written explanation.
            </div>
          </div>
        )}

        {docType === "COACHING_MEMO" && (
          <div className="space-y-3 rounded-xl border border-brand/25 bg-brand/5 p-3.5">
            <label className="block text-xs font-semibold text-ink">
              Structured Coaching Action Plan &amp; Improvement Milestones
              <textarea
                name="coachingActionPlan"
                rows={3}
                value={coachingActionPlan}
                onChange={(e) => setCoachingActionPlan(e.target.value)}
                placeholder="List concrete, measurable steps and support commitments for the subordinate or manager…"
                className={inputClass}
              />
            </label>
            <label className="block text-xs font-semibold text-ink sm:max-w-xs">
              Follow-Up Coaching Check-In Date
              <input
                type="date"
                name="followUpDate"
                value={followUpDate}
                onChange={(e) => setFollowUpDate(e.target.value)}
                className={inputClass}
              />
            </label>
          </div>
        )}

        {docType === "HEARING_NOTICE" && (
          <label className="block text-xs font-semibold text-ink">
            Administrative Hearing Date, Time &amp; Venue
            <input
              type="text"
              name="hearingSchedule"
              value={hearingSchedule}
              onChange={(e) => setHearingSchedule(e.target.value)}
              placeholder="e.g. Dec 10, 2026 at 2:00 PM · HR Conference Room / Video Link"
              className={inputClass}
            />
          </label>
        )}

        <label className="block text-xs font-semibold text-ink">
          Full Official Memo Statement / Facts of the Case <span className="text-danger">*</span>
          <textarea
            name="body"
            rows={5}
            required
            minLength={15}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className={inputClass}
          />
        </label>

        <LegalSignPadFields
          idPrefix="issue-memo"
          defaultName={defaultIssuerName}
          signerLabel="Issuer Full Legal Name"
          submitLabel={`Legally Sign & Issue ${MEMO_TYPE_META[docType].shortLabel}`}
          pending={f.pending}
          state={f.state}
        />
      </form>
    </Card>
  );
}

/**
 * Main Account Profile Tab: Memos, Coaching & Progressive Discipline Center.
 */
export function ProfileMemosTab({
  currentEmployeeId,
  currentUserName,
  isHr,
  todayKey,
  timezone,
  records,
  manageableRecipients,
}: {
  currentEmployeeId: string;
  currentUserName: string;
  isHr: boolean;
  todayKey: string;
  timezone: string;
  records: DisciplinaryRecord[];
  manageableRecipients: ManageableRecipient[];
}) {
  const canManageTeam = isHr || manageableRecipients.length > 0;
  const [subTab, setSubTab] = useState<SubTabKey>("mine");
  const [teamFilter, setTeamFilter] = useState<"ALL" | "COACHING" | "DISCIPLINE" | "PENDING_ENDORSE">("ALL");

  const myRecords = useMemo(
    () => records.filter((r) => r.employeeId === currentEmployeeId),
    [records, currentEmployeeId]
  );

  const teamRecords = useMemo(
    () => records.filter((r) => r.employeeId !== currentEmployeeId),
    [records, currentEmployeeId]
  );

  const myDisciplinaryCount = useMemo(
    () =>
      myRecords.filter((r) => {
        const m = decodeMemoEnvelope(r.description, r.title, r.proposedSanction);
        return (
          r.status !== "REJECTED_BY_UPLINE" &&
          (m.docType === "NTE_SHOW_CAUSE" || m.docType === "NOTICE_OF_DECISION")
        );
      }).length,
    [myRecords]
  );

  const myCoachingCount = useMemo(
    () =>
      myRecords.filter(
        (r) => decodeMemoEnvelope(r.description, r.title, r.proposedSanction).docType === "COACHING_MEMO"
      ).length,
    [myRecords]
  );

  const myPendingActions = useMemo(
    () =>
      myRecords.filter((r) => {
        const resp = decodeRecipientResponse(r.employeeExplanation);
        const dec = decodeDecisionEnvelope(r.uplineNotes);
        const needsMemoSign = (r.status === "SERVED" || r.status === "APPROVED_BY_UPLINE") && !resp?.recipientSignature;
        const needsDecAck = !!dec?.decisionIssuedAt && !dec.decisionRecipientSignature;
        return needsMemoSign || needsDecAck;
      }).length,
    [myRecords]
  );

  const pendingMyEndorsement = useMemo(
    () =>
      teamRecords.filter(
        (r) =>
          r.status === "PENDING_UPLINE_APPROVAL" &&
          r.issuerId !== currentEmployeeId &&
          (r.uplineApproverId === currentEmployeeId || isHr)
      ).length,
    [teamRecords, currentEmployeeId, isHr]
  );

  const standing = getDisciplinaryStage(myDisciplinaryCount);

  const filteredTeamRecords = useMemo(() => {
    return teamRecords.filter((r) => {
      const m = decodeMemoEnvelope(r.description, r.title, r.proposedSanction);
      if (teamFilter === "COACHING") return m.docType === "COACHING_MEMO";
      if (teamFilter === "DISCIPLINE") {
        return m.docType === "NTE_SHOW_CAUSE" || m.docType === "NOTICE_OF_DECISION" || m.docType === "HEARING_NOTICE";
      }
      if (teamFilter === "PENDING_ENDORSE") return r.status === "PENDING_UPLINE_APPROVAL";
      return true;
    });
  }, [teamRecords, teamFilter]);

  return (
    <div className="space-y-5">
      {/* Top HR Standing & Summary Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Progressive Standing</p>
          <div className="mt-1.5 flex items-center gap-2">
            <Badge tone={standing.tone}>{standing.label}</Badge>
          </div>
          <p className="mt-1 text-[11px] text-muted">Based on active NTE / disciplinary cases</p>
        </Card>

        <Card className="p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Pending My Signature</p>
          <p className={`mt-1 text-2xl font-bold ${myPendingActions > 0 ? "text-amber-600 dark:text-amber-400" : "text-ink"}`}>
            {myPendingActions}
          </p>
          <p className="text-[11px] text-muted">Memos, NTEs or decisions awaiting sign-off</p>
        </Card>

        <Card className="p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Coaching Memos</p>
          <p className="mt-1 text-2xl font-bold text-brand">{myCoachingCount}</p>
          <p className="text-[11px] text-muted">Constructive growth &amp; mentoring logs</p>
        </Card>

        <Card className="p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
            {canManageTeam ? "Team & Upline Queue" : "Total My Records"}
          </p>
          <p className="mt-1 text-2xl font-bold text-ink">
            {canManageTeam ? teamRecords.length : myRecords.length}
          </p>
          <p className="text-[11px] text-muted">
            {canManageTeam && pendingMyEndorsement > 0
              ? `${pendingMyEndorsement} awaiting your endorsement`
              : "All legally archived HR memos"}
          </p>
        </Card>
      </div>

      {/* Sub-Navigation Pills */}
      <div className="flex flex-wrap items-center gap-2 border-b border-line pb-3">
        <button
          type="button"
          onClick={() => setSubTab("mine")}
          className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
            subTab === "mine"
              ? "bg-brand text-white shadow-xs"
              : "border border-line bg-surface text-muted hover:text-ink"
          }`}
        >
          📥 My Memos &amp; NTEs ({myRecords.length})
          {myPendingActions > 0 && ` · ${myPendingActions} Action`}
        </button>

        {canManageTeam && (
          <>
            <button
              type="button"
              onClick={() => setSubTab("team")}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                subTab === "team"
                  ? "bg-brand text-white shadow-xs"
                  : "border border-line bg-surface text-muted hover:text-ink"
              }`}
            >
              👥 Team &amp; Manager Records ({teamRecords.length})
              {pendingMyEndorsement > 0 && ` · ${pendingMyEndorsement} Endorse`}
            </button>

            <button
              type="button"
              onClick={() => setSubTab("issue")}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                subTab === "issue"
                  ? "bg-brand text-white shadow-xs"
                  : "border border-line bg-surface text-muted hover:text-ink"
              }`}
            >
              ✍️ Issue Coaching / Memo / NTE
            </button>
          </>
        )}

        <button
          type="button"
          onClick={() => setSubTab("guide")}
          className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
            subTab === "guide"
              ? "bg-brand text-white shadow-xs"
              : "border border-line bg-surface text-muted hover:text-ink"
          }`}
        >
          📖 HR Due-Process Guide
        </button>
      </div>

      {/* SUB-TAB 1: MY RECEIVED MEMOS & DISCIPLINARY RECORDS */}
      {subTab === "mine" && (
        <div className="space-y-4">
          {myRecords.length === 0 ? (
            <Card>
              <EmptyState
                title="Clean Record — No Memos or Disciplinary Actions"
                hint="Any Coaching Memos, Official HR Memos, Notices to Explain (NTE), or Notices of Decision issued to your account will appear here for review and R.A. 8792 legal signature."
              />
            </Card>
          ) : (
            myRecords.map((rec) => (
              <MemoCaseCard
                key={rec.id}
                rec={rec}
                currentEmployeeId={currentEmployeeId}
                currentUserName={currentUserName}
                isHr={isHr}
                todayKey={todayKey}
                timezone={timezone}
              />
            ))
          )}
        </div>
      )}

      {/* SUB-TAB 2: TEAM & MANAGER COACHING / DISCIPLINARY MANAGEMENT */}
      {subTab === "team" && canManageTeam && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ["ALL", "All Team & Manager Records"],
                ["COACHING", "Coaching Memos"],
                ["DISCIPLINE", "NTEs, Hearings & Decisions"],
                ["PENDING_ENDORSE", `Pending Endorsement (${pendingMyEndorsement})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTeamFilter(key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  teamFilter === key
                    ? "bg-ink text-surface"
                    : "border border-line bg-surface text-muted hover:text-ink"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {filteredTeamRecords.length === 0 ? (
            <Card>
              <EmptyState
                title="No matching team or management records"
                hint="Use 'Issue Coaching / Memo / NTE' to create a Coaching Memo, NTE, or Official Memo for your subordinates or managers."
              />
            </Card>
          ) : (
            filteredTeamRecords.map((rec) => (
              <MemoCaseCard
                key={rec.id}
                rec={rec}
                currentEmployeeId={currentEmployeeId}
                currentUserName={currentUserName}
                isHr={isHr}
                todayKey={todayKey}
                timezone={timezone}
              />
            ))
          )}
        </div>
      )}

      {/* SUB-TAB 3: ISSUE NEW MEMO / COACHING / NTE / NOTICE OF DECISION */}
      {subTab === "issue" && canManageTeam && (
        <IssueHrMemoComposer
          recipients={manageableRecipients}
          defaultIssuerName={currentUserName}
          todayKey={todayKey}
          onIssued={() => setSubTab("team")}
        />
      )}

      {/* SUB-TAB 4: HR DUE-PROCESS & DISCIPLINARY REFERENCE GUIDE */}
      {subTab === "guide" && (
        <Card className="space-y-5">
          <div className="border-b border-line pb-3">
            <h3 className="text-base font-bold text-ink">
              HR Memos, Coaching &amp; Philippine DOLE Progressive Discipline Process
            </h3>
            <p className="text-xs text-muted mt-0.5">
              Standardized corporate HR alignment grounded in Labor Code Art. 297, DOLE D.O. 147-15, and R.A. 8792 Electronic Commerce Act.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2 text-xs leading-relaxed">
            <div className="rounded-xl border border-line bg-bg/50 p-4 space-y-1.5">
              <p className="font-bold text-brand text-sm">🎯 Coaching &amp; Development Memo</p>
              <p className="text-muted">
                Constructive, non-punitive coaching memo used to develop both <strong>subordinates and managers</strong>. Documents performance goals, leadership expectations, agreed action milestones, and follow-up dates—signed legally by both coach and recipient.
              </p>
            </div>

            <div className="rounded-xl border border-line bg-bg/50 p-4 space-y-1.5">
              <p className="font-bold text-amber-700 dark:text-amber-400 text-sm">⚠️ Notice to Explain (NTE) / Show-Cause Memo</p>
              <p className="text-muted">
                <strong>DOLE First Written Notice (D.O. 147-15):</strong> Formal memo detailing the alleged violation and cited policy, granting the employee <strong>at least 5 calendar days</strong> to submit their written explanation before any penalty is decided.
              </p>
            </div>

            <div className="rounded-xl border border-line bg-bg/50 p-4 space-y-1.5">
              <p className="font-bold text-danger text-sm">⚖️ Notice of Decision / Disciplinary Memo &amp; Sanctions</p>
              <p className="text-muted">
                <strong>DOLE Second Written Notice:</strong> Issued only after evaluating the NTE, written explanation, and evidence. States the proven findings and exact sanction—ranging from Verbal/Written Warning, Suspension Without Pay, Demotion, Dismissal (Art. 297), or Exoneration.
              </p>
            </div>

            <div className="rounded-xl border border-line bg-bg/50 p-4 space-y-1.5">
              <p className="font-bold text-ink text-sm">📈 Progressive Discipline &amp; R.A. 8792 Legal Signatures</p>
              <p className="text-muted">
                Penalties escalate step-by-step for repeated infractions (Verbal → 1st Written → 2nd Written → Final Warning → Suspension → Dismissal), though grave misconduct may jump directly to heavier sanctions. All documents carry <strong>R.A. 8792 legal consent, drawn signature, password verification, timestamp, IP, and SHA-256 seal</strong>.
              </p>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
