"use client";

import Link from "next/link";
import { useState, useMemo } from "react";
import { Badge, Card, Stat, inputClass, ghostClass } from "@/components/ui";
import { AddDepartmentForm, SuggestionButton } from "./OrgForms";
import { setDepartmentArchived } from "./actions";

export type DeptItem = {
  id: string;
  name: string;
  parentId: string | null;
  archivedAt: Date | null;
  _count: { employees: number };
};

export type DeptHead = {
  id: string;
  firstName: string;
  lastName: string;
  department: { name: string } | null;
  position: { title: string } | null;
  _count: { reports: number };
};

export function DepartmentsView({
  departments,
  suggestedDepts,
  heads,
}: {
  departments: DeptItem[];
  suggestedDepts: string[];
  heads: DeptHead[];
}) {
  const [query, setQuery] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);

  const active = useMemo(() => departments.filter((d) => !d.archivedAt), [departments]);
  const archived = useMemo(() => departments.filter((d) => d.archivedAt), [departments]);

  const deptMap = useMemo(() => new Map(departments.map((d) => [d.id, d])), [departments]);
  const headByDept = useMemo(() => {
    const map = new Map<string, DeptHead>();
    for (const h of heads) {
      if (h.department?.name) {
        map.set(h.department.name, h);
      }
    }
    return map;
  }, [heads]);

  const totalEmployees = useMemo(
    () => active.reduce((acc, d) => acc + d._count.employees, 0),
    [active]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return active;
    return active.filter((d) => d.name.toLowerCase().includes(q));
  }, [active, query]);

  return (
    <div className="space-y-6">
      {/* Overview Stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Active Departments" value={active.length} tone="brand" />
        <Stat label="Assigned Employees" value={totalEmployees} tone="success" />
        <Stat
          label="Department Heads"
          value={heads.length}
          hint={`${heads.length} assigned`}
        />
        <Stat
          label="Sub-units / Branches"
          value={active.filter((d) => d.parentId).length}
          hint="Nested divisions"
        />
      </div>

      {/* Action Bar & Controls */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-ink flex items-center gap-2">
              <span>🏢</span> Department Directory
            </h2>
            <p className="text-xs text-muted">
              Organized functional divisions and sub-units. Employees belong to one department.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowAddForm(!showAddForm)}
              className="rounded-lg border border-brand bg-brand px-3.5 py-1.5 text-xs font-semibold text-brand-ink transition hover:opacity-90"
            >
              {showAddForm ? "✕ Close Form" : "＋ Add Department"}
            </button>
          </div>
        </div>

        {/* Search */}
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search department name..."
            className={`${inputClass} mt-0 min-w-0 flex-1`}
          />
          {query && (
            <button
              onClick={() => setQuery("")}
              className="rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-muted hover:text-ink"
            >
              Clear
            </button>
          )}
        </div>

        {/* Collapsible Add Department Form */}
        {showAddForm && (
          <div className="rounded-xl border border-line bg-surface/80 p-4 space-y-4">
            <h3 className="font-semibold text-sm text-ink">Add a New Department</h3>
            <AddDepartmentForm departments={active.map((d) => ({ id: d.id, name: d.name }))} />
            <SuggestionButton kind="departments" departments={suggestedDepts} />
          </div>
        )}
      </Card>

      {/* Department Cards Grid (Neat cards instead of one long raw list) */}
      {filtered.length === 0 ? (
        <Card className="text-center py-10">
          <p className="font-semibold text-ink">No departments found</p>
          <p className="text-xs text-muted mt-1">Try a different search term or add a department.</p>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((dept) => {
            const head = headByDept.get(dept.name);
            const parent = dept.parentId ? deptMap.get(dept.parentId) : null;
            const subDepts = active.filter((d) => d.parentId === dept.id);

            return (
              <div
                key={dept.id}
                className="flex flex-col justify-between rounded-2xl border border-line bg-surface p-4 shadow-xs transition hover:border-brand/40 hover:shadow-sm"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 border-b border-line pb-2.5">
                    <div className="min-w-0">
                      <h3 className="font-bold text-ink text-sm truncate">{dept.name}</h3>
                      {parent && (
                        <p className="text-[11px] text-muted truncate">
                          ↳ Part of <span className="font-medium text-ink">{parent.name}</span>
                        </p>
                      )}
                    </div>
                    <Badge tone={dept._count.employees > 0 ? "brand" : "neutral"}>
                      {dept._count.employees} {dept._count.employees === 1 ? "person" : "people"}
                    </Badge>
                  </div>

                  {/* Department Head Info */}
                  <div className="mt-3 space-y-1.5 text-xs">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                      Department Head
                    </p>
                    {head ? (
                      <div className="flex items-center justify-between rounded-lg bg-bg p-2">
                        <div className="min-w-0">
                          <Link
                            href={`/organization/heads/${head.id}`}
                            className="font-medium text-ink hover:text-brand hover:underline block truncate"
                          >
                            {head.firstName} {head.lastName}
                          </Link>
                          <p className="text-[11px] text-muted truncate">{head.position?.title ?? "Head"}</p>
                        </div>
                        <span className="text-[10px] text-muted shrink-0 font-medium">
                          {head._count.reports} direct
                        </span>
                      </div>
                    ) : (
                      <p className="text-xs text-muted italic bg-bg/50 rounded-lg p-2">
                        No head assigned yet
                      </p>
                    )}
                  </div>

                  {/* Sub-units if any */}
                  {subDepts.length > 0 && (
                    <div className="mt-3 text-xs">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-muted mb-1">
                        Sub-Units ({subDepts.length})
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {subDepts.map((sub) => (
                          <span
                            key={sub.id}
                            className="rounded bg-line/60 px-2 py-0.5 text-[11px] text-muted font-medium"
                          >
                            {sub.name}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Footer Quick Actions */}
                <div className="mt-4 pt-3 border-t border-line flex items-center justify-between text-xs">
                  <Link
                    href={`/employees?dept=${dept.id}`}
                    className="font-medium text-brand hover:underline"
                  >
                    View Members →
                  </Link>
                  <form action={setDepartmentArchived.bind(null, dept.id, true)}>
                    <button className={ghostClass} aria-label={`Archive ${dept.name}`}>
                      Archive
                    </button>
                  </form>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Archived Departments (Accordion) */}
      {archived.length > 0 && (
        <details className="rounded-xl border border-line bg-surface p-4">
          <summary className="cursor-pointer text-xs font-semibold text-muted hover:text-ink">
            Archived Departments ({archived.length})
          </summary>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {archived.map((d) => (
              <div
                key={d.id}
                className="flex items-center justify-between rounded-lg bg-bg px-3 py-2 text-xs text-muted"
              >
                <span className="font-medium">{d.name}</span>
                <form action={setDepartmentArchived.bind(null, d.id, false)}>
                  <button className="text-brand hover:underline">Restore</button>
                </form>
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
