import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { getOrgSettings } from "@/lib/settings";
import { can } from "@/lib/permissions";
import { orgRoles } from "@/lib/access";
import { dayKey } from "@/lib/time";
import { LEVEL_LABEL } from "@/lib/defaults";
import { Card, PageHeader } from "@/components/ui";
import { AddEmployeeForm } from "../EmployeeForms";

export default async function NewEmployeePage() {
  const me = await requireUser("/employees/new");
  if (!can(me, "employees.add")) {
    redirect("/employees");
  }

  const settings = await getOrgSettings(me.organizationId);
  const today = dayKey(new Date(), settings.timezone);

  const [departments, positions, managers, roles, shifts] = await Promise.all([
    prisma.department.findMany({
      where: { organizationId: me.organizationId, archivedAt: null },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.position.findMany({
      where: { organizationId: me.organizationId, archivedAt: null },
      select: { id: true, title: true, level: true },
      orderBy: { title: "asc" },
    }),
    prisma.employee.findMany({
      where: { organizationId: me.organizationId, status: { not: "SEPARATED" } },
      select: { id: true, firstName: true, lastName: true, employeeNo: true },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    }),
    orgRoles(me.organizationId).then((rs) =>
      rs.filter((r) => me.role.key === "SUPER_ADMIN" || (r.key !== "SUPER_ADMIN" && r.key !== "HR_ADMIN"))
    ),
    prisma.shiftTemplate.findMany({
      where: { organizationId: me.organizationId, archivedAt: null },
      select: { id: true, name: true, startTime: true, endTime: true },
      orderBy: { startTime: "asc" },
    }),
  ]);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center gap-2 text-sm text-muted">
        <Link href="/employees" className="hover:text-ink hover:underline font-medium">
          ← Back to Employees
        </Link>
        <span>/</span>
        <span className="text-ink font-semibold">Add New Employee</span>
      </div>

      <PageHeader
        title="Add New Employee"
        subtitle="Create an employee profile, assign department and position, configure compensation, and set up user login."
      />

      <Card className="p-6">
        <AddEmployeeForm
          today={today}
          daysPerYear={settings.daysPerYear}
          hoursPerDay={settings.hoursPerDay}
          departments={departments.map((d) => ({ id: d.id, label: d.name }))}
          positions={positions.map((p) => ({ id: p.id, label: `${p.title} (${LEVEL_LABEL[p.level]})` }))}
          managers={managers.map((m) => ({ id: m.id, label: `${m.firstName} ${m.lastName} · ${m.employeeNo}` }))}
          roles={roles.map((r) => ({ id: r.id, label: r.name }))}
          defaultRoleId={roles.find((r) => r.key === "EMPLOYEE")?.id ?? ""}
          shifts={shifts.map((s) => ({ id: s.id, label: `${s.name} (${s.startTime}–${s.endTime})` }))}
        />
      </Card>
    </div>
  );
}
