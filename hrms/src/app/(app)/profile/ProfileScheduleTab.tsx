import Link from "next/link";
import { formatDay, formatDuration, weekday } from "@/lib/time";
import { Badge, Card, Stat } from "@/components/ui";
import { WEEKDAY_LABEL, type Resolved } from "@/lib/schedule";

export type RangeKey = "today" | "week" | "cutoff" | "month";

const RANGE_TABS: { key: RangeKey; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "week", label: "This Week" },
  { key: "cutoff", label: "Cut-Off Period" },
  { key: "month", label: "This Month" },
];

function minutesBetween(startTime: string, endTime: string): number {
  const [sh, sm] = startTime.split(":").map(Number);
  const [eh, em] = endTime.split(":").map(Number);
  const start = sh * 60 + sm;
  let end = eh * 60 + em;
  if (end < start) end += 24 * 60; // Overnight
  return end - start;
}

export function ProfileScheduleTab({
  days,
  rangeKey,
  rangeLabel,
  resolvedSchedule,
  todayKey,
  flexible,
}: {
  days: string[];
  rangeKey: RangeKey;
  rangeLabel: string;
  resolvedSchedule: Map<string, Resolved>;
  todayKey: string;
  flexible?: boolean;
}) {
  let workdaysCount = 0;
  let restDaysCount = 0;
  let totalScheduledMinutes = 0;

  for (const d of days) {
    const res = resolvedSchedule.get(d);
    if (res?.shift) {
      workdaysCount += 1;
      const span = minutesBetween(res.shift.startTime, res.shift.endTime);
      const net = Math.max(0, span - (res.shift.breakMinutes ?? 0));
      totalScheduledMinutes += net;
    } else if (res && !res.shift) {
      restDaysCount += 1;
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Filter Buttons & Range Label */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-bold text-muted mr-2 uppercase tracking-wider">
            Schedule View:
          </span>
          {RANGE_TABS.map((t) => {
            const isActive = rangeKey === t.key;
            return (
              <Link
                key={t.key}
                href={`/profile?tab=schedule&range=${t.key}`}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                  isActive
                    ? "bg-brand text-brand-ink shadow-xs"
                    : "border border-line bg-bg text-muted hover:border-brand/40 hover:text-ink"
                }`}
              >
                {t.label}
              </Link>
            );
          })}
        </div>
        <p className="text-xs font-medium text-ink">
          📅 Showing: <strong className="text-brand">{rangeLabel}</strong>
        </p>
      </div>

      {/* KPI Stats */}
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Scheduled Workdays" value={String(workdaysCount)} hint="Assigned working shifts" />
        <Stat label="Scheduled Rest Days" value={String(restDaysCount)} hint="Weekly days off" />
        <Stat
          label="Planned Work Hours"
          value={formatDuration(totalScheduledMinutes)}
          hint={flexible ? "Flexible schedule active (min 8h/day)" : "Net shift hours excluding breaks"}
        />
      </div>

      {/* Single Day View vs Multi-Day Cards */}
      {rangeKey === "today" ? (
        (() => {
          const res = resolvedSchedule.get(todayKey);
          const shift = res?.shift;
          const isOff = res && !shift;

          return (
            <Card className="space-y-4">
              <div className="flex items-center justify-between border-b border-line pb-3">
                <div className="flex items-center gap-2">
                  <span className="text-lg">⏰</span>
                  <h3 className="text-base font-bold text-ink">
                    Shift for Today ({formatDay(todayKey, { weekday: "long", month: "long", day: "numeric" })})
                  </h3>
                </div>
                {isOff ? (
                  <Badge tone="neutral">Scheduled Day Off</Badge>
                ) : shift ? (
                  <Badge tone="success">Work Day</Badge>
                ) : (
                  <Badge tone="warning">No Schedule</Badge>
                )}
              </div>

              {isOff ? (
                <div className="rounded-xl border border-line bg-bg/50 p-6 text-center">
                  <p className="text-base font-bold text-ink">🌴 Rest Day / Day Off</p>
                  <p className="mt-1 text-xs text-muted">
                    You have no scheduled duty today. Enjoy your rest day!
                  </p>
                </div>
              ) : shift ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-line bg-bg/50 p-4 space-y-1">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted">Shift Template</p>
                    <p className="text-base font-bold text-ink">{shift.name}</p>
                    <p className="text-xs text-muted">Source: {res?.source === "override" ? "Specific Date Override" : "Weekly Regular Schedule"}</p>
                  </div>
                  <div className="rounded-xl border border-line bg-bg/50 p-4 space-y-1">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted">Working Hours</p>
                    <p className="text-base font-bold text-brand">
                      {shift.startTime} – {shift.endTime}
                    </p>
                    <p className="text-xs text-muted">
                      Includes {shift.breakMinutes ?? 60} min meal break
                    </p>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-warning/30 bg-warning/5 p-4 text-center">
                  <p className="text-sm font-semibold text-warning">No shift assigned for today</p>
                  <p className="mt-1 text-xs text-muted">Please contact your team supervisor or HR admin to link a regular schedule.</p>
                </div>
              )}
            </Card>
          );
        })()
      ) : (
        <Card className="p-0 overflow-hidden">
          <div className="border-b border-line bg-bg/50 px-5 py-3">
            <h3 className="text-sm font-bold text-ink">Schedule Breakdown ({days.length} Days)</h3>
          </div>
          <div className="divide-y divide-line">
            {days.map((day) => {
              const res = resolvedSchedule.get(day);
              const shift = res?.shift;
              const isOff = res && !shift;
              const isToday = day === todayKey;
              const dayName = WEEKDAY_LABEL[weekday(day)];

              return (
                <div
                  key={day}
                  className={`flex flex-wrap items-center justify-between gap-3 px-5 py-3 transition ${
                    isToday ? "bg-brand/5 border-l-4 border-l-brand" : "hover:bg-bg/60"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-12 flex-col items-center justify-center rounded-xl border border-line bg-surface text-center">
                      <span className="text-[10px] font-bold text-muted uppercase">{dayName}</span>
                      <span className="text-sm font-extrabold text-ink">{day.split("-")[2]}</span>
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-ink">
                          {formatDay(day, { month: "short", day: "numeric", year: "numeric" })}
                        </p>
                        {isToday && <Badge tone="brand">Today</Badge>}
                      </div>
                      <p className="text-xs text-muted">
                        {isOff
                          ? "Rest Day / Day Off"
                          : shift
                          ? `${shift.name} · ${shift.startTime} – ${shift.endTime}`
                          : "No schedule assigned"}
                      </p>
                    </div>
                  </div>

                  <div>
                    {isOff ? (
                      <Badge tone="neutral">Day Off</Badge>
                    ) : shift ? (
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-semibold text-brand">
                          {shift.startTime} – {shift.endTime}
                        </span>
                        <Badge tone="success">Work</Badge>
                      </div>
                    ) : (
                      <Badge tone="warning">Unscheduled</Badge>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Link to corporate schedule */}
      <div className="flex items-center justify-between text-xs text-muted pt-2 border-t border-line">
        <p>Schedules are synchronized with company shifts and manager assignments.</p>
        <Link href="/schedule" className="font-medium text-brand hover:underline">
          View Corporate Schedule Board →
        </Link>
      </div>
    </div>
  );
}
