import type { ActivityDay } from "@/lib/pay-breakdown";
import type { ActivityDayItem } from "@/app/(app)/payroll/[id]/PeriodPeopleTable";

// One person's days of a pay period as the payroll screen shows them. Shared by the page (which only counts them) and the
// action that fetches them when someone opens that person's row, so the two can never disagree.
export const toDayItems = (days: readonly ActivityDay[]): ActivityDayItem[] =>
  days.map((d) => ({
    day: d.day,
    status: d.status,
    workedMinutes: d.workedMinutes,
    paidMinutes: d.paidMinutes,
    approvedOtMinutes: d.approvedOtMinutes,
    overtimeMinutes: d.overtimeMinutes,
    lateMinutes: d.lateMinutes,
    undertimeMinutes: d.undertimeMinutes,
    breakMinutes: d.breakMinutes,
    dayCents: d.dayCents,
    stamps: d.stamps.map((st) => ({
      id: st.id,
      at: st.at.toISOString(),
      type: st.type,
      name: st.name,
      icon: st.icon,
      issue: st.issue,
      source: st.source,
      note: st.note,
      device: st.device,
      lat: st.lat,
      lng: st.lng,
    })),
  }));

export const workedDayCount = (days: readonly ActivityDay[]) => days.filter((d) => d.status === "PRESENT" || d.workedMinutes > 0).length;
export const punchCount = (days: readonly ActivityDay[]) => days.reduce((n, d) => n + d.stamps.length, 0);
