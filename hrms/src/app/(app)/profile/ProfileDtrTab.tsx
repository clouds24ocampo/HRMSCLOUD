import Link from "next/link";
import { formatDay, formatDuration, formatTime, weekday } from "@/lib/time";
import { Badge, Card, Stat } from "@/components/ui";
import { WEEKDAY_LABEL } from "@/lib/schedule";
import type { DtrDay, DtrStatus } from "@/lib/dtr";

export type DtrPunchItem = {
  id: string;
  at: Date;
  stampType?: {
    name: string;
    icon?: string | null;
  } | null;
};

export type DtrRowItem = DtrDay & {
  punches?: DtrPunchItem[];
};

export type DtrRangeKey = "today" | "week" | "cutoff" | "month";

const DTR_RANGE_TABS: { key: DtrRangeKey; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "week", label: "This Week" },
  { key: "cutoff", label: "Cut-Off Period" },
  { key: "month", label: "This Month" },
];

const STATUS_CONFIG: Record<
  DtrStatus,
  { label: string; tone: "success" | "warning" | "danger" | "brand" | "neutral" }
> = {
  PRESENT: { label: "Present", tone: "success" },
  INCOMPLETE: { label: "No clock-out", tone: "warning" },
  ABSENT: { label: "Absent", tone: "danger" },
  LEAVE: { label: "On leave", tone: "brand" },
  DAY_OFF: { label: "Day off", tone: "neutral" },
  NO_SCHEDULE: { label: "No schedule", tone: "neutral" },
};

