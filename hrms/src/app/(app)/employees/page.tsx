import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { getMyEmployee } from "@/lib/employees";
import { employeeScope, descendantIds } from "@/lib/scope";
import { can } from "@/lib/permissions";
import { dayKey, formatDay } from "@/lib/time";
import { getOrgSettings } from "@/lib/settings";
import { LEVEL_LABEL } from "@/lib/defaults";
import { Badge, EmptyState, PageHeader, inputClass, buttonClass } from "@/components/ui";
import { STATUS_LABEL, STATUS_TONE } from "@/lib/labels";
import { DepartmentSelector } from "./DepartmentSelector";

const LEVEL_TONE: Record<string, string> = {
  EXECUTIVE: "bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/20",
  DEPT_HEAD: "bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/20",
  ASSISTANT_HEAD: "bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/20",
  MANAGER: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20",
  TEAM_LEAD: "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20",
  ENTRY: "bg-line/60 text-muted border-line",
};

const EMPLOYEE_TABS = [
  { key: "department", label: "🏢 By Department", desc: "View isolated department roster" },
  { key: "all", label: "👥 All Employees", desc: "Complete organization directory" },
] as const;

export default async function EmployeesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; dept?: string; status?: string; downline?: string; tab?: string }>;
}) {
  const me = await requireUser("/employees");
  const sp = await searchParams;
  const settings = await getOrgSettings(me.organizationId);
  const mine = await getMyEmployee(me, settings.timezone);
  const hr = can(me, "employees.view_all");
  const canAdd = can(me, "employees.add");
  const scope = await employeeScope(me, mine.id);

  const activeTab = sp.tab === "all" ? "all" : "department";

  const allPeople = await prisma.employee.findMany({
    where: { organizationId: me.organizationId, status: { not: "SEPARATED" } },
    select: { id: true, firstName: true, lastName: true, managerId: true },
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
  });

  let downlineWhere = {};
  if (sp.downline === "direct") {
    downlineWhere = { managerId: mine.id };
  } else if (sp.downline === "mine") {
    const ids = descendantIds(allPeople, mine.id);
    downlineWhere = { id: { in: ids } };
  } else if (sp.downline && sp.downline.trim()) {
    const ids = descendantIds(allPeople, sp.downline.trim());
    downlineWhere = { id: { in: ids } };
  }

  const mgrIdsWithKids = new Set(allPeople.filter((p) => p.managerId).map((p) => p.managerId!));
  const supervisors = allPeople.filter((p) => mgrIdsWithKids.has(p.id));

  const q = sp.q?.trim();

  // Load departments, department heads, and overall counts
  const [departments, deptHeads, allAccessibleEmployees] = await Promise.all([
    prisma.department.findMany({
      where: { organizationId: me.organizationId, archivedAt: null },
      select: {
        id: true,
        name: true,
        _count: { select: { employees: true } },
      },
      orderBy: { name: "asc" },
    }),
    prisma.employee.findMany({
      where: {
        organizationId: me.organizationId,
        status: { not: "SEPARATED" },
        position: { level: { in: ["DEPT_HEAD", "EXECUTIVE"] } },
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        departmentId: true,
        position: { select: { title: true, level: true } },
      },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    }),
    prisma.employee.findMany({
      where: {
        ...scope,
        status: { not: "SEPARATED" },
      },
      select: {
        id: true,
        departmentId: true,
      },
    }),
  ]);

  // Compute actual counts accessible to the current user
  const countByDept = new Map<string, number>();
  let unassignedCount = 0;
  for (const emp of allAccessibleEmployees) {
    if (emp.departmentId) {
      countByDept.set(emp.departmentId, (countByDept.get(emp.departmentId) ?? 0) + 1);
    } else {
      unassignedCount += 1;
    }
  }

  const deptOptions = departments.map((d) => ({
    id: d.id,
    name: d.name,
    count: countByDept.get(d.id) ?? 0,
  }));

  // Resolve active department selection for "By Department" tab
  // Default to "all" so opening the tab shows all departments cleanly isolated
  const selectedDeptId = sp.dept?.trim() || "all";

  // Build department condition for query
  let deptCondition = {};
  if (activeTab === "department") {
    if (selectedDeptId === "all") {
      deptCondition = {}; // fetch all departments
    } else if (selectedDeptId === "unassigned") {
      deptCondition = { departmentId: null };
    } else if (selectedDeptId) {
      deptCondition = { departmentId: selectedDeptId };
    }
  } else {
    // All Employees tab: optional filter by sp.dept
    if (sp.dept === "unassigned") {
      deptCondition = { departmentId: null };
    } else if (sp.dept && sp.dept !== "all") {
      deptCondition = { departmentId: sp.dept };
    }
  }

  // Fetch employees for the current view
  const employees = await prisma.employee.findMany({
    where: {
      ...scope,
      ...downlineWhere,
      ...deptCondition,
      ...(q
        ? {
            OR: [
              { firstName: { contains: q, mode: "insensitive" } },
              { lastName: { contains: q, mode: "insensitive" } },
              { employeeNo: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
      ...(sp.status && sp.status in STATUS_LABEL ? { status: sp.status as keyof typeof STATUS_LABEL } : {}),
    },
    select: {
      id: true,
      employeeNo: true,
      firstName: true,
      lastName: true,
      status: true,
      userId: true,
      photoKey: true,
      departmentId: true,
      _count: { select: { regulars: true } },
      department: { select: { id: true, name: true } },
      position: { select: { title: true, level: true } },
      manager: { select: { id: true, firstName: true, lastName: true } },
    },
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    take: 500,
  });

  const today = dayKey(new Date(), settings.timezone);
  const filtered = !!(q || sp.status || sp.downline || (activeTab === "all" && sp.dept && sp.dept !== "all"));

  // Map heads by department ID
  const headsByDept = new Map<string, typeof deptHeads[number]>();
  for (const h of deptHeads) {
    if (h.departmentId && !headsByDept.has(h.departmentId)) {
      headsByDept.set(h.departmentId, h);
    }
  }

  // Group fetched employees by department
  const deptBuckets = new Map<string, typeof employees>();
  const unassignedEmployees: typeof employees = [];

  for (const emp of employees) {
    if (emp.departmentId) {
      const list = deptBuckets.get(emp.departmentId) ?? [];
      list.push(emp);
      deptBuckets.set(emp.departmentId, list);
    } else {
      unassignedEmployees.push(emp);
    }
  }

  // Build department groups for rendering
  const departmentsWithRoster = departments
    .map((dept) => ({
      dept,
      roster: deptBuckets.get(dept.id) ?? [],
      head: headsByDept.get(dept.id) ?? null,
    }))
    .filter((group) => {
      if (selectedDeptId === "all") {
        return group.roster.length > 0;
      }
      return group.dept.id === selectedDeptId;
    });

  // Current single department info (when not "all")
  const currentDept = departments.find((d) => d.id === selectedDeptId);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Top Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <PageHeader
          title={hr ? "Employees" : "My team"}
          subtitle={
            hr
              ? "Employee directory organized by functional department and reporting hierarchy."
              : "Direct reports and workforce members under your supervision."
          }
        />
        <div className="flex flex-wrap items-center gap-2">
          {canAdd && (
            <Link
              href="/employees/new"
              className="flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-brand-ink shadow-sm hover:opacity-90 transition"
            >
              <span>+ Add Employee</span>
            </Link>
          )}
          <Link
            href="/organization?tab=chart"
            className="flex items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 py-2 text-sm font-medium text-ink hover:border-brand/40 hover:bg-bg transition"
          >
            <span>🌳</span>
            <span>Org Chart</span>
          </Link>
          <Link
            href="/organization?tab=teams"
            className="flex items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 py-2 text-sm font-medium text-ink hover:border-brand/40 hover:bg-bg transition"
          >
            <span>👥</span>
            <span>Teams</span>
          </Link>
        </div>
      </div>

      {/* Primary Sub-Navigation Tabs */}
      <nav className="flex flex-wrap items-center gap-2 border-b border-line pb-3">
        {EMPLOYEE_TABS.map((t) => {
          const isActive = activeTab === t.key;
          const href =
            t.key === "department"
              ? `/employees?tab=department${selectedDeptId ? `&dept=${selectedDeptId}` : ""}`
              : `/employees?tab=all`;

          return (
            <Link
              key={t.key}
              href={href}
              className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                isActive
                  ? "bg-brand text-brand-ink shadow-sm"
                  : "border border-line bg-surface text-muted hover:border-brand/40 hover:text-ink hover:bg-bg"
              }`}
            >
              <span>{t.label}</span>
              {t.key === "all" && (
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                    isActive ? "bg-white/20 text-brand-ink" : "bg-line text-muted"
                  }`}
                >
                  {allAccessibleEmployees.length}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* TAB 1: BY DEPARTMENT (CLEAN DROPDOWN + ISOLATED DEPARTMENT CARD(S)) */}
      {activeTab === "department" && (
        <div className="space-y-6">
          {/* Clean Department Dropdown Selector */}
          <DepartmentSelector
            departments={deptOptions}
            selectedDeptId={selectedDeptId}
            unassignedCount={unassignedCount}
            totalCount={allAccessibleEmployees.length}
          />

          {/* Search within this Department View */}
          <form className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-surface p-3 shadow-xs" role="search">
            <input
              type="hidden"
              name="tab"
              value="department"
            />
            <input
              type="hidden"
              name="dept"
              value={selectedDeptId}
            />
            <input
              name="q"
              defaultValue={q}
              placeholder={
                selectedDeptId === "all"
                  ? "Search across all departments..."
                  : selectedDeptId === "unassigned"
                  ? "Search unassigned staff..."
                  : `Search employees in ${currentDept?.name ?? "this department"}...`
              }
              aria-label="Search department roster"
              className={`${inputClass} mt-0 min-w-0 flex-1 basis-48`}
            />
            <select
              name="status"
              defaultValue={sp.status ?? ""}
              aria-label="Filter by status"
              className={`${inputClass} mt-0 w-auto`}
            >
              <option value="">Any status</option>
              {Object.entries(STATUS_LABEL).map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
            <button className={buttonClass}>Filter</button>
            {filtered && (
              <Link
                href={`/employees?tab=department&dept=${selectedDeptId}`}
                className="self-center text-xs font-semibold text-muted hover:text-ink"
              >
                Clear
              </Link>
            )}
          </form>

          {/* Department Cards */}
          {employees.length === 0 ? (
            <EmptyState
              title={filtered ? "No employees match your search" : "No employees in this department"}
              hint={
                filtered
                  ? "Try searching for a different name or clearing filters."
                  : canAdd
                  ? "Add a new employee and assign them to a department."
                  : "Staff members assigned to this department will appear here."
              }
            />
          ) : (
            <div className="space-y-6">
              {/* If "all" or specific department, render the department card(s) */}
              {selectedDeptId !== "unassigned" &&
                departmentsWithRoster.map(({ dept, roster, head }) => (
                  <div
                    key={dept.id}
                    className="overflow-hidden rounded-2xl border border-line bg-surface shadow-xs transition"
                  >
                    {/* Department Card Header */}
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-bg/50 px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand/10 text-lg font-bold text-brand">
                          🏢
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h2 className="text-lg font-bold text-ink">{dept.name}</h2>
                            <span className="rounded-full bg-brand/10 px-2.5 py-0.5 text-xs font-bold text-brand">
                              {roster.length} {roster.length === 1 ? "member" : "members"}
                            </span>
                          </div>
                          <p className="text-xs text-muted">
                            {head ? (
                              <span>
                                Department Head:{" "}
                                <strong className="text-ink">
                                  {head.firstName} {head.lastName}
                                </strong>
                                {head.position?.title && ` (${head.position.title})`}
                              </span>
                            ) : (
                              <span className="italic">No designated department head</span>
                            )}
                          </p>
                        </div>
                      </div>

                      <Link
                        href="/organization?tab=departments"
                        className="rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-medium text-muted hover:border-brand hover:text-brand transition"
                      >
                        View Department Hierarchy
                      </Link>
                    </div>

                    {/* Department Roster */}
                    <ul className="divide-y divide-line">
                      {roster.map((e) => {
                        const levelKey = e.position?.level ?? "ENTRY";
                        const levelClass = LEVEL_TONE[levelKey] ?? LEVEL_TONE.ENTRY;
                        const levelLabel = (LEVEL_LABEL as Record<string, string>)[levelKey] ?? levelKey;
                        const initials = `${e.firstName[0] ?? ""}${e.lastName[0] ?? ""}`.toUpperCase();

                        return (
                          <li key={e.id} className="transition hover:bg-bg/60">
                            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                              <div className="flex min-w-0 items-center gap-3">
                                {e.photoKey ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={`/employees/${e.id}/photo?v=${e.photoKey.slice(-8)}`}
                                    alt={e.firstName}
                                    className="h-10 w-10 shrink-0 rounded-full object-cover shadow-xs"
                                  />
                                ) : (
                                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-line font-bold text-ink text-xs shadow-xs">
                                    {initials}
                                  </div>
                                )}

                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <Link
                                      href={`/employees/${e.id}`}
                                      className="font-semibold text-ink hover:text-brand hover:underline"
                                    >
                                      {e.lastName}, {e.firstName}
                                    </Link>
                                    <span className="font-mono text-xs text-muted">{e.employeeNo}</span>
                                  </div>

                                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs">
                                    <span className="font-medium text-ink">
                                      {e.position?.title ?? "No title assigned"}
                                    </span>
                                    <span className={`rounded-full border px-2 py-0.2 text-[10px] font-semibold ${levelClass}`}>
                                      {levelLabel}
                                    </span>
                                    {e.manager ? (
                                      <span className="text-muted">
                                        ↳ Reports to {e.manager.firstName} {e.manager.lastName}
                                      </span>
                                    ) : (
                                      <span className="text-purple-600 dark:text-purple-400 font-medium">
                                        👑 Executive / Top Leader
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-2 shrink-0">
                                {e._count.regulars === 0 && e.status !== "SEPARATED" && (
                                  <Badge tone="warning">No schedule</Badge>
                                )}
                                {e.userId && <Badge tone="brand">Can sign in</Badge>}
                                <Badge tone={STATUS_TONE[e.status]}>{STATUS_LABEL[e.status]}</Badge>

                                <div className="flex items-center gap-1 pl-2">
                                  <Link
                                    href={`/employees/${e.id}`}
                                    className="rounded-lg border border-line bg-surface px-2.5 py-1 text-xs font-semibold text-muted hover:border-brand hover:text-brand transition"
                                  >
                                    Profile
                                  </Link>
                                  <Link
                                    href={`/dtr?employee=${e.id}`}
                                    className="rounded-lg border border-line bg-surface px-2.5 py-1 text-xs font-semibold text-muted hover:border-brand hover:text-brand transition"
                                  >
                                    DTR
                                  </Link>
                                </div>
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}

              {/* Unassigned Section (shown if "all" or "unassigned") */}
              {(selectedDeptId === "all" || selectedDeptId === "unassigned") && unassignedEmployees.length > 0 && (
                <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-xs transition">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-bg/50 px-5 py-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10 text-lg font-bold text-amber-600">
                        📂
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h2 className="text-lg font-bold text-ink">Unassigned / General Operations</h2>
                          <span className="rounded-full bg-amber-500/10 px-2.5 py-0.5 text-xs font-bold text-amber-700 dark:text-amber-300">
                            {unassignedEmployees.length} {unassignedEmployees.length === 1 ? "member" : "members"}
                          </span>
                        </div>
                        <p className="text-xs text-muted">Employees who have not been assigned to a department yet.</p>
                      </div>
                    </div>
                  </div>

                  <ul className="divide-y divide-line">
                    {unassignedEmployees.map((e) => {
                      const levelKey = e.position?.level ?? "ENTRY";
                      const levelClass = LEVEL_TONE[levelKey] ?? LEVEL_TONE.ENTRY;
                      const levelLabel = (LEVEL_LABEL as Record<string, string>)[levelKey] ?? levelKey;
                      const initials = `${e.firstName[0] ?? ""}${e.lastName[0] ?? ""}`.toUpperCase();

                      return (
                        <li key={e.id} className="transition hover:bg-bg/60">
                          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                            <div className="flex min-w-0 items-center gap-3">
                              {e.photoKey ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={`/employees/${e.id}/photo?v=${e.photoKey.slice(-8)}`}
                                  alt={e.firstName}
                                  className="h-10 w-10 shrink-0 rounded-full object-cover shadow-xs"
                                />
                              ) : (
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-line font-bold text-ink text-xs shadow-xs">
                                  {initials}
                                </div>
                              )}

                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <Link
                                    href={`/employees/${e.id}`}
                                    className="font-semibold text-ink hover:text-brand hover:underline"
                                  >
                                    {e.lastName}, {e.firstName}
                                  </Link>
                                  <span className="font-mono text-xs text-muted">{e.employeeNo}</span>
                                </div>

                                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs">
                                  <span className="font-medium text-ink">
                                    {e.position?.title ?? "No title assigned"}
                                  </span>
                                  <span className={`rounded-full border px-2 py-0.2 text-[10px] font-semibold ${levelClass}`}>
                                    {levelLabel}
                                  </span>
                                  {e.manager && (
                                    <span className="text-muted">
                                      ↳ Reports to {e.manager.firstName} {e.manager.lastName}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              {e._count.regulars === 0 && e.status !== "SEPARATED" && (
                                <Badge tone="warning">No schedule</Badge>
                              )}
                              {e.userId && <Badge tone="brand">Can sign in</Badge>}
                              <Badge tone={STATUS_TONE[e.status]}>{STATUS_LABEL[e.status]}</Badge>

                              <div className="flex items-center gap-1 pl-2">
                                <Link
                                  href={`/employees/${e.id}`}
                                  className="rounded-lg border border-line bg-surface px-2.5 py-1 text-xs font-semibold text-muted hover:border-brand hover:text-brand transition"
                                >
                                  Profile
                                </Link>
                                <Link
                                  href={`/dtr?employee=${e.id}`}
                                  className="rounded-lg border border-line bg-surface px-2.5 py-1 text-xs font-semibold text-muted hover:border-brand hover:text-brand transition"
                                >
                                  DTR
                                </Link>
                              </div>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: ALL EMPLOYEES (DEDICATED FULL DIRECTORY VIEW) */}
      {activeTab === "all" && (
        <div className="space-y-6">
          {/* Search & Comprehensive Filters Bar */}
          <form className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-surface p-3 shadow-xs" role="search">
            <input type="hidden" name="tab" value="all" />
            <input
              name="q"
              defaultValue={q}
              placeholder="Search employee name or ID..."
              aria-label="Search"
              className={`${inputClass} mt-0 min-w-0 flex-1 basis-48`}
            />
            <select
              name="downline"
              defaultValue={sp.downline ?? ""}
              aria-label="Filter by hierarchy or downline"
              className={`${inputClass} mt-0 w-auto`}
            >
              <option value="">All accessible hierarchy</option>
              <option value="direct">👤 My Direct Reports Only</option>
              <option value="mine">👥 My Whole Downline</option>
              {hr && supervisors.length > 0 && (
                <optgroup label="Supervisor Downlines">
                  {supervisors.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.firstName} {s.lastName}&apos;s Downline
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
            <select
              name="dept"
              defaultValue={sp.dept ?? ""}
              aria-label="Filter by department"
              className={`${inputClass} mt-0 w-auto`}
            >
              <option value="">All departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
              <option value="unassigned">📂 Unassigned</option>
            </select>
            <select
              name="status"
              defaultValue={sp.status ?? ""}
              aria-label="Filter by status"
              className={`${inputClass} mt-0 w-auto`}
            >
              <option value="">Any status</option>
              {Object.entries(STATUS_LABEL).map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
            <button className={buttonClass}>Search</button>
            {filtered && (
              <Link href="/employees?tab=all" className="self-center text-xs font-semibold text-muted hover:text-ink">
                Reset
              </Link>
            )}
          </form>

          {/* All Employees Directory Card */}
          {employees.length === 0 ? (
            <EmptyState
              title={filtered ? "No employees match your search" : "No employees yet"}
              hint={
                filtered
                  ? "Try clearing filters or searching with another term."
                  : canAdd
                  ? "Get started by adding your first employee."
                  : "Employees will appear here."
              }
            />
          ) : (
            <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-xs">
              <div className="border-b border-line bg-bg/50 px-5 py-3">
                <p className="text-sm font-semibold text-ink">
                  Total Records: <span className="text-brand font-bold">{employees.length}</span> employees
                </p>
              </div>

              <ul className="divide-y divide-line">
                {employees.map((e) => {
                  const levelKey = e.position?.level ?? "ENTRY";
                  const levelClass = LEVEL_TONE[levelKey] ?? LEVEL_TONE.ENTRY;
                  const levelLabel = (LEVEL_LABEL as Record<string, string>)[levelKey] ?? levelKey;
                  const initials = `${e.firstName[0] ?? ""}${e.lastName[0] ?? ""}`.toUpperCase();

                  return (
                    <li key={e.id} className="transition hover:bg-bg/60">
                      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                        {/* Left: Avatar, Name, Employee No, Title, Dept, Manager */}
                        <div className="flex min-w-0 items-center gap-3">
                          {e.photoKey ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={`/employees/${e.id}/photo?v=${e.photoKey.slice(-8)}`}
                              alt={e.firstName}
                              className="h-10 w-10 shrink-0 rounded-full object-cover shadow-xs"
                            />
                          ) : (
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-line font-bold text-ink text-xs shadow-xs">
                              {initials}
                            </div>
                          )}

                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <Link
                                href={`/employees/${e.id}`}
                                className="font-semibold text-ink hover:text-brand hover:underline"
                              >
                                {e.lastName}, {e.firstName}
                              </Link>
                              <span className="font-mono text-xs text-muted">{e.employeeNo}</span>
                            </div>

                            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs">
                              <span className="font-medium text-ink">
                                {e.position?.title ?? "No title assigned"}
                              </span>
                              <span className={`rounded-full border px-2 py-0.2 text-[10px] font-semibold ${levelClass}`}>
                                {levelLabel}
                              </span>
                              <span className="text-muted">·</span>
                              <span className="text-muted">
                                {e.department?.name ?? "Unassigned"}
                              </span>
                              {e.manager && (
                                <span className="text-muted">
                                  · ↳ {e.manager.firstName} {e.manager.lastName}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Right: Badges & Actions */}
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {e._count.regulars === 0 && e.status !== "SEPARATED" && (
                            <Badge tone="warning">No schedule</Badge>
                          )}
                          {e.userId && <Badge tone="brand">Can sign in</Badge>}
                          <Badge tone={STATUS_TONE[e.status]}>{STATUS_LABEL[e.status]}</Badge>

                          <div className="flex items-center gap-1 pl-2">
                            <Link
                              href={`/employees/${e.id}`}
                              className="rounded-lg border border-line bg-surface px-2.5 py-1 text-xs font-semibold text-muted hover:border-brand hover:text-brand transition"
                            >
                              Profile
                            </Link>
                            <Link
                              href={`/dtr?employee=${e.id}`}
                              className="rounded-lg border border-line bg-surface px-2.5 py-1 text-xs font-semibold text-muted hover:border-brand hover:text-brand transition"
                            >
                              DTR
                            </Link>
                          </div>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Footer Info */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted pt-2 border-t border-line">
        <p>
          Showing {employees.length} employee{employees.length === 1 ? "" : "s"} in active view.
        </p>
        <p>
          Dates use {settings.timezone}; today is{" "}
          {formatDay(today, { month: "long", day: "numeric", year: "numeric" })}.
        </p>
      </div>
    </div>
  );
}
