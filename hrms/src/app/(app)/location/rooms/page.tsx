import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { getMyEmployee } from "@/lib/employees";
import { can } from "@/lib/permissions";
import { employeeScope } from "@/lib/scope";
import { PageHeader } from "@/components/ui";
import { TeamRooms, type RoomPerson } from "./TeamRooms";

/**
 * One room per team, not per employee: a team is any employee with direct reports, plus those
 * reports. Who can jump between rooms falls straight out of employeeScope() — the same org-chart
 * scoping every other page here already uses, so a Team 2 leader never even sees Team 1's room, and
 * whoever holds `employees.view_all` (Super Admin, or anyone explicitly granted it — "the president")
 * sees every team and can jump between all of them.
 */
export default async function LocationRoomsPage() {
  const me = await requireUser("/location/rooms");
  if (!can(me, "location.track")) redirect("/dashboard?denied=1");
  const mine = await getMyEmployee(me);

  const people = await prisma.employee.findMany({
    where: { ...(await employeeScope(me, mine.id)), status: { not: "SEPARATED" } },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      managerId: true,
      department: { select: { name: true } },
      position: { select: { title: true } },
    },
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
  });

  const byId = new Map(people.map((p) => [p.id, p]));
  const kidsOf = new Map<string, RoomPerson[]>();
  for (const p of people) {
    if (p.managerId && byId.has(p.managerId)) {
      kidsOf.set(p.managerId, [...(kidsOf.get(p.managerId) ?? []), toRoomPerson(p)]);
    }
  }

  const rooms = people
    .filter((p) => (kidsOf.get(p.id) ?? []).length > 0)
    .map((leader) => ({
      leader: toRoomPerson(leader),
      members: kidsOf.get(leader.id) ?? [],
      departmentName: leader.department?.name ?? kidsOf.get(leader.id)?.[0]?.departmentName ?? "General",
    }))
    .sort((a, b) => a.leader.name.localeCompare(b.leader.name));

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        title="Team Camera Rooms"
        subtitle="One live room per team. Jump between the teams your role can see — each employee's camera is on only if they turned it on themselves."
      />
      <TeamRooms rooms={rooms} />
    </div>
  );
}

function toRoomPerson(p: { id: string; firstName: string; lastName: string; department: { name: string } | null; position: { title: string } | null }): RoomPerson {
  return {
    employeeId: p.id,
    name: `${p.firstName} ${p.lastName}`,
    departmentName: p.department?.name ?? null,
    positionTitle: p.position?.title ?? null,
  };
}
