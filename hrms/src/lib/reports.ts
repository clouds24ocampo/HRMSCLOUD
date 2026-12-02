// Numbers for the Reports page. Everything comes from the same sources as the rest of the system (DTR engine, payslips),
// so a report can never disagree with the screen it summarizes.
import { prisma } from "@/lib/prisma";
import { loadDtr } from "@/lib/dtr-data";
import { mapLimit } from "@/lib/pool";
import type { Actor } from "@/lib/scope";

export type AttendanceRow = {
  employeeId: string;
  employeeNo: string;
  name: string;
  department: string;
  scheduled: number;
  present: number;
  absent: number;
  leave: number;
  lateCount: number;
  lateMinutes: number;
  undertimeCount: number;
  undertimeMinutes: number;
  systemTimeoutCount: number;
  noTimeInCount: number;
  overtimeMinutes: number;
  workedMinutes: number;
  productiveSeconds: number;
  issueSeconds: number;
  breakSeconds: number;
  productivityRate: number;
};

// One DTR load per person, eight at a time. Fine for a few hundred people; precompute daily rows if a report needs thousands.
export async function attendanceSummary(me: Actor, myEmployeeId: string, from: string, to: string, tz: string, grace: number): Promise<AttendanceRow[]> {
  const people = await prisma.employee.findMany({
    where: { organizationId: me.organizationId, status: { in: ["ACTIVE", "ON_LEAVE", "SUSPENDED"] } },
    select: { id: true, employeeNo: true, firstName: true, lastName: true, department: { select: { name: true } } },
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    take: 300,
  });
  // A few people at a time (each needs its own batch of queries): the same answer in a fraction of the time.
  const loaded = await mapLimit(people, 8, async (p) => ({ p, d: await loadDtr(me, myEmployeeId, p.id, from, to, tz, grace) }));
  const out: AttendanceRow[] = [];
  for (const { p, d } of loaded) {
    if (!d) continue;
    const r = d.rows;
    const prodSec = r.reduce((n, x) => n + (x.productiveSeconds ?? 0), 0);
    const issueSec = r.reduce((n, x) => n + (x.issueSeconds ?? 0), 0);
    const breakSec = r.reduce((n, x) => n + (x.breakSeconds ?? 0), 0);
    const activeSec = prodSec + issueSec;
    const prodRate = activeSec > 0 ? Math.round((prodSec / activeSec) * 1000) / 10 : (prodSec > 0 ? 100 : 0);

    // Calculate undertimeCount, systemTimeoutCount, and noTimeInCount accurately per day
    let undertimeCount = 0;
    let systemTimeoutCount = 0;
    let noTimeInCount = 0;

    for (const row of r) {
      const dayPunches = d.punchesByDay.get(row.day) ?? [];
      const hasSystemLogout = dayPunches.some(
        (punch) => punch.source === "SYSTEM" || punch.note?.toLowerCase().includes("system")
      );

      // Undertime: Clocked out early before scheduled shift end, and NOT a system timeout
      if (row.undertimeMinutes > 0 && row.lastOut && !hasSystemLogout) {
        undertimeCount++;
      }

      // System Log Out: System forced timeout due to forgotten punch-out OR incomplete session
      if (hasSystemLogout || (row.firstIn && !row.lastOut && row.status === "INCOMPLETE")) {
        systemTimeoutCount++;
      }

      // No Time In: Scheduled shift but 0 punches recorded and unexcused absence
      if (row.shift && row.status === "ABSENT") {
        noTimeInCount++;
      }
    }

    out.push({
      employeeId: p.id,
      employeeNo: p.employeeNo,
      name: `${p.lastName}, ${p.firstName}`,
      department: p.department?.name ?? "No department",
      scheduled: r.filter((x) => x.shift).length,
      present: r.filter((x) => x.status === "PRESENT" || x.status === "INCOMPLETE").length,
      absent: r.filter((x) => x.status === "ABSENT").length,
      leave: r.filter((x) => x.status === "LEAVE").length,
      lateCount: r.filter((x) => x.lateMinutes > 0).length,
      lateMinutes: r.reduce((n, x) => n + x.lateMinutes, 0),
      undertimeCount,
      undertimeMinutes: r.reduce((n, x) => n + x.undertimeMinutes, 0),
      systemTimeoutCount,
      noTimeInCount,
      overtimeMinutes: r.reduce((n, x) => n + x.overtimeMinutes, 0),
      workedMinutes: r.reduce((n, x) => n + x.workedMinutes, 0),
      productiveSeconds: prodSec,
      issueSeconds: issueSec,
      breakSeconds: breakSec,
      productivityRate: prodRate,
    });
  }
  return out;
}


export const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 1000) / 10 : 0);
