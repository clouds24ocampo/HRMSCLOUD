// OJT progress: productive hours from the DTR since the hire date, against the goal HR set (e.g. 480).
import { loadDtr, MAX_RANGE_DAYS } from "@/lib/dtr-data";
import type { Actor } from "@/lib/scope";
import { addDays } from "@/lib/time";

export const ojtPct = (actualMinutes: number, goalHours: number) => (goalHours > 0 ? Math.min(100, Math.round((actualMinutes / (goalHours * 60)) * 100)) : 0);

// Productive minutes from `from` to `to` (day keys). The DTR loads at most MAX_RANGE_DAYS at a time, so walk it in chunks.
export async function ojtProductiveMinutes(actor: Actor, myEmployeeId: string, employeeId: string, from: string, to: string, tz: string, grace: number) {
  let total = 0;
  for (let start = from; start <= to; start = addDays(start, MAX_RANGE_DAYS)) {
    const end = addDays(start, MAX_RANGE_DAYS - 1) < to ? addDays(start, MAX_RANGE_DAYS - 1) : to;
    const d = await loadDtr(actor, myEmployeeId, employeeId, start, end, tz, grace);
    if (!d) return 0;
    for (const r of d.rows) total += r.productiveMinutes ?? r.workedMinutes;
  }
  return total;
}