export function ProfileDtrTab({
  rows,
  rangeKey,
  rangeLabel,
  todayKey,
  timezone,
}: {
  rows: DtrRowItem[];
  rangeKey: DtrRangeKey;
  rangeLabel: string;
  todayKey: string;
  timezone: string;
}) {
  let daysPresent = 0;
  let totalRegularMinutes = 0;
  let totalOvertimeMinutes = 0;
  let totalLateMinutes = 0;
  let totalUndertimeMinutes = 0;

  for (const r of rows) {
    if (r.status === "PRESENT") daysPresent += 1;
    totalRegularMinutes += r.workedMinutes ?? 0;
    totalOvertimeMinutes += r.overtimeMinutes ?? 0;
    totalLateMinutes += r.lateMinutes ?? 0;
    totalUndertimeMinutes += r.undertimeMinutes ?? 0;
  }

  const todayRow = rows.find((r) => r.day === todayKey) ?? rows[0];

  return (
    <div className="space-y-6">
      {/* Top Filter Buttons & Range Label */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-bold text-muted mr-2 uppercase tracking-wider">
            DTR Filter:
          </span>
          {DTR_RANGE_TABS.map((t) => {
            const isActive = rangeKey === t.key;
            return (
              <Link
                key={t.key}
                href={`/profile?tab=dtr&dtrRange=${t.key}`}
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
          ⏱️ Showing: <strong className="text-brand">{rangeLabel}</strong>
        </p>
      </div>

      {/* KPI Stats */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Stat label="Days Present" value={String(daysPresent)} hint={`Out of ${rows.length} days`} />
        <Stat
          label="Regular Hours"
          value={formatDuration(totalRegularMinutes)}
          hint="Net verified working time"
        />
        <Stat
          label="Overtime Hours"
          value={formatDuration(totalOvertimeMinutes)}
          hint="Approved overtime only"
        />
        <Stat
          label="Late / Tardiness"
          value={formatDuration(totalLateMinutes)}
          hint={totalLateMinutes > 0 ? "Subject to deduction" : "0 penalty minutes"}
        />
        <Stat
          label="Undertime"
          value={formatDuration(totalUndertimeMinutes)}
          hint={totalUndertimeMinutes > 0 ? "Early departure time" : "0 undertime minutes"}
        />
      </div>

      {/* Today's Live DTR Detail vs Multi-Day Ledger */}
      {rangeKey === "today" && todayRow ? (
        <Card className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
            <div className="flex items-center gap-2">
              <span className="text-xl">⏱️</span>
              <div>
                <h3 className="text-base font-bold text-ink">
                  Today&apos;s Time Record ({formatDay(todayKey, { weekday: "long", month: "long", day: "numeric" })})
                </h3>
                <p className="text-xs text-muted">Real-time attendance logs & punch verification</p>
              </div>
            </div>
            <Badge tone={STATUS_CONFIG[todayRow.status as DtrStatus]?.tone ?? "neutral"}>
              {STATUS_CONFIG[todayRow.status as DtrStatus]?.label ?? todayRow.status}
            </Badge>
          </div>

          {/* Time In / Out Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-line bg-bg/50 p-3.5 space-y-1">
              <span className="text-xs font-semibold text-muted uppercase">First Time-In</span>
              <p className="text-lg font-bold text-ink font-mono">
                {todayRow.firstIn ? formatTime(todayRow.firstIn, timezone) : "–:–"}
              </p>
              <p className="text-[11px] text-muted">
                {todayRow.lateMinutes > 0 ? (
                  <span className="text-danger font-semibold">⚠️ {todayRow.lateMinutes}m Late</span>
                ) : todayRow.firstIn ? (
                  <span className="text-success font-semibold">✓ On Time</span>
                ) : (
                  "No time in logged"
                )}
              </p>
            </div>

            <div className="rounded-xl border border-line bg-bg/50 p-3.5 space-y-1">
              <span className="text-xs font-semibold text-muted uppercase">Last Time-Out</span>
              <p className="text-lg font-bold text-ink font-mono">
                {todayRow.lastOut ? formatTime(todayRow.lastOut, timezone) : "–:–"}
              </p>
              <p className="text-[11px] text-muted">
                {todayRow.undertimeMinutes > 0 ? (
                  <span className="text-warning font-semibold">⚠️ {todayRow.undertimeMinutes}m Undertime</span>
                ) : todayRow.lastOut ? (
                  <span className="text-success font-semibold">✓ Full shift logged</span>
                ) : (
                  "Pending shift completion"
                )}
              </p>
            </div>

            <div className="rounded-xl border border-line bg-bg/50 p-3.5 space-y-1">
              <span className="text-xs font-semibold text-muted uppercase">Hours Rendered</span>
              <p className="text-lg font-bold text-brand font-mono">
                {formatDuration(todayRow.workedMinutes ?? 0)}
              </p>
              <p className="text-[11px] text-muted">Regular pay hours</p>
            </div>

            <div className="rounded-xl border border-line bg-bg/50 p-3.5 space-y-1">
              <span className="text-xs font-semibold text-muted uppercase">Overtime</span>
              <p className="text-lg font-bold text-ink font-mono">
                {formatDuration(todayRow.overtimeMinutes ?? 0)}
              </p>
              <p className="text-[11px] text-muted">
                {todayRow.overtimeMinutes > 0 ? "Requires manager approval" : "None requested"}
              </p>
            </div>
          </div>

          {/* Detailed Timestamps Timeline */}
          {todayRow.punches && todayRow.punches.length > 0 ? (
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-muted">Punch Log Timeline</h4>
              <div className="flex flex-wrap gap-2">
                {todayRow.punches.map((p: DtrPunchItem, idx: number) => (
                  <div
                    key={idx}
                    className="flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-xs font-medium shadow-xs"
                  >
                    <span>{p.stampType?.icon ?? "📍"}</span>
                    <div>
                      <span className="font-semibold text-ink">{p.stampType?.name ?? "Punch"}</span>
                      <span className="ml-2 font-mono text-muted">{formatTime(p.at, timezone)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-line bg-bg/50 p-4 text-center">
              <p className="text-sm font-semibold text-muted">No punches recorded yet for today</p>
              <div className="mt-3 flex justify-center gap-3">
                <Link
                  href="/dashboard"
                  className="rounded-xl bg-brand px-4 py-2 text-xs font-semibold text-brand-ink shadow-xs hover:opacity-90 transition"
                >
                  Go to Clock In / Out
                </Link>
                <Link
                  href="/worksync"
                  className="rounded-xl border border-line bg-surface px-4 py-2 text-xs font-semibold text-ink hover:border-brand transition"
                >
                  Open WorkSync
                </Link>
              </div>
            </div>
          )}
        </Card>
      ) : (
        <Card className="p-0 overflow-hidden">
          <div className="border-b border-line bg-bg/50 px-5 py-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-ink">Daily Attendance Ledger ({rows.length} Days)</h3>
            <span className="text-xs text-muted">Times displayed in {timezone}</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-bg/80 text-xs font-bold text-muted uppercase tracking-wider">
                <tr>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-3 py-3">First In</th>
                  <th className="px-3 py-3">Last Out</th>
                  <th className="px-3 py-3">Work Hours</th>
                  <th className="px-3 py-3">Overtime</th>
                  <th className="px-3 py-3">Late</th>
                  <th className="px-3 py-3">Undertime</th>
                  <th className="px-5 py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line font-medium">
                {rows.map((r) => {
                  const dayName = WEEKDAY_LABEL[weekday(r.day)];
                  const isToday = r.day === todayKey;
                  const st = STATUS_CONFIG[r.status as DtrStatus] ?? { label: r.status, tone: "neutral" };

                  return (
                    <tr
                      key={r.day}
                      className={`transition ${isToday ? "bg-brand/5 font-semibold" : "hover:bg-bg/60"}`}
                    >
                      <td className="px-5 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs text-muted">{dayName}</span>
                          <span className="text-ink">{r.day}</span>
                          {isToday && <Badge tone="brand">Today</Badge>}
                        </div>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap font-mono text-xs">
                        {r.firstIn ? formatTime(r.firstIn, timezone) : "–"}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap font-mono text-xs">
                        {r.lastOut ? formatTime(r.lastOut, timezone) : "–"}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap font-mono text-xs text-brand font-bold">
                        {r.workedMinutes > 0 ? formatDuration(r.workedMinutes) : "–"}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap font-mono text-xs">
                        {r.overtimeMinutes > 0 ? (
                          <span className="text-brand font-bold">+{formatDuration(r.overtimeMinutes)}</span>
                        ) : (
                          "–"
                        )}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap font-mono text-xs">
                        {r.lateMinutes > 0 ? (
                          <span className="text-danger font-semibold">{r.lateMinutes}m</span>
                        ) : (
                          "–"
                        )}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap font-mono text-xs">
                        {r.undertimeMinutes > 0 ? (
                          <span className="text-warning font-semibold">{r.undertimeMinutes}m</span>
                        ) : (
                          "–"
                        )}
                      </td>
                      <td className="px-5 py-3 whitespace-nowrap text-right">
                        <Badge tone={st.tone}>{st.label}</Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* DTR Actions Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted pt-2 border-t border-line">
        <p>All punches are verified and protected against unauthorized modifications.</p>
        <div className="flex items-center gap-3">
          <Link href="/dtr" className="font-medium text-brand hover:underline">
            Open Full DTR Management Page →
          </Link>
          <Link href="/dtr/export" className="font-medium text-muted hover:text-ink hover:underline">
            Export DTR CSV
          </Link>
        </div>
      </div>
    </div>
  );
}
