"use client";

import Link from "next/link";
import { useState, useMemo } from "react";
import { Badge, Card, Stat, inputClass, ghostClass } from "@/components/ui";
import { LEVEL_LABEL } from "@/lib/defaults";
import { AddPositionForm, SuggestionButton } from "./OrgForms";
import { setPositionArchived } from "./actions";

export type PositionItem = {
  id: string;
  title: string;
  level: keyof typeof LEVEL_LABEL;
  archivedAt: Date | null;
  department: { name: string } | null;
  _count: { employees: number };
};

const LEVEL_BADGE_STYLE: Record<string, string> = {
  EXECUTIVE: "bg-purple-500/10 text-purple-700 border-purple-500/20",
  DEPT_HEAD: "bg-blue-500/10 text-blue-700 border-blue-500/20",
  ASSISTANT_HEAD: "bg-sky-500/10 text-sky-700 border-sky-500/20",
  MANAGER: "bg-emerald-500/10 text-emerald-700 border-emerald-500/20",
  TEAM_LEAD: "bg-amber-500/10 text-amber-700 border-amber-500/20",
  ENTRY: "bg-line/60 text-muted border-line",
};

export function PositionsView({
  positions,
  suggestedPositions,
  departments,
  levels,
}: {
  positions: PositionItem[];
  suggestedPositions: { title: string; level: string; department?: string }[];
  departments: { id: string; name: string }[];
  levels: { value: string; label: string }[];
}) {
  const [query, setQuery] = useState("");
  const [selectedLevel, setSelectedLevel] = useState("");
  const [selectedDept, setSelectedDept] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);

  const active = useMemo(() => positions.filter((p) => !p.archivedAt), [positions]);
  const archived = useMemo(() => positions.filter((p) => p.archivedAt), [positions]);

  const totalEmployees = useMemo(
    () => active.reduce((acc, p) => acc + p._count.employees, 0),
    [active]
  );

  const leadershipCount = useMemo(
    () => active.filter((p) => p.level === "EXECUTIVE" || p.level === "DEPT_HEAD" || p.level === "MANAGER" || p.level === "TEAM_LEAD").length,
    [active]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return active.filter((p) => {
      const matchQuery = !q || p.title.toLowerCase().includes(q) || (p.department?.name.toLowerCase().includes(q) ?? false);
      const matchLevel = !selectedLevel || p.level === selectedLevel;
      const matchDept = !selectedDept || p.department?.name === selectedDept;
      return matchQuery && matchLevel && matchDept;
    });
  }, [active, query, selectedLevel, selectedDept]);

  // Unique departments for filter dropdown
  const deptList = useMemo(() => {
    const set = new Set<string>();
    for (const p of active) {
      if (p.department?.name) set.add(p.department.name);
    }
    return Array.from(set).sort();
  }, [active]);

  return (
    <div className="space-y-6">
      {/* Overview Stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Active Positions" value={active.length} tone="brand" />
        <Stat label="Filled Positions" value={totalEmployees} tone="success" hint="Active employees" />
        <Stat label="Leadership Roles" value={leadershipCount} hint="Heads, Leads & Managers" />
        <Stat
          label="Unfilled Titles"
          value={active.filter((p) => p._count.employees === 0).length}
          hint="0 employees assigned"
        />
      </div>

      {/* Action Bar & Controls */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-ink flex items-center gap-2">
              <span>💼</span> Job Titles & Positions Directory
            </h2>
            <p className="text-xs text-muted">
              Defined job titles, organizational levels, and departmental alignments.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowAddForm(!showAddForm)}
              className="rounded-lg border border-brand bg-brand px-3.5 py-1.5 text-xs font-semibold text-brand-ink transition hover:opacity-90"
            >
              {showAddForm ? "✕ Close Form" : "＋ Add Position"}
            </button>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search position title..."
            className={`${inputClass} mt-0 min-w-0 flex-1 basis-56`}
          />
          <select
            value={selectedLevel}
            onChange={(e) => setSelectedLevel(e.target.value)}
            className={`${inputClass} mt-0 w-auto`}
            aria-label="Filter by level"
          >
            <option value="">All Levels</option>
            {levels.map((l) => (
              <option key={l.value} value={l.value}>{l.label}</option>
            ))}
          </select>
          <select
            value={selectedDept}
            onChange={(e) => setSelectedDept(e.target.value)}
            className={`${inputClass} mt-0 w-auto`}
            aria-label="Filter by department"
          >
            <option value="">All Departments</option>
            {deptList.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
          {(query || selectedLevel || selectedDept) && (
            <button
              onClick={() => { setQuery(""); setSelectedLevel(""); setSelectedDept(""); }}
              className="rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-muted hover:text-ink"
            >
              Clear
            </button>
          )}
        </div>

        {/* Collapsible Add Position Form */}
        {showAddForm && (
          <div className="rounded-xl border border-line bg-surface/80 p-4 space-y-4">
            <h3 className="font-semibold text-sm text-ink">Add a New Position</h3>
            <AddPositionForm departments={departments} levels={levels} />
            <SuggestionButton kind="positions" positions={suggestedPositions} />
          </div>
        )}
      </Card>

      {/* Position Cards Grid (Clean cards instead of one long raw list) */}
      {filtered.length === 0 ? (
        <Card className="text-center py-10">
          <p className="font-semibold text-ink">No positions found</p>
          <p className="text-xs text-muted mt-1">Try adjusting your filters or search keywords.</p>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((pos) => {
            const levelLabel = LEVEL_LABEL[pos.level] ?? pos.level;
            const badgeStyle = LEVEL_BADGE_STYLE[pos.level] ?? LEVEL_BADGE_STYLE.ENTRY;

            return (
              <div
                key={pos.id}
                className="flex flex-col justify-between rounded-2xl border border-line bg-surface p-4 shadow-xs transition hover:border-brand/40 hover:shadow-sm"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 border-b border-line pb-2.5">
                    <div className="min-w-0">
                      <h3 className="font-bold text-ink text-sm truncate" title={pos.title}>
                        {pos.title}
                      </h3>
                      <p className="text-[11px] text-muted truncate">
                        {pos.department ? pos.department.name : "Company-wide / General"}
                      </p>
                    </div>
                    <Badge tone={pos._count.employees > 0 ? "brand" : "neutral"}>
                      {pos._count.employees} {pos._count.employees === 1 ? "staff" : "staff"}
                    </Badge>
                  </div>

                  <div className="mt-3 flex items-center justify-between text-xs">
                    <span className={`inline-block rounded-md border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${badgeStyle}`}>
                      {levelLabel}
                    </span>
                    <span className="text-[11px] text-muted font-mono">
                      {pos._count.employees > 0 ? `${pos._count.employees} active` : "Open role"}
                    </span>
                  </div>
                </div>

                {/* Footer Quick Actions */}
                <div className="mt-4 pt-3 border-t border-line flex items-center justify-between text-xs">
                  <Link
                    href={`/employees?q=${encodeURIComponent(pos.title)}`}
                    className="font-medium text-brand hover:underline"
                  >
                    View Employees →
                  </Link>
                  <form action={setPositionArchived.bind(null, pos.id, true)}>
                    <button className={ghostClass} aria-label={`Archive ${pos.title}`}>
                      Archive
                    </button>
                  </form>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Archived Positions (Accordion) */}
      {archived.length > 0 && (
        <details className="rounded-xl border border-line bg-surface p-4">
          <summary className="cursor-pointer text-xs font-semibold text-muted hover:text-ink">
            Archived Positions ({archived.length})
          </summary>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {archived.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-lg bg-bg px-3 py-2 text-xs text-muted"
              >
                <div className="min-w-0 pr-2">
                  <span className="font-medium block truncate">{p.title}</span>
                  <span className="text-[10px] text-muted">{LEVEL_LABEL[p.level]}</span>
                </div>
                <form action={setPositionArchived.bind(null, p.id, false)}>
                  <button className="text-brand hover:underline shrink-0">Restore</button>
                </form>
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
