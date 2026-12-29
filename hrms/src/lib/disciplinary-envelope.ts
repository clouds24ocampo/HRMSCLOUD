import type { LegalSignatureRecord } from "./legal-signature-constants";

/**
 * Structured HR Memos, Coaching Memos, NTE / Show-Cause, Administrative Hearing,
 * and Notice of Decision / Progressive Discipline Sanctions envelope.
 *
 * Stored backward-compatibly inside DisciplinaryAction.description / employeeExplanation / uplineNotes
 * so existing PostgreSQL schemas and tests remain 100% compatible without breaking migrations.
 */

export type MemoDocumentType =
  | "COACHING_MEMO"
  | "NTE_SHOW_CAUSE"
  | "HEARING_NOTICE"
  | "NOTICE_OF_DECISION"
  | "GENERAL_MEMO";

export type ProgressiveSanctionKey =
  | "COACHING_DEVELOPMENT"
  | "VERBAL_WARNING"
  | "FIRST_WRITTEN_WARNING"
  | "SECOND_WRITTEN_WARNING"
  | "FINAL_WRITTEN_WARNING"
  | "SUSPENSION_WITHOUT_PAY"
  | "DEMOTION_REASSIGNMENT"
  | "TERMINATION_DISMISSAL"
  | "CASE_DISMISSED_CLEARED";

export const MEMO_TYPE_META: Record<
  MemoDocumentType,
  {
    label: string;
    shortLabel: string;
    badgeTone: "brand" | "warning" | "danger" | "success" | "neutral";
    description: string;
    doleReference: string;
    requiresExplanation: boolean;
  }
> = {
  COACHING_MEMO: {
    label: "Coaching & Performance Improvement Memo",
    shortLabel: "Coaching Memo",
    badgeTone: "brand",
    description:
      "Constructive developmental coaching memo for subordinates or managers to align expectations, build skills, and agree on measurable improvement milestones.",
    doleReference: "Management Prerogative & Performance Development Standard",
    requiresExplanation: false,
  },
  NTE_SHOW_CAUSE: {
    label: "Notice to Explain (NTE) / Show-Cause Memo",
    shortLabel: "NTE / Show-Cause",
    badgeTone: "warning",
    description:
      "Formal First Written Notice directing the employee to explain in writing why no disciplinary sanction should be imposed (minimum 5 calendar days to respond under DOLE D.O. 147-15).",
    doleReference: "Labor Code Art. 297 & DOLE D.O. 147-15 (Twin-Notice Rule — 1st Notice)",
    requiresExplanation: true,
  },
  HEARING_NOTICE: {
    label: "Notice of Administrative Hearing / Conference",
    shortLabel: "Admin Hearing",
    badgeTone: "warning",
    description:
      "Formal conference notice granting the employee an opportunity to be heard, present evidence, and defend themselves with or without a representative.",
    doleReference: "DOLE D.O. 147-15 & King of Kings Transport v. Mamac (Opportunity to be Heard)",
    requiresExplanation: false,
  },
  NOTICE_OF_DECISION: {
    label: "Notice of Decision / Disciplinary Memo",
    shortLabel: "Notice of Decision",
    badgeTone: "danger",
    description:
      "Formal Second Written Notice stating the evaluated findings and the exact progressive discipline sanction or exoneration after due process.",
    doleReference: "Labor Code Art. 297 & DOLE D.O. 147-15 (Twin-Notice Rule — 2nd Notice)",
    requiresExplanation: false,
  },
  GENERAL_MEMO: {
    label: "Official HR / Management Memorandum",
    shortLabel: "Official Memo",
    badgeTone: "neutral",
    description:
      "Official written management directive, policy reminder, operational instruction, or formal acknowledgment memo.",
    doleReference: "Company Code of Discipline & Management Directive",
    requiresExplanation: false,
  },
};

export const PROGRESSIVE_SANCTIONS: Record<
  ProgressiveSanctionKey,
  { label: string; severity: number; tone: "brand" | "warning" | "danger" | "success" | "neutral"; summary: string }
