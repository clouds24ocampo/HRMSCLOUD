import { can } from "@/lib/permissions";
import { Icon } from "@/components/Icon";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { getMyEmployee } from "@/lib/employees";
import { getOrgSettings } from "@/lib/settings";
import { employeeScope } from "@/lib/scope";
import { describeDays, hasRegular } from "@/lib/schedule";
import { loadSchedules, resolvePerson } from "@/lib/schedule-data";
import { loadTeamDtr } from "@/lib/team-dtr";
import { loadDtrApprovals } from "@/lib/dtr-approval";
import { loadDisciplinaryActions } from "@/lib/disciplinary";
import { addDays, dayKey, daysBetween, dbDate, formatDay, formatDuration, formatTime, keyOfDbDate, weekStart, zonedTimeToUtc } from "@/lib/time";
import { Badge, Card, PageHeader } from "@/components/ui";
import { RegularScheduleForm, ScheduleForm, type Team } from "./ScheduleForm";
import { CellEditor, RelinkButton, CopyWeekForm, type CellActivity } from "./ScheduleCells";
import { teamOf } from "@/lib/schedule";
import { ScheduleTabs } from "@/components/ScheduleTabs";
import { ScheduleDownlineView, type DownlinePerson, type DayAttendanceBehavior } from "./ScheduleDownlineView";

