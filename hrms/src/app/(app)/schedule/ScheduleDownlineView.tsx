"use client";

import { useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { Badge, Card, EmptyState, ghostClass } from "@/components/ui";
import {
  approveSupervisorDtrAction,
  approveUplineDtrAction,
  rejectDtrAction,
} from "./dtr-approval-actions";
import {
  createDisciplinaryNoticeAction,
  endorseDisciplinaryNoticeAction,
  submitExplanationAction,
} from "./disciplinary-actions";
import type { DtrApprovalRecord } from "@/lib/dtr-approval-types";
import type { DisciplinaryRecord } from "@/lib/disciplinary-types";
import { DISCIPLINARY_CATEGORY_LABEL, DISCIPLINARY_STATUS_LABEL } from "@/lib/disciplinary-types";

export type DownlinePerson = {
  id: string;
  employeeNo: string;
  firstName: string;
  lastName: string;
  managerId: string | null;
  positionTitle?: string | null;
  departmentName?: string | null;
  isDirectSubordinate: boolean;
  isIndirectSubordinate: boolean;
  isSelf: boolean;
};

export type DayAttendanceBehavior = {
  employeeId: string;
  dayKey: string;
  shiftName: string | null;
  shiftTime: string | null;
  clockIn: string | null;
  clockOut: string | null;
  workedMinutes: number;
  lateMinutes: number;
  undertimeMinutes: number;
  overtimeMinutes: number;
  status: "PRESENT" | "ABSENT" | "INCOMPLETE" | "LEAVE" | "DAY_OFF" | "NO_SCHEDULE";
  adherencePercent: number;
  onLeave: boolean;
  isRestDay: boolean;
};

function formatApprovalTime(d: Date | string | null | undefined): string {
  if (!d) return "";
  try {
    const dateObj = typeof d === "string" ? new Date(d) : d;
    if (isNaN(dateObj.getTime())) return "";
    const hours = String(dateObj.getHours()).padStart(2, "0");
    const mins = String(dateObj.getMinutes()).padStart(2, "0");
    return `${hours}:${mins}`;
  } catch {
    return "";
  }
}

export function ScheduleDownlineView({
  currentEmployeeId,
  isHr,
  people,
  attendanceList,
  approvalsList,
  disciplinaryRecords,
  viewMode,
  activeDate,
  days = [],
  prevLink,
  nextLink,
  todayLink,
  rangeLabel,
  weeklyPlannerNode,
}: {
  currentEmployeeId: string;
  isHr: boolean;
  people: DownlinePerson[];
  attendanceList: DayAttendanceBehavior[];
  approvalsList: DtrApprovalRecord[];
  disciplinaryRecords: DisciplinaryRecord[];
  viewMode: "daily" | "weekly" | "monthly";
  activeDate: string;
  days?: string[];
  prevLink: string;
  nextLink: string;
  todayLink: string;
  rangeLabel: string;
  weeklyPlannerNode?: ReactNode;
}) {
  const [currentView, setCurrentView] = useState<"daily" | "weekly" | "monthly">(viewMode);
  const [filterTier, setFilterTier] = useState<"ALL" | "DIRECT" | "INDIRECT" | "MINE">("ALL");
  const [search, setSearch] = useState("");
  const [isPending, startTransition] = useTransition();
  const [noticeModalPerson, setNoticeModalPerson] = useState<{ id: string; name: string; date: string; lateMins?: number } | null>(null);
  const [rejectModalData, setRejectModalData] = useState<{ employeeId: string; dayKey: string; name: string } | null>(null);
  const [rejectNotes, setRejectNotes] = useState("");
  const [explanationModalAction, setExplanationModalAction] = useState<DisciplinaryRecord | null>(null);
  const [explanationText, setExplanationText] = useState("");
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  // Index approvals by employeeId:dayKey
  const approvalMap = new Map<string, DtrApprovalRecord>();
  for (const a of approvalsList) {
    approvalMap.set(`${a.employeeId}:${a.dayKey}`, a);
  }

  // Index attendance by employeeId:dayKey
  const attendanceMap = new Map<string, DayAttendanceBehavior>();
  for (const att of attendanceList) {
    attendanceMap.set(`${att.employeeId}:${att.dayKey}`, att);
  }

  const directCount = people.filter((p) => p.isDirectSubordinate).length;
  const indirectCount = people.filter((p) => p.isIndirectSubordinate).length;

  // Filter people based on tab & search
  const filteredPeople = people.filter((p) => {
    if (filterTier === "DIRECT" && !p.isDirectSubordinate) return false;
    if (filterTier === "INDIRECT" && !p.isIndirectSubordinate) return false;
    if (filterTier === "MINE" && !p.isSelf) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const matchName = `${p.firstName} ${p.lastName}`.toLowerCase().includes(q);
      const matchNo = p.employeeNo.toLowerCase().includes(q);
      const matchPos = p.positionTitle?.toLowerCase().includes(q) ?? false;
      return matchName || matchNo || matchPos;
    }
    return true;
  });

  const pendingUplineDisciplinary = disciplinaryRecords.filter(
    (d) =>
      d.status === "PENDING_UPLINE_APPROVAL" &&
      (d.uplineApproverId === currentEmployeeId || isHr)
  );

  const pendingUplineDtrApprovals = attendanceList.filter((att) => {
    const appr = approvalMap.get(`${att.employeeId}:${att.dayKey}`);
    const person = people.find((p) => p.id === att.employeeId);
    if (!person || person.isSelf) return false;
    return appr?.status === "APPROVED_BY_SUPERVISOR";
  });

  const handleApproveSupervisor = (employeeId: string, dayKey: string) => {
    startTransition(async () => {
      const res = await approveSupervisorDtrAction(employeeId, dayKey);
      if (res?.error) {
        setMessage({ text: res.error, type: "error" });
      } else {
        setMessage({ text: "DTR approved as Direct Supervisor (Tier 1). Ready for Upline endorsement.", type: "success" });
      }
    });
  };

  const handleApproveUpline = (employeeId: string, dayKey: string) => {
    startTransition(async () => {
      const res = await approveUplineDtrAction(employeeId, dayKey);
      if (res?.error) {
        setMessage({ text: res.error, type: "error" });
      } else {
        setMessage({ text: "DTR successfully endorsed as Upline Supervisor (Tier 2). Fully approved for payroll.", type: "success" });
      }
    });
  };

  const handleRejectDtr = () => {
    if (!rejectModalData) return;
    if (!rejectNotes.trim()) {
      setMessage({ text: "Please enter instructions for the rejection.", type: "error" });
      return;
    }
    startTransition(async () => {
      const res = await rejectDtrAction(rejectModalData.employeeId, rejectModalData.dayKey, rejectNotes);
      if (res?.error) {
        setMessage({ text: res.error, type: "error" });
      } else {
        setMessage({ text: "DTR rejected and sent back for correction.", type: "success" });
        setRejectModalData(null);
        setRejectNotes("");
      }
    });
  };

  const handleCreateNotice = (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await createDisciplinaryNoticeAction(fd);
      if (res?.error) {
        setMessage({ text: res.error, type: "error" });
      } else {
        setMessage({
          text: "Notice issued! Routed to your higher upline supervisor for endorsement before serving.",
          type: "success",
        });
        setNoticeModalPerson(null);
      }
    });
  };

  const handleEndorseNotice = (actionId: string, approved: boolean) => {
    startTransition(async () => {
      const res = await endorseDisciplinaryNoticeAction(actionId, approved);
      if (res?.error) {
        setMessage({ text: res.error, type: "error" });
      } else {
        setMessage({
          text: approved ? "Disciplinary notice endorsed and served to employee." : "Notice rejected by upline.",
          type: "success",
        });
      }
    });
  };

  const handleSubmitExplanation = () => {
    if (!explanationModalAction || !explanationText.trim()) return;
    startTransition(async () => {
      const res = await submitExplanationAction(explanationModalAction.id, explanationText);
      if (res?.error) {
        setMessage({ text: res.error, type: "error" });
      } else {
        setMessage({ text: "Explanation submitted successfully.", type: "success" });
        setExplanationModalAction(null);
        setExplanationText("");
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* Top Banner Message */}
      {message && (
        <div
          role="alert"
          className={`flex items-center justify-between rounded-xl p-4 text-sm font-medium ${
            message.type === "success"
              ? "border border-success/30 bg-success/10 text-success"
              : "border border-danger/30 bg-danger/10 text-danger"
          }`}
        >
          <span>{message.text}</span>
          <button
            onClick={() => setMessage(null)}
            className="text-muted hover:text-ink"
            aria-label="Dismiss message"
          >
            ✕
          </button>
        </div>
      )}

      {/* Two-Tier Pending Alerts */}
      {(pendingUplineDisciplinary.length > 0 || pendingUplineDtrApprovals.length > 0) && (
        <div className="rounded-2xl border border-brand/30 bg-brand/5 p-4 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Icon name="warning" className="h-5 w-5 text-brand" />
              <p className="font-semibold text-brand">
                Upline Action Required:
                {pendingUplineDtrApprovals.length > 0 && ` ${pendingUplineDtrApprovals.length} DTR ready for Tier-2 Endorsement`}
                {pendingUplineDisciplinary.length > 0 && ` · ${pendingUplineDisciplinary.length} Disciplinary Notice awaiting Endorsement`}
              </p>
            </div>
            <p className="text-xs text-muted">
              Tier-1 line supervisors have reviewed their parts; higher upline endorsement is now required before payroll & serving.
            </p>
          </div>
        </div>
      )}

      {/* Controls Bar: View Modes, Navigation, and Hierarchy Filters */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4">
          {/* Instant Client View Mode Toggle: Daily, Weekly, Monthly */}
          <div className="flex items-center rounded-xl bg-line/40 p-1 text-sm font-medium">
            <button
              type="button"
              onClick={() => setCurrentView("daily")}
              className={`rounded-lg px-3 py-1.5 transition ${
                currentView === "daily" ? "bg-surface shadow text-brand font-semibold" : "text-muted hover:text-ink"
              }`}
            >
              Daily Schedule & DTR
            </button>
            <button
              type="button"
              onClick={() => setCurrentView("weekly")}
              className={`rounded-lg px-3 py-1.5 transition ${
                currentView === "weekly" ? "bg-surface shadow text-brand font-semibold" : "text-muted hover:text-ink"
              }`}
            >
              Weekly Schedule
            </button>
            <button
              type="button"
              onClick={() => setCurrentView("monthly")}
              className={`rounded-lg px-3 py-1.5 transition ${
                currentView === "monthly" ? "bg-surface shadow text-brand font-semibold" : "text-muted hover:text-ink"
              }`}
            >
              Monthly / Cut-off
            </button>
          </div>

          {/* Date Navigator */}
          <div className="flex items-center gap-2">
            <Link href={prevLink} className={ghostClass}>
              ← Previous
            </Link>
            <Link href={todayLink} className={ghostClass}>
              Today
            </Link>
            <Link href={nextLink} className={ghostClass}>
              Next →
            </Link>
            <span className="ml-2 font-semibold text-ink text-sm sm:text-base">{rangeLabel}</span>
          </div>
        </div>

        {/* Hierarchy Downline Tabs & Search */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setFilterTier("ALL")}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                filterTier === "ALL" ? "bg-brand text-white" : "bg-line/50 text-muted hover:text-ink"
              }`}
            >
              All Downline ({people.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterTier("DIRECT")}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                filterTier === "DIRECT" ? "bg-brand text-white" : "bg-line/50 text-muted hover:text-ink"
              }`}
            >
              Direct Subordinates ({directCount}) - Tier 1
            </button>
            {indirectCount > 0 && (
              <button
                type="button"
                onClick={() => setFilterTier("INDIRECT")}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  filterTier === "INDIRECT" ? "bg-brand text-white" : "bg-line/50 text-muted hover:text-ink"
                }`}
              >
                Indirect Downline ({indirectCount}) - Tier 2
              </button>
            )}
            <button
              type="button"
              onClick={() => setFilterTier("MINE")}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                filterTier === "MINE" ? "bg-brand text-white" : "bg-line/50 text-muted hover:text-ink"
              }`}
            >
              My Own Schedule
            </button>
          </div>

          <div className="relative min-w-[220px]">
            <input
              type="text"
              placeholder="Search subordinate name, ID, position..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-xl border border-line bg-surface px-3 py-1.5 pl-8 text-xs text-ink placeholder:text-muted focus:border-brand focus:outline-none"
            />
            <span className="absolute left-2.5 top-2 text-muted">
              <Icon name="search" className="h-3.5 w-3.5" />
            </span>
          </div>
        </div>
      </Card>

      {/* Downline Schedules & DTR Behavior List */}
      <div className="space-y-4">
        {filteredPeople.length === 0 ? (
          <EmptyState
            title="No subordinates found"
            hint="No team members match the selected filter or search."
          />
        ) : (
          filteredPeople.map((person) => {
            const isDirect = person.isDirectSubordinate;
            const isIndirect = person.isIndirectSubordinate;
            const isSelf = person.isSelf;

            // Compute statistics across loaded days for this person
            const personDays = days.length > 0 ? days : [activeDate];
            const records = personDays
              .map((d) => attendanceMap.get(`${person.id}:${d}`))
              .filter((x): x is DayAttendanceBehavior => !!x);

            const totalWorkedMins = records.reduce((s, r) => s + r.workedMinutes, 0);
            const totalLateMins = records.reduce((s, r) => s + r.lateMinutes, 0);
            const totalUnderMins = records.reduce((s, r) => s + r.undertimeMinutes, 0);
            const presentDaysCount = records.filter((r) => r.status === "PRESENT" || r.status === "INCOMPLETE").length;
            const absentDaysCount = records.filter((r) => r.status === "ABSENT").length;
            const avgAdherence =
              records.length > 0
                ? Math.round(records.reduce((s, r) => s + r.adherencePercent, 0) / records.length)
                : 100;

            const att = attendanceMap.get(`${person.id}:${activeDate}`);
            const appr = approvalMap.get(`${person.id}:${activeDate}`);

            const hasLate = (att?.lateMinutes ?? 0) > 0;
            const hasUndertime = (att?.undertimeMinutes ?? 0) > 0;
            const isAbsent = att?.status === "ABSENT";
            const isTardyOrProblematic = hasLate || hasUndertime || isAbsent;

            return (
              <Card
                key={person.id}
                className={`transition ${
                  isSelf
                    ? "border-brand/40 bg-brand/[0.02]"
                    : isDirect
                    ? "border-line"
                    : "border-line/70 bg-surface/50"
                }`}
              >
                {/* Header Information */}
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-ink">
                        {person.firstName} {person.lastName}
                      </span>
                      <span className="text-xs text-muted">({person.employeeNo})</span>

                      {isSelf ? (
                        <Badge tone="brand">You</Badge>
                      ) : isDirect ? (
                        <Badge tone="success">Direct Subordinate (Tier 1)</Badge>
                      ) : (
                        <Badge tone="neutral">Indirect Downline (Tier 2 Upline)</Badge>
                      )}

                      {person.positionTitle && (
                        <span className="rounded bg-line/40 px-2 py-0.5 text-xs text-muted">
                          {person.positionTitle}
                        </span>
                      )}
                    </div>

                    {/* View-Specific Summary Bar */}
                    {currentView === "daily" ? (
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted pt-1">
                        <span>
                          <strong className="text-ink">Shift:</strong>{" "}
                          {att?.shiftName ? `${att.shiftName} (${att.shiftTime})` : "Standard / Flexible"}
                        </span>
                        <span>
                          <strong className="text-ink">Clock In:</strong>{" "}
                          <span className={hasLate ? "font-semibold text-danger" : "text-ink"}>
                            {att?.clockIn || "—"}
                          </span>
                        </span>
                        <span>
                          <strong className="text-ink">Clock Out:</strong>{" "}
                          <span className={hasUndertime ? "font-semibold text-warning" : "text-ink"}>
                            {att?.clockOut || "—"}
                          </span>
                        </span>
                        <span>
                          <strong className="text-ink">Worked:</strong>{" "}
                          {Math.floor((att?.workedMinutes ?? 0) / 60)}h {(att?.workedMinutes ?? 0) % 60}m
                        </span>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted pt-1">
                        <span>
                          <strong className="text-ink">{currentView === "weekly" ? "Weekly Hours:" : "Monthly Hours:"}</strong>{" "}
                          {Math.floor(totalWorkedMins / 60)}h {totalWorkedMins % 60}m
                        </span>
                        <span>
                          <strong className="text-ink">Days Present:</strong> {presentDaysCount}
                        </span>
                        {absentDaysCount > 0 && (
                          <span className="font-semibold text-danger">
                            <strong>Absences/AWOL:</strong> {absentDaysCount}
                          </span>
                        )}
                        {totalLateMins > 0 && (
                          <span className="font-semibold text-danger">
                            <strong>Total Late:</strong> {totalLateMins}m
                          </span>
                        )}
                        {totalUnderMins > 0 && (
                          <span className="font-semibold text-warning">
                            <strong>Total Undertime:</strong> {totalUnderMins}m
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Right: Accurate Schedule Behavior Badges */}
                  <div className="flex flex-wrap items-center gap-2">
                    {currentView === "daily" ? (
                      <>
                        {att && hasLate && (
                          <Badge tone="danger">
                            {att.lateMinutes}m Late
                          </Badge>
                        )}
                        {att && hasUndertime && (
                          <Badge tone="warning">
                            {att.undertimeMinutes}m Undertime
                          </Badge>
                        )}
                        {isAbsent && (
                          <Badge tone="danger">
                            Absent / AWOL
                          </Badge>
                        )}
                        {att?.onLeave && (
                          <Badge tone="brand">
                            On Leave
                          </Badge>
                        )}
                        {att?.isRestDay && (
                          <Badge tone="neutral">
                            Rest Day
                          </Badge>
                        )}
                        {att && !isAbsent && !att.onLeave && (
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              att.adherencePercent >= 95
                                ? "bg-success/15 text-success"
                                : att.adherencePercent >= 80
                                ? "bg-warning/20 text-warning"
                                : "bg-danger/15 text-danger"
                            }`}
                          >
                            {att.adherencePercent}% Adherence
                          </span>
                        )}
                      </>
                    ) : (
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-bold ${
                          avgAdherence >= 95
                            ? "bg-success/15 text-success"
                            : avgAdherence >= 80
                            ? "bg-warning/20 text-warning"
                            : "bg-danger/15 text-danger"
                        }`}
                      >
                        {avgAdherence}% Overall Adherence
                      </span>
                    )}
                  </div>
                </div>

                {/* WEEKLY VIEW: Days breakdown list */}
                {currentView === "weekly" && (
                  <div className="mt-3 grid grid-cols-2 gap-2 border-t border-line/60 pt-3 sm:grid-cols-4 md:grid-cols-7">
                    {personDays.map((d) => {
                      const dayAtt = attendanceMap.get(`${person.id}:${d}`);
                      const dayAppr = approvalMap.get(`${person.id}:${d}`);
                      const dayLate = (dayAtt?.lateMinutes ?? 0) > 0;
                      const dayAbsent = dayAtt?.status === "ABSENT";
                      return (
                        <div
                          key={d}
                          className={`rounded-xl border p-2 text-center text-xs ${
                            d === activeDate
                              ? "border-brand/50 bg-brand/5"
                              : "border-line bg-surface"
                          }`}
                        >
                          <p className="font-semibold text-ink">{d.slice(5)}</p>
                          <p className="mt-0.5 text-[11px] text-muted truncate">
                            {dayAtt?.shiftTime || (dayAtt?.isRestDay ? "Rest" : "—")}
                          </p>
                          <div className="mt-1 flex flex-col gap-0.5 items-center">
                            {dayAtt?.clockIn ? (
                              <span className={`text-[11px] font-mono ${dayLate ? "font-bold text-danger" : "text-ink"}`}>
                                {dayAtt.clockIn}–{dayAtt.clockOut || "…"}
                              </span>
                            ) : dayAbsent ? (
                              <span className="text-[11px] font-semibold text-danger">AWOL</span>
                            ) : (
                              <span className="text-[11px] text-muted">Off</span>
                            )}

                            {dayAppr?.status === "APPROVED_BY_UPLINE" ? (
                              <span className="text-[10px] text-success font-semibold">✓ Approved</span>
                            ) : dayAppr?.status === "APPROVED_BY_SUPERVISOR" ? (
                              <span className="text-[10px] text-brand font-semibold">✓ Supv</span>
                            ) : null}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Bottom Row: Two-Tier Approval Status & Interactive Controls */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line/60 pt-3">
                  {/* Approval Status Badge */}
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-ink">Two-Tier DTR Status:</span>
                    {!appr || appr.status === "PENDING_SUPERVISOR" ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-warning/10 px-2.5 py-0.5 font-medium text-warning">
                        <Icon name="clock" className="h-3 w-3" />
                        Pending Direct Supervisor (Tier 1)
                      </span>
                    ) : appr.status === "APPROVED_BY_SUPERVISOR" ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-brand/10 px-2.5 py-0.5 font-medium text-brand">
                        <Icon name="checked" className="h-3 w-3" />
                        Supervisor Approved · Awaiting Upline (Tier 2)
                      </span>
                    ) : appr.status === "APPROVED_BY_UPLINE" ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2.5 py-0.5 font-medium text-success">
                        <Icon name="done" className="h-3 w-3" />
                        100% Fully Approved (Tier 1 & Tier 2)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-danger/15 px-2.5 py-0.5 font-medium text-danger">
                        <Icon name="close" className="h-3 w-3" />
                        Rejected: {appr.supervisorNotes || "Correction needed"}
                      </span>
                    )}

                    {appr?.supervisorApprovedAt && (
                      <span className="text-muted text-[11px]">
                        (Supv: {formatApprovalTime(appr.supervisorApprovedAt)})
                      </span>
                    )}
                    {appr?.uplineApprovedAt && (
                      <span className="text-muted text-[11px]">
                        (Upline: {formatApprovalTime(appr.uplineApprovedAt)})
                      </span>
                    )}
                  </div>

                  {/* Actions: Tier 1 Approve, Tier 2 Endorse, Reject, Disciplinary Notice */}
                  {!isSelf && (
                    <div className="flex flex-wrap items-center gap-2">
                      {/* Tier 1 Supervisor Approval Button */}
                      {(isDirect || isHr) && (
                        <button
                          type="button"
                          disabled={isPending || appr?.status === "APPROVED_BY_SUPERVISOR" || appr?.status === "APPROVED_BY_UPLINE"}
                          onClick={() => handleApproveSupervisor(person.id, activeDate)}
                          className="rounded-lg bg-brand px-3 py-1 text-xs font-semibold text-white shadow-sm hover:bg-brand/90 disabled:opacity-50"
                        >
                          {appr?.status === "APPROVED_BY_SUPERVISOR" || appr?.status === "APPROVED_BY_UPLINE"
                            ? "✓ Tier-1 Approved"
                            : "Approve as Supervisor (Tier 1)"}
                        </button>
                      )}

                      {/* Tier 2 Upline Endorsement Button */}
                      {(isIndirect || isHr) && (
                        <button
                          type="button"
                          disabled={isPending || appr?.status !== "APPROVED_BY_SUPERVISOR"}
                          onClick={() => handleApproveUpline(person.id, activeDate)}
                          title={
                            appr?.status !== "APPROVED_BY_SUPERVISOR"
                              ? "Workflow requirement: Line supervisor must approve Tier 1 first!"
                              : "Endorse final DTR approval for payroll"
                          }
                          className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-line disabled:text-muted"
                        >
                          {appr?.status === "APPROVED_BY_UPLINE"
                            ? "✓ Tier-2 Endorsed"
                            : appr?.status === "APPROVED_BY_SUPERVISOR"
                            ? "Endorse as Upline (Tier 2)"
                            : "Awaiting Tier-1 Approval"}
                        </button>
                      )}

                      {/* Reject DTR Button */}
                      {(isDirect || isIndirect || isHr) && appr?.status !== "REJECTED" && (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() =>
                            setRejectModalData({
                              employeeId: person.id,
                              dayKey: activeDate,
                              name: `${person.firstName} ${person.lastName}`,
                            })
                          }
                          className="rounded-lg border border-line px-2.5 py-1 text-xs font-medium text-muted hover:border-danger hover:text-danger"
                        >
                          Reject
                        </button>
                      )}

                      {/* Disciplinary Notice Initiation Button */}
                      {(isDirect || isIndirect || isHr) && (
                        <button
                          type="button"
                          onClick={() =>
                            setNoticeModalPerson({
                              id: person.id,
                              name: `${person.firstName} ${person.lastName}`,
                              date: activeDate,
                              lateMins: att?.lateMinutes,
                            })
                          }
                          className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                            isTardyOrProblematic
                              ? "border border-danger/40 bg-danger/10 text-danger hover:bg-danger/20 font-semibold"
                              : "border border-line text-muted hover:border-ink hover:text-ink"
                          }`}
                        >
                          ⚠️ Issue Disciplinary Notice
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </Card>
            );
          })
        )}
      </div>

      {/* Embedded Weekly Shift Grid (Rendered directly in Weekly Mode) */}
      {currentView === "weekly" && weeklyPlannerNode && (
        <div className="space-y-2 pt-2">
          {weeklyPlannerNode}
        </div>
      )}

      {/* Disciplinary Notices Management Drawer / Section */}
      <Card className="space-y-4">
        <div className="flex items-center justify-between border-b border-line pb-3">
          <div className="flex items-center gap-2">
            <Icon name="flag" className="h-5 w-5 text-brand" />
            <h2 className="text-base font-bold text-ink">
              Disciplinary Notices & Infractions Hub
            </h2>
          </div>
          <span className="text-xs text-muted">
            Two-Tier Endorsement Workflow: Supervisor Issues &rarr; Higher Upline Endorses &rarr; Served to Subordinate
          </span>
        </div>

        {disciplinaryRecords.length === 0 ? (
          <p className="py-4 text-center text-xs text-muted">
            No disciplinary notices or attendance infractions on record for this team.
          </p>
        ) : (
          <div className="divide-y divide-line text-xs">
            {disciplinaryRecords.map((doc) => {
              const statusMeta = DISCIPLINARY_STATUS_LABEL[doc.status];
              const isUplineApprover =
                doc.status === "PENDING_UPLINE_APPROVAL" &&
                (doc.uplineApproverId === currentEmployeeId || isHr);
              const isTargetEmployee = doc.employeeId === currentEmployeeId;

              return (
                <div key={doc.id} className="py-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-ink">{doc.employeeName}</span>
                      <span className="text-muted">({doc.employeeNo})</span>
                      <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                      <span className="text-muted">· Incident Date: {doc.incidentDate}</span>
                    </div>

                    {/* Upline Endorsement Action Buttons */}
                    {isUplineApprover && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleEndorseNotice(doc.id, true)}
                          className="rounded-lg bg-brand px-3 py-1 font-semibold text-white shadow-sm hover:bg-brand/90"
                        >
                          ✓ Endorse & Serve to Employee
                        </button>
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleEndorseNotice(doc.id, false)}
                          className="rounded-lg border border-danger/40 px-2.5 py-1 font-medium text-danger hover:bg-danger/10"
                        >
                          ✕ Reject Notice
                        </button>
                      </div>
                    )}

                    {/* Employee Response Action */}
                    {isTargetEmployee && doc.status === "SERVED" && (
                      <button
                        type="button"
                        onClick={() => {
                          setExplanationModalAction(doc);
                          setExplanationText(doc.employeeExplanation || "");
                        }}
                        className="rounded-lg bg-brand px-3 py-1 font-semibold text-white hover:bg-brand/90"
                      >
                        Submit Written Explanation
                      </button>
                    )}
                  </div>

                  <p className="font-medium text-ink">
                    <span className="text-muted">Category:</span>{" "}
                    {DISCIPLINARY_CATEGORY_LABEL[doc.category]} —{" "}
                    <span className="text-ink">{doc.title}</span>
                  </p>
                  <p className="text-muted">{doc.description}</p>
                  <p className="text-ink">
                    <strong>Proposed Action:</strong> {doc.proposedSanction} ·{" "}
                    <span className="text-muted">Issued by: {doc.issuerName}</span>
                  </p>

                  {doc.uplineNotes && (
                    <div className="rounded-lg bg-line/30 p-2 text-muted">
                      <strong>Upline Endorsement Notes:</strong> {doc.uplineNotes}
                    </div>
                  )}

                  {doc.employeeExplanation && (
                    <div className="rounded-lg border border-success/30 bg-success/5 p-2 text-success">
                      <strong>Employee Written Explanation:</strong> {doc.employeeExplanation}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* MODAL: Issue Disciplinary Action */}
      {noticeModalPerson && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-line bg-surface p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h3 className="font-bold text-ink">Issue Disciplinary Notice / NTE</h3>
              <button
                type="button"
                onClick={() => setNoticeModalPerson(null)}
                className="text-muted hover:text-ink"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateNotice} className="space-y-4 text-xs">
              <input type="hidden" name="targetEmployeeId" value={noticeModalPerson.id} />
              <div>
                <label className="block font-medium text-muted mb-1">Target Subordinate</label>
                <input
                  type="text"
                  readOnly
                  value={noticeModalPerson.name}
                  className="w-full rounded-xl border border-line bg-line/20 px-3 py-2 text-ink font-semibold"
                />
              </div>

              <div>
                <label className="block font-medium text-muted mb-1">Incident Date</label>
                <input
                  type="date"
                  name="incidentDate"
                  defaultValue={noticeModalPerson.date}
                  required
                  className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-ink"
                />
              </div>

              <div>
                <label className="block font-medium text-muted mb-1">Infraction Category</label>
                <select
                  name="category"
                  defaultValue={
                    noticeModalPerson.lateMins ? "HABITUAL_TARDINESS" : "POLICY_VIOLATION"
                  }
                  required
                  className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-ink"
                >
                  <option value="HABITUAL_TARDINESS">Habitual Tardiness (Chronic Lates)</option>
                  <option value="UNAUTHORIZED_ABSENCE">Unauthorized Absence / AWOL</option>
                  <option value="UNDERTIME_EARLY_DEPARTURE">Undertime / Early Departure</option>
                  <option value="SCHEDULE_ABANDONMENT">Shift Abandonment / Leaving Post</option>
                  <option value="CLOCK_PUNCH_FRAUD">Punch Tampering / Clock Discrepancy</option>
                  <option value="POLICY_VIOLATION">Code of Conduct / Policy Non-Compliance</option>
                  <option value="MISCONDUCT">Operational Misconduct / Insubordination</option>
                </select>
              </div>

              <div>
                <label className="block font-medium text-muted mb-1">Notice Title / Subject</label>
                <input
                  type="text"
                  name="title"
                  required
                  defaultValue={
                    noticeModalPerson.lateMins
                      ? `Notice to Explain: Attendance Tardiness (${noticeModalPerson.lateMins} mins)`
                      : "Notice to Explain / Infraction Memo"
                  }
                  className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-ink"
                />
              </div>

              <div>
                <label className="block font-medium text-muted mb-1">Detailed Description of Incident</label>
                <textarea
                  name="description"
                  required
                  rows={3}
                  placeholder="Describe the exact attendance behavior, punch timestamps, and observed violation..."
                  className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-ink"
                />
              </div>

              <div>
                <label className="block font-medium text-muted mb-1">Proposed Sanction / Action</label>
                <input
                  type="text"
                  name="proposedSanction"
                  defaultValue="Written Reprimand / Notice to Explain (NTE)"
                  className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-ink"
                />
              </div>

              <div className="rounded-xl bg-line/30 p-3 text-[11px] text-muted">
                ℹ️ <strong>Workflow Rule:</strong> This notice will be automatically routed to your higher upline supervisor for endorsement before being served to the subordinate.
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setNoticeModalPerson(null)}
                  className="rounded-xl border border-line px-4 py-2 font-medium text-muted hover:text-ink"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="rounded-xl bg-brand px-4 py-2 font-bold text-white shadow-sm hover:bg-brand/90 disabled:opacity-50"
                >
                  {isPending ? "Submitting..." : "Submit Notice for Upline Approval"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Reject DTR */}
      {rejectModalData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 shadow-xl space-y-4">
            <h3 className="font-bold text-ink">Reject DTR Entry</h3>
            <p className="text-xs text-muted">
              Rejecting DTR for <strong>{rejectModalData.name}</strong> on date <strong>{rejectModalData.dayKey}</strong>.
            </p>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">
                Correction Instructions / Rejection Reason
              </label>
              <textarea
                value={rejectNotes}
                onChange={(e) => setRejectNotes(e.target.value)}
                rows={3}
                required
                placeholder="Specify missing punches, schedule mismatch, or required corrections..."
                className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs text-ink"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRejectModalData(null)}
                className="rounded-xl border border-line px-4 py-2 text-xs font-medium text-muted hover:text-ink"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={handleRejectDtr}
                className="rounded-xl bg-danger px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-danger/90 disabled:opacity-50"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Employee Explanation Submission */}
      {explanationModalAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-line bg-surface p-6 shadow-xl space-y-4">
            <h3 className="font-bold text-ink">Submit Written Explanation (NTE)</h3>
            <p className="text-xs text-muted">
              In response to: <strong>{explanationModalAction.title}</strong>
            </p>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">
                Your Official Explanation
              </label>
              <textarea
                value={explanationText}
                onChange={(e) => setExplanationText(e.target.value)}
                rows={5}
                required
                placeholder="State the circumstances, valid reasons, or documentation regarding this attendance notice..."
                className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs text-ink"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setExplanationModalAction(null)}
                className="rounded-xl border border-line px-4 py-2 text-xs font-medium text-muted hover:text-ink"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={handleSubmitExplanation}
                className="rounded-xl bg-brand px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-brand/90 disabled:opacity-50"
              >
                Submit Explanation
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
