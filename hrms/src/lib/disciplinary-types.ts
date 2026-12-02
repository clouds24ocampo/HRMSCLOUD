import type { DisciplinaryCategory, DisciplinaryStatus } from "@/generated/prisma/enums";

export type DisciplinaryRecord = {
  id: string;
  organizationId: string;
  employeeId: string;
  employeeName: string;
  employeeNo: string;
  positionTitle: string | null;
  issuerId: string;
  issuerName: string;
  uplineApproverId: string | null;
  uplineApproverName: string | null;
  incidentDate: string;
  category: DisciplinaryCategory;
  title: string;
  description: string;
  proposedSanction: string;
  status: DisciplinaryStatus;
  uplineNotes: string | null;
  uplineDecidedAt: Date | null;
  employeeExplanation: string | null;
  employeeRespondedAt: Date | null;
  createdAt: Date;
};

export const DISCIPLINARY_CATEGORY_LABEL: Record<DisciplinaryCategory, string> = {
  HABITUAL_TARDINESS: "Habitual Tardiness (Chronic Lates)",
  UNAUTHORIZED_ABSENCE: "Unauthorized Absence / AWOL",
  UNDERTIME_EARLY_DEPARTURE: "Undertime / Early Departure Without Permission",
  SCHEDULE_ABANDONMENT: "Shift Abandonment / Leaving Post",
  CLOCK_PUNCH_FRAUD: "Punch Tampering / Clock Discrepancy",
  POLICY_VIOLATION: "Code of Conduct / Policy Non-Compliance",
  MISCONDUCT: "Operational Misconduct / Insubordination",
};

export const DISCIPLINARY_STATUS_LABEL: Record<
  DisciplinaryStatus,
  { label: string; tone: "warning" | "brand" | "success" | "danger" | "neutral" }
> = {
  DRAFT: { label: "Draft", tone: "neutral" },
  PENDING_UPLINE_APPROVAL: { label: "Pending Higher Upline Endorsement", tone: "warning" },
  APPROVED_BY_UPLINE: { label: "Endorsed by Upline", tone: "brand" },
  SERVED: { label: "Served to Employee", tone: "danger" },
  REJECTED_BY_UPLINE: { label: "Rejected by Upline", tone: "neutral" },
  RESOLVED: { label: "Resolved / Closed", tone: "success" },
};

export type DayInfraction = {
  type: "LATE" | "UNDERTIME" | "AWOL" | "NO_CLOCK_OUT";
  title: string;
  detail: string;
  timestampInfo: string;
  minutes: number;
  suggestedPenaltyCents: number;
};

export function evaluateDayInfractions(
  day: {
    day: string;
    status: string;
    lateMinutes: number;
    undertimeMinutes: number;
    workedMinutes: number;
  },
  dailyRateCents: number,
  hoursPerDay: number = 8
): DayInfraction[] {
  const infractions: DayInfraction[] = [];
  const minuteRateCents = Math.max(1, Math.round(dailyRateCents / (hoursPerDay * 60)));

  if (day.lateMinutes > 0) {
    infractions.push({
      type: "LATE",
      title: "Tardiness / Late Arrival",
      detail: `Arrived ${day.lateMinutes} minute(s) late on ${day.day}`,
      timestampInfo: `${day.lateMinutes} mins late`,
      minutes: day.lateMinutes,
      suggestedPenaltyCents: day.lateMinutes * minuteRateCents,
    });
  }

  if (day.undertimeMinutes > 0 && day.status === "PRESENT") {
    infractions.push({
      type: "UNDERTIME",
      title: "Undertime / Early Departure",
      detail: `Left ${day.undertimeMinutes} minute(s) early on ${day.day}`,
      timestampInfo: `${day.undertimeMinutes} mins undertime`,
      minutes: day.undertimeMinutes,
      suggestedPenaltyCents: day.undertimeMinutes * minuteRateCents,
    });
  }

  if (day.status === "ABSENT") {
    infractions.push({
      type: "AWOL",
      title: "Unauthorized Absence / AWOL",
      detail: `Absent without approved leave on ${day.day}`,
      timestampInfo: "Whole day absent",
      minutes: hoursPerDay * 60,
      suggestedPenaltyCents: dailyRateCents,
    });
  }

  return infractions;
}

export function getDisciplinaryStage(totalInfractions: number): {
  stage: number;
  label: string;
  tone: "neutral" | "warning" | "brand" | "danger";
} {
  if (totalInfractions <= 0) {
    return { stage: 0, label: "Clean Record", tone: "neutral" };
  } else if (totalInfractions <= 2) {
    return { stage: 1, label: "Verbal Warning", tone: "warning" };
  } else if (totalInfractions <= 4) {
    return { stage: 2, label: "1st Written Warning (NTE)", tone: "warning" };
  } else if (totalInfractions <= 6) {
    return { stage: 3, label: "2nd Written Warning (NTE)", tone: "brand" };
  } else {
    return { stage: 4, label: "Final Warning / Suspension", tone: "danger" };
  }
}