> = {
  COACHING_DEVELOPMENT: {
    label: "Developmental Coaching / Performance Action Plan",
    severity: 0,
    tone: "brand",
    summary: "Non-punitive coaching, mentoring, and structured improvement milestones.",
  },
  VERBAL_WARNING: {
    label: "Documented Verbal Warning (Stage 1)",
    severity: 1,
    tone: "warning",
    summary: "Formal verbal counseling recorded in the employee's 201 / HR file.",
  },
  FIRST_WRITTEN_WARNING: {
    label: "1st Written Reprimand / Warning (Stage 2)",
    severity: 2,
    tone: "warning",
    summary: "First formal written reprimand placed on record for repeated or moderate infractions.",
  },
  SECOND_WRITTEN_WARNING: {
    label: "2nd Written Warning (Stage 3)",
    severity: 3,
    tone: "warning",
    summary: "Escalated written warning indicating heightened accountability prior to suspension.",
  },
  FINAL_WRITTEN_WARNING: {
    label: "Final Written Warning (Stage 4)",
    severity: 4,
    tone: "danger",
    summary: "Last corrective warning; further similar violation warrants suspension or dismissal.",
  },
  SUSPENSION_WITHOUT_PAY: {
    label: "Suspension Without Pay (Stage 5)",
    severity: 5,
    tone: "danger",
    summary: "Temporary unpaid suspension (specify exact duration/dates) for serious or habitual breaches.",
  },
  DEMOTION_REASSIGNMENT: {
    label: "Demotion / Role Reassignment",
    severity: 6,
    tone: "danger",
    summary: "Administrative reassignment or reduction in rank following due process.",
  },
  TERMINATION_DISMISSAL: {
    label: "Dismissal / Termination for Just Cause (Art. 297)",
    severity: 7,
    tone: "danger",
    summary: "Severance of employment after full DOLE Twin-Notice due process for grave or habitual just cause.",
  },
  CASE_DISMISSED_CLEARED: {
    label: "Exonerated / Case Closed Without Penalty",
    severity: 0,
    tone: "success",
    summary: "Explanation accepted; employee cleared with no sanction imposed.",
  },
};

export type MemoEnvelope = {
  v: 1;
  docType: MemoDocumentType;
  referenceNo: string;
  body: string;
  policyCited?: string | null;
  responseDeadline?: string | null; // YYYY-MM-DD (at least +5 calendar days for NTE under D.O. 147-15)
  coachingActionPlan?: string | null;
  followUpDate?: string | null; // YYYY-MM-DD
  hearingSchedule?: string | null;
  sanctionKey?: ProgressiveSanctionKey | null;
  targetAudience?: "SUBORDINATE" | "MANAGER" | "ALL" | null;
  issuerSignature?: LegalSignatureRecord | null;
};

export type RecipientResponseEnvelope = {
  v: 1;
  responseText: string;
  commitmentNote?: string | null;
  recipientSignature?: LegalSignatureRecord | null;
};

export type DecisionEnvelope = {
  v: 1;
  uplineNotes?: string | null;
  decisionIssuedAt?: string | null;
  finalSanctionKey?: ProgressiveSanctionKey | null;
  finalSanctionLabel?: string | null;
  decisionRationale?: string | null;
  effectiveDate?: string | null;
  decisionIssuerName?: string | null;
  decisionSignature?: LegalSignatureRecord | null;
  decisionAcknowledgedAt?: string | null;
  decisionRecipientSignature?: LegalSignatureRecord | null;
};

const MEMO_PREFIX = "__HRMS_MEMO_V1__:";
const RESPONSE_PREFIX = "__HRMS_RESP_V1__:";
const DECISION_PREFIX = "__HRMS_DECISION_V1__:";

