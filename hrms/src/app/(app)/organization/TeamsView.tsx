"use client";

import Link from "next/link";
import { useState, useMemo } from "react";
import { Badge, Card, inputClass } from "@/components/ui";
import { LEVEL_LABEL } from "@/lib/defaults";
import type { OrgPerson } from "./OrgTreeChart";

export function TeamsView({
  people,
  myEmployeeId,
}: {
  people: OrgPerson[];
  myEmployeeId: string;
}) {
  const [query, setQuery] = useState("");
  const [selectedDept, setSelectedDept] = useState("");

  const peopleById = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);

  // Unique departments
  const departments = useMemo(() => {
    const set = new Set<string>();
    for (const p of people) {
      if (p.department?.name) set.add(p.department.name);
    }
    return Array.from(set).sort();
  }, [people]);

  // Kids map: managerId -> child people
  const kidsMap = useMemo(() => {
    const map = new Map<string, OrgPerson[]>();
    for (const p of people) {
      if (p.managerId) {
        map.set(p.managerId, [...(map.get(p.managerId) ?? []), p]);
      }
    }
    return map;
  }, [people]);

  // Teams: every employee who has direct reports forms a Team unit
  const teams = useMemo(() => {
    const list: {
      leader: OrgPerson;
      members: OrgPerson[];
      departmentName: string;
    }[] = [];

    for (const p of people) {
      const members = kidsMap.get(p.id);
      if (members && members.length > 0) {
        list.push({
          leader: p,
          members,
          departmentName: p.department?.name ?? members[0]?.department?.name ?? "General",
        });
      }
    }

    // Sort by leader name
    return list.sort((a, b) => `${a.leader.lastName} ${a.leader.firstName}`.localeCompare(`${b.leader.lastName} ${b.leader.firstName}`));
  }, [people, kidsMap]);

  // Executive / Top-level leaders without a manager
  const topLeaders = useMemo(() => {
    return people.filter((p) => !p.managerId || !peopleById.has(p.managerId));
  }, [people, peopleById]);

  // Filtered teams based on search & department
  const filteredTeams = useMemo(() => {
    const q = query.trim().toLowerCase();
    return teams.filter((t) => {
      const matchesDept = !selectedDept || t.departmentName === selectedDept;
      if (!matchesDept) return false;

      if (!q) return true;

      const leaderMatch = `${t.leader.firstName} ${t.leader.lastName}`.toLowerCase().includes(q) ||
        (t.leader.position?.title.toLowerCase().includes(q) ?? false);
      const memberMatch = t.members.some((m) =>
        `${m.firstName} ${m.lastName}`.toLowerCase().includes(q) ||
        (m.position?.title.toLowerCase().includes(q) ?? false) ||
        m.employeeNo.toLowerCase().includes(q)
      );
      const deptMatch = t.departmentName.toLowerCase().includes(q);

      return leaderMatch || memberMatch || deptMatch;
    });
  }, [teams, query, selectedDept]);

  return (
    <div className="space-y-6">
      {/* Top Controls & Overview */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
          <div>
            <h2 className="text-lg font-semibold text-ink flex items-center gap-2">
              <span className="text-xl" aria-hidden>👥</span> Company Teams & Reporting Units
            </h2>
            <p className="text-xs text-muted">
              Direct visibility into who reports to whom and which employees collaborate in each functional team.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="rounded-lg bg-surface border border-line px-3 py-1 font-semibold text-ink">
              🏷️ {teams.length} Active Teams
            </span>
            <span className="rounded-lg bg-brand/10 border border-brand/20 px-3 py-1 font-semibold text-brand">
              👤 {people.length} Total People
            </span>
          </div>
        </div>

        {/* Search & Department Selector */}
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by team lead, member, or position..."
            className={`${inputClass} mt-0 min-w-0 flex-1 basis-64`}
          />
          <select
            value={selectedDept}
            onChange={(e) => setSelectedDept(e.target.value)}
            className={`${inputClass} mt-0 w-auto`}
            aria-label="Filter by department"
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
          {(query || selectedDept) && (
            <button
              onClick={() => { setQuery(""); setSelectedDept(""); }}
              className="rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-muted hover:text-ink"
            >
              Reset Filters
            </button>
          )}
        </div>
      </Card>

      {/* Top Leadership Overview Bar */}
      {topLeaders.length > 0 && !selectedDept && !query && (
        <div className="rounded-2xl border border-purple-500/30 bg-purple-500/5 p-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-purple-700 dark:text-purple-300 mb-3 flex items-center gap-1.5">
            <span>👑</span> Executive & Top Leadership Upline (No Higher Supervisor)
          </h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {topLeaders.map((lead) => {
              const myReports = kidsMap.get(lead.id) ?? [];
              const initials = `${lead.firstName[0] ?? ""}${lead.lastName[0] ?? ""}`.toUpperCase();
              return (
                <div key={lead.id} className="flex items-center justify-between rounded-xl border border-line bg-surface p-3 shadow-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-purple-500/20 font-bold text-xs text-purple-700">
                      {initials}
                    </div>
                    <div className="min-w-0">
                      <Link href={`/employees/${lead.id}`} className="font-semibold text-sm hover:text-brand truncate block">
                        {lead.firstName} {lead.lastName}
                      </Link>
                      <p className="text-xs text-muted truncate">{lead.position?.title ?? "Executive"}</p>
                    </div>
                  </div>
                  <Badge tone={myReports.length > 0 ? "brand" : "neutral"}>
                    {myReports.length} direct report{myReports.length === 1 ? "" : "s"}
                  </Badge>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Team Cards Grid (Neat 2-column or 3-column layout) */}
      {filteredTeams.length === 0 ? (
        <Card className="text-center py-12">
          <p className="font-semibold text-ink">No teams matched your filter</p>
          <p className="text-xs text-muted mt-1">Try clearing your search query or department selection.</p>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredTeams.map((team) => {
            const isMyTeam = team.leader.id === myEmployeeId;
            const initials = `${team.leader.firstName[0] ?? ""}${team.leader.lastName[0] ?? ""}`.toUpperCase();
            const levelKey = team.leader.position?.level ?? "ENTRY";
            const levelLabel = (LEVEL_LABEL as Record<string, string>)[levelKey] ?? levelKey;

            return (
              <div
                key={team.leader.id}
                className={`flex flex-col justify-between rounded-2xl border bg-surface p-5 shadow-xs transition hover:border-brand/50 ${
                  isMyTeam ? "border-brand ring-2 ring-brand/20 bg-brand/5" : "border-line"
                }`}
              >
                <div>
                  {/* Team Header: Supervisor / Lead */}
                  <div className="flex items-start justify-between gap-3 border-b border-line pb-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {team.leader.photoKey ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={`/employees/${team.leader.id}/photo?v=${team.leader.photoKey.slice(-8)}`}
                          alt={team.leader.firstName}
                          className="h-11 w-11 shrink-0 rounded-full object-cover shadow-xs"
                        />
                      ) : (
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand/10 font-bold text-sm text-brand shadow-xs">
                          {initials}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/employees/${team.leader.id}`}
                            className="font-bold text-ink hover:text-brand hover:underline truncate"
                          >
                            {team.leader.firstName} {team.leader.lastName}
                          </Link>
                          {isMyTeam && <Badge tone="brand">You Lead</Badge>}
                        </div>
                        <p className="text-xs text-ink font-medium truncate">
                          {team.leader.position?.title ?? "Team Leader"}
                        </p>
                        <p className="text-[11px] text-muted truncate">
                          {team.departmentName} · {levelLabel}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="rounded-full bg-brand/10 px-2.5 py-1 text-xs font-bold text-brand block">
                        {team.members.length} member{team.members.length === 1 ? "" : "s"}
                      </span>
                    </div>
                  </div>

                  {/* Team Members List */}
                  <div className="mt-3 space-y-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                      Direct Team Members (Reports to {team.leader.firstName})
                    </p>
                    <div className="divide-y divide-line rounded-xl border border-line bg-surface/60 overflow-hidden">
                      {team.members.map((member) => {
                        const mInitials = `${member.firstName[0] ?? ""}${member.lastName[0] ?? ""}`.toUpperCase();
                        const subKids = kidsMap.get(member.id) ?? [];
                        const hasSubTeam = subKids.length > 0;

                        return (
                          <div
                            key={member.id}
                            className="flex items-center justify-between p-2.5 text-xs hover:bg-bg/60 transition gap-2"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-line/80 font-bold text-[10px] text-muted">
                                {mInitials}
                              </div>
                              <div className="min-w-0">
                                <Link
                                  href={`/employees/${member.id}`}
                                  className="font-medium text-ink hover:text-brand hover:underline truncate block"
                                >
                                  {member.firstName} {member.lastName}
                                </Link>
                                <p className="text-[11px] text-muted truncate">
                                  {member.position?.title ?? "Staff"}
                                  {hasSubTeam && (
                                    <span className="ml-1.5 font-semibold text-brand">
                                      (Leads {subKids.length} sub-reports)
                                    </span>
                                  )}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <Link
                                href={`/dtr?employee=${member.id}`}
                                className="rounded px-2 py-0.5 text-[11px] font-medium border border-line text-muted hover:border-brand hover:text-brand"
                              >
                                DTR
                              </Link>
                              <Link
                                href={`/employees/${member.id}`}
                                className="rounded px-2 py-0.5 text-[11px] font-medium border border-line text-muted hover:border-brand hover:text-brand"
                              >
                                Profile
                              </Link>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Team Footer Actions */}
                <div className="mt-4 pt-3 border-t border-line flex items-center justify-between text-xs">
                  <span className="text-muted">
                    Reports to: {team.leader.managerId && peopleById.has(team.leader.managerId)
                      ? `${peopleById.get(team.leader.managerId)!.firstName} ${peopleById.get(team.leader.managerId)!.lastName}`
                      : "Company Executive"}
                  </span>
                  <Link
                    href={`/organization/heads/${team.leader.id}`}
                    className="font-medium text-brand hover:underline"
                  >
                    View Full Team Tree →
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
