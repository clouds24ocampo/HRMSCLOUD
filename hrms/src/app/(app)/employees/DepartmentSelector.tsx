"use client";

import { useRouter, useSearchParams } from "next/navigation";

export type DeptOption = {
  id: string;
  name: string;
  count: number;
};

export function DepartmentSelector({
  departments,
  selectedDeptId,
  unassignedCount,
  totalCount,
}: {
  departments: DeptOption[];
  selectedDeptId: string;
  unassignedCount: number;
  totalCount: number;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const value = e.target.value;
    const params = new URLSearchParams(searchParams.toString());
    params.delete("q");

    if (value === "all-directory") {
      params.set("tab", "all");
      params.delete("dept");
      router.push(`/employees?${params.toString()}`);
    } else if (value === "all") {
      params.set("tab", "department");
      params.set("dept", "all");
      router.push(`/employees?${params.toString()}`);
    } else if (value === "unassigned") {
      params.set("tab", "department");
      params.set("dept", "unassigned");
      router.push(`/employees?${params.toString()}`);
    } else {
      params.set("tab", "department");
      params.set("dept", value);
      router.push(`/employees?${params.toString()}`);
    }
  };

  const selectedDept = departments.find((d) => d.id === selectedDeptId);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-4 shadow-xs">
      <div className="flex flex-wrap items-center gap-3">
        <label htmlFor="dept-select" className="text-sm font-bold text-ink">
          🏢 Department:
        </label>
        <select
          id="dept-select"
          value={selectedDeptId}
          onChange={handleChange}
          aria-label="Select department to view"
          className="rounded-xl border border-line bg-bg px-3.5 py-2 text-sm font-semibold text-ink shadow-xs focus:border-brand focus:outline-none transition hover:border-brand/50"
        >
          <option value="all">
            🏢 All Departments (Show all departments)
          </option>
          <optgroup label="Filter to Single Department">
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} ({d.count} {d.count === 1 ? "member" : "members"})
              </option>
            ))}
          </optgroup>
          {unassignedCount > 0 && (
            <optgroup label="Other">
              <option value="unassigned">
                📂 Unassigned / General ({unassignedCount})
              </option>
            </optgroup>
          )}
          <optgroup label="Directory">
            <option value="all-directory">
              👥 View Complete Company Directory ({totalCount}) →
            </option>
          </optgroup>
        </select>
      </div>

      <div className="flex items-center gap-2 text-xs">
        {selectedDeptId === "all" ? (
          <span className="rounded-full bg-brand/10 px-3 py-1 font-semibold text-brand">
            Showing all departments ({totalCount} total staff)
          </span>
        ) : selectedDeptId === "unassigned" ? (
          <span className="rounded-full bg-amber-500/10 px-3 py-1 font-semibold text-amber-700 dark:text-amber-300">
            {unassignedCount} unassigned
          </span>
        ) : selectedDept ? (
          <span className="rounded-full bg-brand/10 px-3 py-1 font-semibold text-brand">
            {selectedDept.count} {selectedDept.count === 1 ? "member" : "members"}
          </span>
        ) : null}
      </div>
    </div>
  );
}