export function generateMemoReferenceNo(docType: MemoDocumentType, incidentDate: string): string {
  const prefixMap: Record<MemoDocumentType, string> = {
    COACHING_MEMO: "COACH",
    NTE_SHOW_CAUSE: "NTE",
    HEARING_NOTICE: "HRG",
    NOTICE_OF_DECISION: "NOD",
    GENERAL_MEMO: "MEMO",
  };
  const compactDate = incidentDate.replace(/-/g, "");
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${prefixMap[docType]}-${compactDate}-${suffix}`;
}

/**
 * Adds N calendar days to a YYYY-MM-DD date key (used for DOLE 5-calendar-day NTE response window).
 */
export function addCalendarDays(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  if (!y || !m || !d) return dateKey;
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function encodeMemoEnvelope(env: MemoEnvelope): string {
  return `${MEMO_PREFIX}${JSON.stringify(env)}`;
}

export function decodeMemoEnvelope(
  rawDescription: string,
  fallbackTitle?: string,
  fallbackSanction?: string
): MemoEnvelope {
  if (rawDescription.startsWith(MEMO_PREFIX)) {
    try {
      const parsed = JSON.parse(rawDescription.slice(MEMO_PREFIX.length));
      if (parsed && parsed.v === 1 && typeof parsed.body === "string") {
        return parsed as MemoEnvelope;
      }
    } catch {
      // fall back to legacy plain text
    }
  }

  // Backward compatibility for legacy plain-text DisciplinaryAction rows
  const combined = `${fallbackTitle ?? ""} ${fallbackSanction ?? ""}`.toLowerCase();
  let inferredType: MemoDocumentType = "NTE_SHOW_CAUSE";
  if (combined.includes("coach")) inferredType = "COACHING_MEMO";
  else if (combined.includes("decision") || combined.includes("suspension") || combined.includes("termination")) {
    inferredType = "NOTICE_OF_DECISION";
  } else if (combined.includes("hearing")) {
    inferredType = "HEARING_NOTICE";
  }

  return {
    v: 1,
    docType: inferredType,
    referenceNo: "LEGACY-RECORD",
    body: rawDescription,
  };
}

export function encodeRecipientResponse(env: RecipientResponseEnvelope): string {
  return `${RESPONSE_PREFIX}${JSON.stringify(env)}`;
}

export function decodeRecipientResponse(raw: string | null | undefined): RecipientResponseEnvelope | null {
  if (!raw) return null;
  if (raw.startsWith(RESPONSE_PREFIX)) {
    try {
      const parsed = JSON.parse(raw.slice(RESPONSE_PREFIX.length));
      if (parsed && parsed.v === 1 && typeof parsed.responseText === "string") {
        return parsed as RecipientResponseEnvelope;
      }
    } catch {
      // fall through
    }
  }
  return {
    v: 1,
    responseText: raw,
    recipientSignature: null,
  };
}

export function encodeDecisionEnvelope(env: DecisionEnvelope): string {
  return `${DECISION_PREFIX}${JSON.stringify(env)}`;
}

export function decodeDecisionEnvelope(raw: string | null | undefined): DecisionEnvelope | null {
  if (!raw) return null;
  if (raw.startsWith(DECISION_PREFIX)) {
    try {
      const parsed = JSON.parse(raw.slice(DECISION_PREFIX.length));
      if (parsed && parsed.v === 1) {
        return parsed as DecisionEnvelope;
      }
    } catch {
      // fall through
    }
  }
  return {
    v: 1,
    uplineNotes: raw,
  };
}

/**
 * Built-in Philippine HR & DOLE-aligned memo templates for fast, consistent issuance.
 */
export const HR_MEMO_TEMPLATES: {
  id: string;
  docType: MemoDocumentType;
  label: string;
  targetAudience: "SUBORDINATE" | "MANAGER" | "ALL";
  category:
    | "HABITUAL_TARDINESS"
    | "UNAUTHORIZED_ABSENCE"
    | "UNDERTIME_EARLY_DEPARTURE"
    | "SCHEDULE_ABANDONMENT"
    | "CLOCK_PUNCH_FRAUD"
    | "POLICY_VIOLATION"
    | "MISCONDUCT";
  sanctionKey: ProgressiveSanctionKey;
  title: string;
  policyCited: string;
  body: string;
  coachingActionPlan?: string;
}[] = [
  {
    id: "coach-subordinate-performance",
    docType: "COACHING_MEMO",
    label: "Coaching Memo — Subordinate Performance & Growth",
    targetAudience: "SUBORDINATE",
    category: "POLICY_VIOLATION",
    sanctionKey: "COACHING_DEVELOPMENT",
    title: "Coaching & Development Memo: Work Quality, Delivery & Growth Plan",
    policyCited: "Company Performance Development & Continuous Improvement Standard",
    body:
      "This Coaching Memo documents our developmental discussion aimed at supporting your success and alignment with team KPIs, quality standards, and turnaround timelines. This is a constructive, non-punitive coaching record designed to clarify expectations and provide the mentoring support you need.",
    coachingActionPlan:
      "1. Align daily task priorities during morning stand-up with immediate supervisor.\n2. Complete weekly self-review checklist before submitting deliverables.\n3. Schedule a 15-minute progress check-in on the follow-up date to review improvements and remove blockers.",
  },
  {
    id: "coach-manager-leadership",
    docType: "COACHING_MEMO",
    label: "Coaching Memo — Manager / Supervisor Leadership Development",
    targetAudience: "MANAGER",
    category: "POLICY_VIOLATION",
    sanctionKey: "COACHING_DEVELOPMENT",
    title: "Leadership Coaching Memo: Team Supervision, DTR Governance & Communication",
    policyCited: "Corporate Leadership Accountability & People Management Standards",
    body:
      "This Leadership Coaching Memo records our executive coaching session focused on strengthening team management, timely review of subordinate DTR/leave requests, constructive feedback delivery, and proactive escalation of operational risks. Strong, fair leadership ensures both employee growth and organizational excellence.",
    coachingActionPlan:
      "1. Conduct structured bi-weekly 1-on-1 coaching check-ins with every direct report.\n2. Review and act on subordinate schedule, DTR, and overtime submissions within 24 hours.\n3. Document coaching conversations proactively before escalating to formal disciplinary steps.",
  },
  {
    id: "nte-tardiness-attendance",
    docType: "NTE_SHOW_CAUSE",
    label: "NTE / Show-Cause — Habitual Tardiness / Attendance",
    targetAudience: "ALL",
    category: "HABITUAL_TARDINESS",
    sanctionKey: "FIRST_WRITTEN_WARNING",
    title: "Notice to Explain (NTE): Habitual Tardiness & Shift Adherence",
    policyCited: "Company Code of Discipline (Attendance & Punctuality) & Labor Code Art. 297(b)",
    body:
      "Based on official Quantum Cloud H.R.M.S. DTR records, you incurred repeated late arrivals / attendance infractions on the cited date(s). Pursuant to procedural due process under DOLE Department Order No. 147-15, you are hereby directed to submit a written explanation within five (5) calendar days from receipt of this Notice stating why no disciplinary action should be imposed against you. Failure to submit your written explanation within the prescribed period shall be construed as a waiver of your right to be heard, and management shall resolve this matter based on available records.",
  },
  {
    id: "nte-awol-absence",
    docType: "NTE_SHOW_CAUSE",
    label: "NTE / Show-Cause — Unauthorized Absence (AWOL)",
    targetAudience: "ALL",
    category: "UNAUTHORIZED_ABSENCE",
    sanctionKey: "FIRST_WRITTEN_WARNING",
    title: "Notice to Explain (NTE): Absence Without Official Leave (AWOL)",
    policyCited: "Company Leave & Attendance Policy; Labor Code Art. 297(b) — Neglect of Duty",
    body:
      "Records reflect that you failed to report for work on the scheduled workday without prior approved leave or timely notice to your immediate supervisor. In compliance with DOLE D.O. 147-15, please submit your written explanation together with any supporting proof (e.g. medical certificate) within five (5) calendar days from receipt hereof showing cause why disciplinary sanction should not be imposed.",
  },
  {
    id: "nte-misconduct-policy",
    docType: "NTE_SHOW_CAUSE",
    label: "NTE / Show-Cause — Policy Violation / Misconduct",
    targetAudience: "ALL",
    category: "MISCONDUCT",
    sanctionKey: "FINAL_WRITTEN_WARNING",
    title: "Notice to Explain (NTE): Alleged Violation of Company Code of Conduct",
    policyCited: "Company Employee Handbook & Labor Code Art. 297(a)/(c)",
    body:
      "Management has received a formal incident report regarding an alleged violation of company policy / professional conduct on the date indicated. You are hereby required to submit a full written explanation within five (5) calendar days from receipt of this Notice to Explain, attaching any relevant evidence, before management evaluates the case and determines any appropriate administrative action.",
  },
  {
    id: "decision-written-warning",
    docType: "NOTICE_OF_DECISION",
    label: "Notice of Decision — Written Reprimand / Progressive Sanction",
    targetAudience: "ALL",
    category: "POLICY_VIOLATION",
    sanctionKey: "FIRST_WRITTEN_WARNING",
    title: "Notice of Decision: Formal Disciplinary Action & Administrative Sanction",
    policyCited: "Company Code of Discipline & DOLE D.O. 147-15 (Second Written Notice)",
    body:
      "After careful and impartial review of the Notice to Explain, your written explanation, and all documentary evidence on record, management finds substantial basis confirming the cited violation. In accordance with Progressive Discipline, the stated sanction is hereby imposed effective immediately. Please note that repetition of similar or related offenses may result in heavier administrative sanctions up to and including suspension or dismissal for just cause.",
  },
  {
    id: "general-hr-directive",
    docType: "GENERAL_MEMO",
    label: "Official HR / Management Memorandum",
    targetAudience: "ALL",
    category: "POLICY_VIOLATION",
    sanctionKey: "COACHING_DEVELOPMENT",
    title: "Official Management Memorandum: Policy & Operational Compliance Reminder",
    policyCited: "Company Operations & HR Governance Policy",
    body:
      "Please be formally advised of the operational directive and compliance guidelines stated in this memorandum. Kindly review the contents carefully and affix your legally binding electronic signature below to confirm receipt and understanding.",
  },
];
