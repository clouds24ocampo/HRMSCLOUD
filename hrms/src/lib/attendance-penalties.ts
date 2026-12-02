import { evaluateDayInfractions } from "@/lib/disciplinary-types";

type Day = Parameters<typeof evaluateDayInfractions>[0];
export type PenaltyRow = { employeeId: string; label: string; amountCents: number; reason: string };

// One name for one penalty, built the same way for saved adjustments and new ones, so running the audit again adds nothing twice.
const keyOf = (r: { employeeId: string; label: string; reason: string }) => `${r.employeeId}|${r.label}|${r.reason}`;

// Late arrivals and undertime under this many minutes are not charged.
const IGNORE_UNDER_MINUTES = 15;

// The deductions that are not on the payroll yet. Someone without a pay rate on file is left out: a rate is never guessed.
export function newPenaltyRows(
  employeeIds: string[],
  dailyRateCents: ReadonlyMap<string, number>,
  activity: ReadonlyMap<string, Day[]>,
  existing: readonly { employeeId: string; label: string; reason: string }[],
  hoursPerDay: number,
): PenaltyRow[] {
  const seen = new Set(existing.map(keyOf));
  const rows: PenaltyRow[] = [];
  for (const employeeId of employeeIds) {
    const rate = dailyRateCents.get(employeeId);
    if (!rate) continue;
    for (const day of activity.get(employeeId) ?? []) {
      for (const inf of evaluateDayInfractions(day, rate, hoursPerDay)) {
        if ((inf.type === "LATE" || inf.type === "UNDERTIME") && inf.minutes < IGNORE_UNDER_MINUTES) continue;
        const row = { employeeId, label: `Penalty: ${inf.title}`, amountCents: inf.suggestedPenaltyCents, reason: `${inf.detail} · ${inf.timestampInfo}` };
        if (seen.has(keyOf(row))) continue;
        seen.add(keyOf(row));
        rows.push(row);
      }
    }
  }
  return rows;
}
