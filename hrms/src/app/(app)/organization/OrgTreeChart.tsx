"use client";

import Link from "next/link";
import { useState, useMemo, useCallback } from "react";
import { Badge, Card, inputClass, ghostClass } from "@/components/ui";
import { LEVEL_LABEL } from "@/lib/defaults";

export type OrgPerson = {
  id: string;
  employeeNo: string;
  firstName: string;
  lastName: string;
  managerId: string | null;
  photoKey: string | null;
  department: { name: string } | null;
  position: { title: string; level: string } | null;
  userRole?: string | null;
};

const LEVEL_TONE: Record<string, string> = {
  EXECUTIVE: "border-purple-500/40 bg-purple-500/5 text-purple-700 dark:text-purple-300",
  DEPT_HEAD: "border-blue-500/40 bg-blue-500/5 text-blue-700 dark:text-blue-300",
  ASSISTANT_HEAD: "border-sky-500/40 bg-sky-500/5 text-sky-700 dark:text-sky-300",
  MANAGER: "border-emerald-500/40 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300",
  TEAM_LEAD: "border-amber-500/40 bg-amber-500/5 text-amber-700 dark:text-amber-300",
  ENTRY: "border-line bg-surface text-muted",
};

export function OrgTreeChart({
  people,
  myEmployeeId,
}: {
  people: OrgPerson[];
  myEmployeeId: string;
}) {
  const [query, setQuery] = useState("");
  const [focusedRootId, setFocusedRootId] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => {
    // By default expand top 2 levels
    const initial = new Set<string>();
    for (const p of people) {
      if (!p.managerId) initial.add(p.id);
    }
    for (const p of people) {
      if (p.managerId && initial.has(p.managerId)) initial.add(p.id);
    }
    return initial;
  });

  // Index people and maps
  const peopleById = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);

  // kidsMap: managerId -> child people
  const kidsMap = useMemo(() => {
    const map = new Map<string, OrgPerson[]>();
    for (const p of people) {
      if (p.managerId) {
        map.set(p.managerId, [...(map.get(p.managerId) ?? []), p]);
      }
    }
    return map;
  }, [people]);

  // Calculate transitive downline for every person
  const downlineCounts = useMemo(() => {
    const counts = new Map<string, { direct: number; total: number }>();

    function compute(id: string): number {
      const children = kidsMap.get(id) ?? [];
      let total = children.length;
      for (const child of children) {
        total += compute(child.id);
      }
      counts.set(id, { direct: children.length, total });
      return total;
    }

    for (const p of people) {
      compute(p.id);
    }
    return counts;
  }, [people, kidsMap]);

  // Upline path generator
  const getUplineChain = useCallback((id: string): OrgPerson[] => {
    const chain: OrgPerson[] = [];
    let curr = peopleById.get(id);
    while (curr?.managerId) {
      curr = peopleById.get(curr.managerId);
      if (curr) chain.unshift(curr);
    }
    return chain;
  }, [peopleById]);

  // Search filtering: if query is set, find matching IDs and their ancestors
  const { matchedIds, autoExpandedAncestors } = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return { matchedIds: new Set<string>(), autoExpandedAncestors: new Set<string>() };

    const matches = new Set<string>();
    const ancestors = new Set<string>();

    for (const p of people) {
      const matchName = `${p.firstName} ${p.lastName}`.toLowerCase().includes(q);
      const matchTitle = p.position?.title.toLowerCase().includes(q) ?? false;
      const matchDept = p.department?.name.toLowerCase().includes(q) ?? false;
      const matchNo = p.employeeNo.toLowerCase().includes(q);

      if (matchName || matchTitle || matchDept || matchNo) {
        matches.add(p.id);
        // Expand all ancestors
        let curr = p.managerId;
        while (curr) {
          ancestors.add(curr);
          curr = peopleById.get(curr)?.managerId ?? null;
        }
      }
    }
    return { matchedIds: matches, autoExpandedAncestors: ancestors };
  }, [query, people, peopleById]);

  // Toggle node expansion
  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const expandAll = () => {
    setExpandedIds(new Set(people.map((p) => p.id)));
  };

  const collapseAll = () => {
    setExpandedIds(new Set());
  };

  // Determine top roots to display
  const roots = useMemo(() => {
    if (focusedRootId) {
      const rootPerson = peopleById.get(focusedRootId);
      return rootPerson ? [rootPerson] : [];
    }
    // Organization-level roots: people who have no manager OR whose manager is not in the system
    return people.filter((p) => !p.managerId || !peopleById.has(p.managerId));
  }, [people, focusedRootId, peopleById]);

  // Focused breadcrumbs
  const breadcrumbs = useMemo(() => {
    if (!focusedRootId) return [];
    const root = peopleById.get(focusedRootId);
    if (!root) return [];
    return [...getUplineChain(focusedRootId), root];
  }, [focusedRootId, peopleById, getUplineChain]);

  return (
    <Card className="space-y-4">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xl" aria-hidden>🌳</span>
            <h2 className="text-lg font-semibold text-ink">Organization & Downline Tree Chart</h2>
          </div>
          <p className="text-xs text-muted">
            Hierarchical upline and downline structure. Managers see all activity and records of their entire subtree below.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {myEmployeeId && peopleById.has(myEmployeeId) && (
            <button
              onClick={() => setFocusedRootId(focusedRootId === myEmployeeId ? null : myEmployeeId)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                focusedRootId === myEmployeeId
                  ? "border-brand bg-brand text-brand-ink"
                  : "border-line bg-surface text-ink hover:border-brand"
              }`}
            >
              {focusedRootId === myEmployeeId ? "✓ Viewing My Downline" : "👥 Focus on My Downline"}
            </button>
          )}

          <button onClick={expandAll} className={ghostClass}>
            Expand All
          </button>
          <button onClick={collapseAll} className={ghostClass}>
            Collapse All
          </button>
        </div>
      </div>

      {/* Search & Breadcrumbs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="w-full sm:w-72">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search employee, title, or department..."
            className={inputClass}
          />
        </div>

        {/* Breadcrumb Navigation when focused */}
        {focusedRootId && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <button
              onClick={() => setFocusedRootId(null)}
              className="font-medium text-brand hover:underline"
            >
              Entire Organization
            </button>
            {breadcrumbs.map((p, idx) => (
              <span key={p.id} className="flex items-center gap-1.5">
                <span className="text-muted">/</span>
                {idx === breadcrumbs.length - 1 ? (
                  <span className="font-bold text-ink">{p.firstName} {p.lastName} (Active Downline)</span>
                ) : (
                  <button
                    onClick={() => setFocusedRootId(p.id)}
                    className="font-medium text-brand hover:underline"
                  >
                    {p.firstName} {p.lastName}
                  </button>
                )}
              </span>
            ))}
            <button
              onClick={() => setFocusedRootId(null)}
              className="ml-2 rounded bg-line/60 px-2 py-0.5 text-[10px] font-semibold text-muted hover:text-ink"
            >
              Reset to Full Tree
            </button>
          </div>
        )}
      </div>

      {query && (
        <p className="text-xs text-muted">
          Found <span className="font-semibold text-ink">{matchedIds.size}</span> matches for &ldquo;{query}&rdquo;. Matched branches are automatically expanded and highlighted.
        </p>
      )}

      {/* Tree Container */}
      <div className="overflow-x-auto rounded-xl border border-line bg-surface/50 p-4">
        {roots.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted">No employees found in the organizational tree.</p>
        ) : (
          <div className="space-y-4">
            {roots.map((root) => (
              <TreeNode
                key={root.id}
                person={root}
                peopleById={peopleById}
                kidsMap={kidsMap}
                downlineCounts={downlineCounts}
                expandedIds={expandedIds}
                matchedIds={matchedIds}
                autoExpandedAncestors={autoExpandedAncestors}
                toggleExpand={toggleExpand}
                setFocusedRootId={setFocusedRootId}
                focusedRootId={focusedRootId}
                depth={0}
              />
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}

function TreeNode({
  person,
  peopleById,
  kidsMap,
  downlineCounts,
  expandedIds,
  matchedIds,
  autoExpandedAncestors,
  toggleExpand,
  setFocusedRootId,
  focusedRootId,
  depth,
}: {
  person: OrgPerson;
  peopleById: Map<string, OrgPerson>;
  kidsMap: Map<string, OrgPerson[]>;
  downlineCounts: Map<string, { direct: number; total: number }>;
  expandedIds: Set<string>;
  matchedIds: Set<string>;
  autoExpandedAncestors: Set<string>;
  toggleExpand: (id: string) => void;
  setFocusedRootId: (id: string | null) => void;
  focusedRootId: string | null;
  depth: number;
}) {
  const children = kidsMap.get(person.id) ?? [];
  const stats = downlineCounts.get(person.id) ?? { direct: 0, total: 0 };
  const hasKids = children.length > 0;
  const manager = person.managerId ? peopleById.get(person.managerId) : null;

  // Auto expand if ancestor of a search match
  const isExpanded = expandedIds.has(person.id) || autoExpandedAncestors.has(person.id);
  const isMatch = matchedIds.has(person.id);
  const isFocused = focusedRootId === person.id;

  const levelKey = person.position?.level ?? "ENTRY";
  const levelClass = LEVEL_TONE[levelKey] ?? LEVEL_TONE.ENTRY;
  const levelLabel = (LEVEL_LABEL as Record<string, string>)[levelKey] ?? levelKey;

  const initials = `${person.firstName[0] ?? ""}${person.lastName[0] ?? ""}`.toUpperCase();

  return (
    <div className="relative">
      {/* Node Card */}
      <div
        className={`group relative flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3 shadow-xs transition ${
          isMatch
            ? "border-amber-500 bg-amber-500/10 ring-2 ring-amber-500/30"
            : isFocused
            ? "border-brand bg-brand/10 ring-2 ring-brand/30"
            : levelClass
        }`}
      >
        {/* Left: Avatar, Name, Position, Department, Reports-To */}
        <div className="flex min-w-0 items-center gap-3">
          {/* Avatar / Initials */}
          {person.photoKey ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={`/employees/${person.id}/photo?v=${person.photoKey.slice(-8)}`}
              alt={person.firstName}
              className="h-10 w-10 shrink-0 rounded-full object-cover shadow-xs"
            />
          ) : (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-line font-bold text-ink shadow-xs text-xs">
              {initials}
            </div>
          )}

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/employees/${person.id}`}
                className="font-semibold text-ink hover:text-brand hover:underline"
              >
                {person.firstName} {person.lastName}
              </Link>
              <span className="text-xs text-muted font-mono">{person.employeeNo}</span>
              {isFocused && <Badge tone="brand">Focus Root</Badge>}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-medium text-ink">
                {person.position?.title ?? "No position"}
              </span>
              <span className="text-muted">·</span>
              <span className="text-muted">
                {person.department?.name ?? "No department"}
              </span>
              <span className="rounded-full bg-line/60 px-2 py-0.2 text-[10px] font-semibold uppercase tracking-wider text-muted">
                {levelLabel}
              </span>
            </div>

            {/* Explicit Reports-To or Executive Badge */}
            {manager ? (
              <div className="mt-1 flex items-center gap-1.5 text-xs text-muted">
                <span className="text-brand font-bold">↳</span>
                <span>Reports to:</span>
                <Link
                  href={`/employees/${manager.id}`}
                  className="font-medium text-ink hover:text-brand hover:underline"
                >
                  {manager.firstName} {manager.lastName}
                </Link>
                {manager.position?.title && (
                  <span className="text-muted">({manager.position.title})</span>
                )}
              </div>
            ) : (
              <div className="mt-1 flex items-center gap-1.5 text-xs font-medium text-purple-700 dark:text-purple-300">
                <span>👑</span>
                <span>Executive Leadership / Top Leader</span>
              </div>
            )}
          </div>
        </div>

        {/* Right: Downline Stats & Interactive Actions */}
        <div className="flex items-center gap-2 shrink-0">
          {hasKids ? (
            <div className="flex items-center gap-1.5 text-xs">
              <span className="rounded-md bg-surface border border-line px-2 py-1 font-semibold text-ink">
                👤 {stats.direct} direct
              </span>
              <span className="rounded-md bg-brand/10 border border-brand/20 px-2 py-1 font-semibold text-brand">
                👥 {stats.total} in downline
              </span>
            </div>
          ) : (
            <span className="text-xs text-muted italic">Individual Contributor</span>
          )}

          {/* Quick Focus Button */}
          {hasKids && (
            <button
              onClick={() => setFocusedRootId(isFocused ? null : person.id)}
              title={isFocused ? "Clear focus" : "Focus on this employee's downline tree"}
              className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                isFocused
                  ? "border-brand bg-brand text-brand-ink"
                  : "border-line bg-surface text-muted hover:border-brand hover:text-brand"
              }`}
            >
              {isFocused ? "Reset Focus" : "🎯 Focus Downline"}
            </button>
          )}

          {/* Expand / Collapse Toggle Button */}
          {hasKids && (
            <button
              onClick={() => toggleExpand(person.id)}
              className="flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1 text-xs font-semibold text-ink hover:border-brand hover:bg-bg transition"
              aria-label={isExpanded ? "Collapse downline" : "Expand downline"}
            >
              <span>{isExpanded ? "▲" : "▼"}</span>
              <span>{isExpanded ? "Hide" : `Show (${children.length})`}</span>
            </button>
          )}

          {/* Link to DTR */}
          <Link
            href={`/dtr?employee=${person.id}`}
            className="rounded-lg border border-line bg-surface px-2 py-1 text-xs font-medium text-muted hover:border-brand hover:text-brand transition"
            title="Inspect attendance and activity logs"
          >
            DTR
          </Link>
        </div>
      </div>

      {/* Children Subtree with Branch Connectors */}
      {hasKids && isExpanded && (
        <div className="mt-2 ml-5 space-y-2 border-l-2 border-line/80 pl-4 transition-all">
          {children.map((child) => (
            <TreeNode
              key={child.id}
              person={child}
              peopleById={peopleById}
              kidsMap={kidsMap}
              downlineCounts={downlineCounts}
              expandedIds={expandedIds}
              matchedIds={matchedIds}
              autoExpandedAncestors={autoExpandedAncestors}
              toggleExpand={toggleExpand}
              setFocusedRootId={setFocusedRootId}
              focusedRootId={focusedRootId}
              depth={depth + 1}
            />
          ))}
        </div>
      )}
    </div>
  );
}
