"use client";

import { useRouter } from "next/navigation";
import { useMemo, useTransition } from "react";
import { formatDay } from "@/lib/time";

export type StandingPeriodOption = {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  payDate: string;
  status: string;
};

type Props = {
  periods: StandingPeriodOption[];
  selectedId: string;
  nextPeriodId: string;
};

export function StandingPaySelector({ periods, selectedId, nextPeriodId }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const selected = useMemo(
    () => periods.find((p) => p.id === selectedId) ?? periods[0],
    [periods, selectedId]
  );

  // Deduplicated list of pay days, mapping each payDate -> first period on that pay day (or selected if matching)
  const payDayOptions = useMemo(() => {
    const map = new Map<
      string,
      {
        payDate: string;
        label: string;
        periodIds: string[];
        isNext: boolean;
      }
    >();

    for (const p of periods) {
      const existing = map.get(p.payDate);
      const isNext = p.id === nextPeriodId;
      if (existing) {
        existing.periodIds.push(p.id);
        if (isNext) existing.isNext = true;
      } else {
        map.set(p.payDate, {
          payDate: p.payDate,
          label: formatDay(p.payDate, { weekday: "short", month: "short", day: "numeric", year: "numeric" }),
          periodIds: [p.id],
          isNext,
        });
      }
    }

    return Array.from(map.values());
  }, [periods, nextPeriodId]);

  const navigateToPeriod = (id: string) => {
    if (!id || id === selectedId) return;
    startTransition(() => {
      router.push(`/payroll?standing=${encodeURIComponent(id)}`);
    });
  };

  const handlePayDayChange = (payDate: string) => {
    const match =
      periods.find((p) => p.payDate === payDate && p.id === nextPeriodId) ??
      periods.find((p) => p.payDate === payDate);
    if (match) navigateToPeriod(match.id);
  };

  return (
    <div
      aria-label="Select cut-off or pay day"
      className="flex flex-wrap items-end gap-3 rounded-xl border border-line bg-bg/60 p-3"
    >
      {/* Per Cut-off Dropdown */}
      <div className="min-w-52 flex-1">
        <label
          htmlFor="standing-cutoff-select"
          className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted"
        >
          Per Cut-off
        </label>
        <select
          id="standing-cutoff-select"
          value={selected?.id ?? ""}
          disabled={isPending}
          onChange={(e) => navigateToPeriod(e.target.value)}
          className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm font-semibold text-ink shadow-2xs transition hover:border-brand/50 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25 disabled:opacity-60"
        >
          {periods.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
              {p.id === nextPeriodId ? " · Next Pay Day" : ""}
              {p.status === "FINALIZED" ? " (Final)" : ""}
            </option>
          ))}
        </select>
      </div>

      {/* Per Pay Day Dropdown */}
      <div className="min-w-52 flex-1">
        <label
          htmlFor="standing-payday-select"
          className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted"
        >
          Per Pay Day
        </label>
        <select
          id="standing-payday-select"
          value={selected?.payDate ?? ""}
          disabled={isPending}
          onChange={(e) => handlePayDayChange(e.target.value)}
          className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm font-semibold text-ink shadow-2xs transition hover:border-brand/50 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25 disabled:opacity-60"
        >
          {payDayOptions.map((opt) => (
            <option key={opt.payDate} value={opt.payDate}>
              {opt.label}
              {opt.isNext ? " · Next Pay Day" : ""}
              {opt.periodIds.length > 1 ? ` (${opt.periodIds.length} cut-offs)` : ""}
            </option>
          ))}
        </select>
      </div>

      {/* Quick jump back to Next Pay Day when viewing another period */}
      {selected?.id !== nextPeriodId && (
        <button
          type="button"
          disabled={isPending}
          onClick={() => navigateToPeriod(nextPeriodId)}
          className="shrink-0 rounded-lg border border-brand/40 bg-brand/10 px-3 py-2 text-xs font-semibold text-brand transition hover:bg-brand/15 disabled:opacity-60"
        >
          Jump to Next Pay Day
        </button>
      )}

      {isPending && (
        <span className="self-center text-xs font-medium text-muted">Loading…</span>
      )}
    </div>
  );
}