export default async function SchedulePage({
  searchParams,
}: {
  searchParams: Promise<{ week?: string; employee?: string; view?: string; date?: string }>;
}) {
  const me = await requireUser("/schedule");
  const sp = await searchParams;
  const settings = await getOrgSettings(me.organizationId);
  const tz = settings.timezone;
  const mine = await getMyEmployee(me, tz);
  const today = dayKey(new Date(), tz);
  const hrUser = can(me, "discipline.manage");

  const viewMode = sp.view === "weekly" ? "weekly" : sp.view === "monthly" ? "monthly" : "daily";
  const activeDate = sp.date && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) ? sp.date : today;

  // Determine date ranges based on view mode
  const ws = weekStart(sp.week && /^\d{4}-\d{2}-\d{2}$/.test(sp.week) ? sp.week : activeDate);
  const weekDays = daysBetween(ws, addDays(ws, 6));

  let rangeStart = ws;
  let rangeEnd = weekDays[6];
  let daysToLoad: string[] = weekDays;
  let rangeLabel = `${formatDay(ws, { month: "short", day: "numeric" })} – ${formatDay(weekDays[6], { month: "short", day: "numeric", year: "numeric" })}`;

  if (viewMode === "monthly") {
    rangeStart = `${activeDate.slice(0, 7)}-01`;
    rangeEnd = addDays(rangeStart, 30);
    daysToLoad = daysBetween(rangeStart, rangeEnd);
    rangeLabel = formatDay(activeDate, { month: "long", year: "numeric" });
  } else if (viewMode === "daily") {
    rangeLabel = formatDay(activeDate, { weekday: "short", month: "short", day: "numeric", year: "numeric" });
  }

  const canEdit = can(me, "team.manage") || can(me, "schedule.plan_all");
  const scope = await employeeScope(me, mine.id);

  const [people, shifts] = await Promise.all([
    prisma.employee.findMany({
      where: { AND: [scope, { status: { not: "SEPARATED" } }, sp.employee ? { id: sp.employee } : {}] },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        employeeNo: true,
        managerId: true,
        scheduleLinked: true,
        flexible: true,
        position: { select: { title: true } },
        department: { select: { name: true } },
      },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
      take: 300,
    }),
    canEdit ? prisma.shiftTemplate.findMany({ where: { organizationId: me.organizationId, archivedAt: null }, orderBy: { startTime: "asc" } }) : [],
  ]);

  const peopleIds = people.map((p) => p.id);

  const [sched, teamDtr, events, leaves, dtrApprovalsMap, disciplinaryRecords] = await Promise.all([
    loadSchedules(me.organizationId, peopleIds, rangeStart, rangeEnd),
    loadTeamDtr(me.organizationId, peopleIds, rangeStart, rangeEnd, tz, settings.graceMinutes),
    prisma.timeEvent.findMany({
      where: {
        organizationId: me.organizationId,
        employeeId: { in: peopleIds },
        voidedAt: null,
        at: {
          gte: zonedTimeToUtc(addDays(rangeStart, -1), 0, tz),
          lt: zonedTimeToUtc(addDays(rangeEnd, 2), 0, tz),
        },
      },
      include: { stampType: { select: { name: true, icon: true, page: true } } },
      orderBy: { at: "asc" },
    }),
    prisma.leaveRequest.findMany({
      where: {
        organizationId: me.organizationId,
        employeeId: { in: peopleIds },
        status: "APPROVED",
        startDate: { lte: dbDate(rangeEnd) },
        endDate: { gte: dbDate(rangeStart) },
      },
      select: { employeeId: true, startDate: true, endDate: true },
    }),
    loadDtrApprovals(me.organizationId, peopleIds, daysToLoad),
    loadDisciplinaryActions({
      organizationId: me.organizationId,
      actorEmployeeId: mine.id,
      subordinateIds: peopleIds,
      isHr: hrUser,
    }),
  ]);

  const eventsByEmpAndDay = new Map<string, typeof events>();
  for (const e of events) {
    const k = `${e.employeeId}:${dayKey(e.at, tz)}`;
    eventsByEmpAndDay.set(k, [...(eventsByEmpAndDay.get(k) ?? []), e]);
  }

  const leaveSetByEmp = new Map<string, Set<string>>();
  for (const l of leaves) {
    const set = leaveSetByEmp.get(l.employeeId) ?? new Set<string>();
    daysBetween(keyOfDbDate(l.startDate), keyOfDbDate(l.endDate)).forEach((d) => set.add(d));
    leaveSetByEmp.set(l.employeeId, set);
  }

  const resolved = new Map(people.map((p) => [p.id, resolvePerson(sched.get(p.id), weekDays)]));
  const uncovered = people.filter((p) => !p.flexible && !hasRegular(sched.get(p.id)?.regulars ?? [], today));

  const makeLink = (params: Record<string, string>) => {
    const current = new URLSearchParams({
      view: viewMode,
      date: activeDate,
      ...(sp.week ? { week: sp.week } : {}),
      ...(sp.employee ? { employee: sp.employee } : {}),
      ...params,
    });
    return `/schedule?${current.toString()}`;
  };

  let prevLink = "";
  let nextLink = "";
  let todayLink = "";

  if (viewMode === "daily") {
    prevLink = makeLink({ date: addDays(activeDate, -1) });
    nextLink = makeLink({ date: addDays(activeDate, 1) });
    todayLink = makeLink({ date: today });
  } else if (viewMode === "weekly") {
    prevLink = makeLink({ date: addDays(ws, -7), week: addDays(ws, -7) });
    nextLink = makeLink({ date: addDays(ws, 7), week: addDays(ws, 7) });
    todayLink = makeLink({ date: today, week: weekStart(today) });
  } else {
    prevLink = makeLink({ date: addDays(rangeStart, -15) });
    nextLink = makeLink({ date: addDays(rangeEnd, 2) });
    todayLink = makeLink({ date: today });
  }

  const shiftOpts = shifts.map((s) => ({ id: s.id, label: `${s.name} (${s.startTime}–${s.endTime})` }));
  const personOpts = people.map((p) => ({ id: p.id, label: `${p.lastName}, ${p.firstName}` }));
  const nameOf = new Map(people.map((p) => [p.id, `${p.firstName} ${p.lastName}`]));
  const rows = people.map((p) => ({ id: p.id, managerId: p.managerId, scheduleLinked: p.scheduleLinked }));
  const leaders = [...new Set(people.map((p) => p.managerId).filter((m): m is string => !!m && nameOf.has(m)))];
  const teams: Team[] = leaders.map((id) => ({ id, label: `${nameOf.get(id)}'s team`, members: teamOf(rows, id) }));

  // Convert people into DownlinePerson format with hierarchy classification
  const downlinePeople: DownlinePerson[] = people
    .map((p) => ({
      id: p.id,
      employeeNo: p.employeeNo,
      firstName: p.firstName,
      lastName: p.lastName,
      managerId: p.managerId,
      positionTitle: p.position?.title ?? null,
      departmentName: p.department?.name ?? null,
      isDirectSubordinate: p.managerId === mine.id,
      isIndirectSubordinate: p.id !== mine.id && p.managerId !== mine.id,
      isSelf: p.id === mine.id,
    }))
    .sort((a, b) => {
      // Current user first, then direct subordinates, then indirect
      if (a.isSelf) return -1;
      if (b.isSelf) return 1;
      if (a.isDirectSubordinate && !b.isDirectSubordinate) return -1;
      if (!a.isDirectSubordinate && b.isDirectSubordinate) return 1;
      return a.lastName.localeCompare(b.lastName);
    });

  // Build attendance behavior list from teamDtr
  const attendanceList: DayAttendanceBehavior[] = [];
  for (const p of people) {
    const dtrDays = teamDtr.get(p.id) ?? [];
    for (const dayItem of dtrDays) {
      const scheduledMins = dayItem.shift ? 8 * 60 : 8 * 60;
      const adherence =
        dayItem.status === "PRESENT"
          ? Math.min(100, Math.round((dayItem.workedMinutes / scheduledMins) * 100))
          : dayItem.status === "ABSENT"
          ? 0
          : 100;

      attendanceList.push({
        employeeId: p.id,
        dayKey: dayItem.day,
        shiftName: dayItem.shift ? "Regular Shift" : null,
        shiftTime: dayItem.shift ? `${dayItem.shift.startTime}–${dayItem.shift.endTime}` : null,
        clockIn: dayItem.firstIn ? formatTime(dayItem.firstIn, tz) : null,
        clockOut: dayItem.lastOut ? formatTime(dayItem.lastOut, tz) : null,
        workedMinutes: dayItem.workedMinutes,
        lateMinutes: dayItem.lateMinutes,
        undertimeMinutes: dayItem.undertimeMinutes,
        overtimeMinutes: dayItem.overtimeMinutes,
        status: dayItem.status,
        adherencePercent: adherence,
        onLeave: dayItem.status === "LEAVE",
        isRestDay: dayItem.status === "DAY_OFF",
      });
    }
  }

  const approvalsList = Array.from(dtrApprovalsMap.values());

  const weeklyGridNode = people.length > 0 ? (
    <Card className="overflow-x-auto p-0">
      <div className="border-b border-line px-4 py-3 bg-surface/80 flex items-center justify-between">
        <div>
          <h3 className="font-bold text-ink">
            Weekly Visual Shift Grid ({formatDay(ws, { month: "short", day: "numeric" })} – {formatDay(weekDays[6], { month: "short", day: "numeric", year: "numeric" })})
          </h3>
          <p className="text-xs text-muted">Shift plans vs completed punch transactions · Hover pencil to edit/swap shifts</p>
        </div>
        {canEdit && <CopyWeekForm weekStart={ws} peopleIds={people.map((p) => p.id)} />}
      </div>
      <table className="block w-full text-sm md:table md:min-w-176">
        <thead className="hidden md:table-header-group">
          <tr className="border-b border-line text-left text-muted">
            <th className="px-4 py-3 font-medium">Person</th>
            {weekDays.map((d) => (
              <th key={d} className={`px-2 py-3 text-center font-medium ${d === today ? "text-brand" : ""}`}>
                {formatDay(d, { weekday: "short", day: "numeric" })}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="block divide-y divide-line md:table-row-group">
          {people.map((p) => {
            const regs = sched.get(p.id)?.regulars ?? [];
            const cur = [...regs].reverse().find((r) => r.effectiveFrom <= today);
            const dtrDays = teamDtr.get(p.id) ?? [];

            return (
              <tr key={p.id} className="block px-3 py-3 md:table-row md:p-0">
                <td className="block pb-2 md:table-cell md:px-4 md:py-2.5">
                  <p className="font-medium">
                    {p.lastName}, {p.firstName}
                  </p>
                  {p.flexible ? (
                    <p className="mt-0.5 flex flex-wrap items-center gap-1.5">
                      <Badge tone="success">Flexible schedule</Badge>
                      <span className="text-xs text-muted">Min 8h/day</span>
                    </p>
                  ) : (
                    <p className="text-xs text-muted">
                      {cur ? `${cur.shift.name} · ${describeDays(cur.workDays)}` : "No regular schedule"}
                    </p>
                  )}
                  {/* Whether this person still follows their leader's regular schedule, and the way back if they were changed alone. */}
                  {p.managerId && nameOf.has(p.managerId) && !p.flexible &&
                    (p.scheduleLinked ? (
                      <p className="mt-0.5"><Badge tone="brand">Follows {nameOf.get(p.managerId)!.split(" ")[0]}</Badge></p>
                    ) : (
                      <p className="mt-0.5 flex flex-wrap items-center gap-2"><Badge tone="warning">Custom</Badge>{canEdit && <RelinkButton employeeId={p.id} />}</p>
                    ))}
                </td>
                {weekDays.map((d) => {
                  const r = resolved.get(p.id)?.get(d);
                  const dtrDay = dtrDays.find((x) => x.day === d);
                  const dayEvs = eventsByEmpAndDay.get(`${p.id}:${d}`) ?? [];
                  const hasLeave = leaveSetByEmp.get(p.id)?.has(d);
                  const isFinished = !!(dtrDay?.firstIn && dtrDay?.lastOut);
                  const isInProgress = !!(dtrDay?.firstIn && !dtrDay?.lastOut && d <= today);
                  const hasActivity = isFinished || isInProgress || dayEvs.length > 0;

                  const activity: CellActivity | null = hasActivity
                    ? {
                        firstIn: dtrDay?.firstIn ? formatTime(dtrDay.firstIn, tz) : null,
                        lastOut: dtrDay?.lastOut ? formatTime(dtrDay.lastOut, tz) : null,
                        workedMinutes: dtrDay?.workedMinutes ?? 0,
                        workedDuration: formatDuration(dtrDay?.workedMinutes ?? 0),
                        isFinished,
                        isInProgress,
                        events: dayEvs.map((ev) => ({
                          type: ev.type,
                          name:
                            ev.stampType?.name ??
                            (ev.type === "IN" ? "Time In" : ev.type === "OUT" ? "Time Out" : "Pause"),
                          icon: ev.stampType?.icon ?? (ev.type === "IN" ? "play" : ev.type === "OUT" ? "stop" : "pause"),
                          time: formatTime(ev.at, tz),
                          note: ev.note,
                        })),
                        pauses: dtrDay?.pauses.map((pa) => ({
                          name: pa.name,
                          count: pa.count,
                          minutes: pa.minutes,
                        })),
                      }
                    : null;

                  return (
                    <td
                      key={d}
                      className="flex items-center gap-3 border-t border-line/60 py-1.5 md:table-cell md:border-0 md:px-1.5 md:py-2 md:text-center"
                    >
                      <span className={`w-14 shrink-0 text-xs font-medium md:hidden ${d === today ? "text-brand" : "text-muted"}`}>
                        {formatDay(d, { weekday: "short", day: "numeric" })}
                      </span>
                      <div className="min-w-0 flex-1">
                        <CellEditor
                          employeeId={p.id}
                          day={d}
                          weekday={new Date(`${d}T00:00:00Z`).getUTCDay()}
                          shifts={shiftOpts}
                          locked={!canEdit || (d < today && !can(me, "schedule.edit_past"))}
                          activity={activity}
                        >
                          {r?.shift ? (
                            <span
                              className={`inline-flex flex-col items-center justify-center rounded-lg px-2 py-1 text-xs font-semibold ${
                                r.source === "override"
                                  ? "border border-warning/40 bg-warning/15 text-warning ring-1 ring-warning/40"
                                  : "border border-brand/20 bg-brand/10 text-brand"
                              }`}
                            >
                              <span className="whitespace-nowrap">
                                {r.shift.startTime}–{r.shift.endTime}
                              </span>
                              {isFinished && (
                                <span className="text-[10px] font-medium text-emerald-700 tabular-nums">
                                  <Icon name="ok" className="inline h-3.5 w-3.5" /> {activity?.workedDuration}
                                </span>
                              )}
                            </span>
                          ) : hasLeave ? (
                            <span className="inline-block rounded-lg border border-purple-200 bg-purple-50 px-2 py-1 text-xs font-semibold text-purple-700">
                              Leave
                            </span>
                          ) : r ? (
                            // A day changed on its own stays highlighted, also when the change is a day off.
                            <span className={`inline-block rounded-lg px-2 py-1 text-xs font-semibold ${r.source === "override" ? "border border-warning/40 bg-warning/15 text-warning ring-1 ring-warning/40" : "text-muted"}`}>Off</span>
                          ) : (
                            <span className="inline-block rounded-lg px-2 py-1 text-xs text-muted/50">—</span>
                          )}
                        </CellEditor>
                      </div>
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </Card>
  ) : null;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        title="Schedule & Subordinate Behaviors"
        subtitle={
          canEdit
            ? "100% accurate downline schedules, attendance behaviors, two-tier DTR approvals, and disciplinary notice routing."
            : "Your planned and actual schedule and attendance behavior record."
        }
      />

      <ScheduleTabs active="/schedule" leader={canEdit} />

      {canEdit && uncovered.length > 0 && (
        <div role="status" className="rounded-2xl border border-warning/40 bg-warning/10 p-4 text-sm">
          <p className="font-semibold text-warning">
            {uncovered.length} {uncovered.length === 1 ? "person has" : "people have"} no regular schedule
          </p>
          <p className="mt-1 text-muted">
            Late, undertime and overtime cannot be measured for them until one is set.{" "}
            {uncovered
              .slice(0, 6)
              .map((p) => `${p.firstName} ${p.lastName}`)
              .join(", ")}
            {uncovered.length > 6 ? ` and ${uncovered.length - 6} more` : ""}.
          </p>
        </div>
      )}

      {/* Downline Schedules, 100% Accurate Behaviors, Two-Tier Approval & Disciplinary Hub */}
      <ScheduleDownlineView
        currentEmployeeId={mine.id}
        isHr={hrUser}
        people={downlinePeople}
        attendanceList={attendanceList}
        approvalsList={approvalsList}
        disciplinaryRecords={disciplinaryRecords}
        viewMode={viewMode}
        activeDate={activeDate}
        days={daysToLoad}
        prevLink={prevLink}
        nextLink={nextLink}
        todayLink={todayLink}
        rangeLabel={rangeLabel}
        weeklyPlannerNode={weeklyGridNode}
      />

      {/* Schedule Configuration Forms */}
      {canEdit && people.length > 0 && (
        <div className="grid gap-6 lg:grid-cols-2 mt-8">
          <Card>
            <h2 className="mb-1 text-lg font-semibold">Regular weekly schedule</h2>
            <p className="mb-4 text-sm text-muted">
              Set once and it repeats every week. Changing a leader&apos;s schedule updates everyone who follows them.
            </p>
            <RegularScheduleForm people={personOpts} teams={teams} shifts={shiftOpts} from={today} preselect={sp.employee} />
          </Card>
          <Card>
            <h2 className="mb-1 text-lg font-semibold">Change specific days</h2>
            <p className="mb-4 text-sm text-muted">
              A swap, an extra shift or a day off. This sits on top of the regular schedule.
              {can(me, "schedule.edit_past") ? "" : " You can change today and later."}
            </p>
            <ScheduleForm
              people={personOpts}
              teams={teams}
              shifts={shiftOpts}
              from={ws > today ? ws : today}
              to={weekDays[6] > today ? weekDays[6] : addDays(today, 6)}
              preselect={sp.employee}
            />
          </Card>
        </div>
      )}
    </div>
  );
}
