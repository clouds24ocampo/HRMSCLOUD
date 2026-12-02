import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getMyEmployee } from "@/lib/employees";
import { idCardFor } from "@/lib/id-card";
import { canViewEmployee, employeeScope } from "@/lib/scope";
import { can } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { QuantumCloudIdStudio } from "./design/IdStudio";

export default async function DigitalIdPage({ searchParams }: { searchParams: Promise<{ employee?: string }> }) {
  const me = await requireUser("/id");
  const sp = await searchParams;
  const mine = await getMyEmployee(me);
  const employeeId = sp.employee ?? mine.id;
  if (!(await canViewEmployee(me, mine.id, employeeId))) notFound();
  const isSuperAdmin = me.role.key === "SUPER_ADMIN";
  const canManageTemplate = isSuperAdmin || can(me, "id.manage");
  // Government numbers are sensitive: in full only for the owner and whoever manages IDs; supervisors who open the card see them hidden.
  const card = await idCardFor(me.organizationId, employeeId, { revealNumbers: employeeId === mine.id || canManageTemplate });
  if (!card) notFound();

  // The switcher lists only the people this account may actually see (same rule as everywhere else).
  const canSwitchEmployee = canManageTemplate || can(me, "team.manage") || can(me, "employees.view_all");

  let employees: { id: string; name: string; employeeNo: string; department: string | null; position: string | null }[] = [];
  if (canSwitchEmployee) {
    const list = await prisma.employee.findMany({
      where: { AND: [await employeeScope(me, mine.id), { status: "ACTIVE" }] },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        employeeNo: true,
        department: { select: { name: true } },
        position: { select: { title: true } },
      },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    });
    employees = list.map((emp) => ({
      id: emp.id,
      name: `${emp.firstName} ${emp.lastName}`,
      employeeNo: emp.employeeNo,
      department: emp.department?.name ?? null,
      position: emp.position?.title ?? null,
    }));
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <QuantumCloudIdStudio
        key={`${card.employeeNo ?? employeeId}_${card.photoUrl ?? "no-photo"}`}
        initialCard={card}
        isSuperAdmin={isSuperAdmin}
        canManageTemplate={canManageTemplate}
        employees={employees}
        currentEmployeeId={employeeId}
      />
    </div>
  );
}
