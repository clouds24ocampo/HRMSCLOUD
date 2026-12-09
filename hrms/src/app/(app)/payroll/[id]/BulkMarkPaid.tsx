"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { formatMoney } from "@/lib/money";
import { PAYOUT_METHODS, type PayoutMethod } from "@/lib/payout";
import { markPeriodPaid } from "../actions";

/** One click (plus one proof upload) to mark every unpaid person in the payroll as Paid. */
export function BulkMarkPaid({
  periodId,
  periodName,
  count,
  totalCents,
  defaultDate,
}: {
  periodId: string;
  periodName: string;
  count: number;
  totalCents: number;
  defaultDate: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [method, setMethod] = useState<PayoutMethod>("Bank Account");
  const [paidOn, setPaidOn] = useState(defaultDate);
  const [reference, setReference] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!file) {
      setError("Proof of payment is required. Upload a PDF, PNG, or JPEG receipt or transfer screenshot.");
      return;
    }
    const fd = new FormData();
    fd.set("method", method);
    fd.set("paidOn", paidOn);
    fd.set("reference", reference);
    fd.set("proof", file);
    startTransition(async () => {
      const res = await markPeriodPaid(periodId, undefined, fd);
      if (res?.error) return setError(res.error);
      setOpen(false);
      router.refresh();
    });
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1 rounded-lg bg-success px-3 py-1.5 text-xs font-bold text-white shadow-2xs transition hover:opacity-90 active:scale-95"
      >
        <span aria-hidden>💳</span>
        <span>Mark all {count} Paid</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mark all paid"
          className="fixed inset-0 z-100 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isPending) setOpen(false);
          }}
        >
          <form
            onSubmit={submit}
            className="w-full max-w-md space-y-4 rounded-2xl border border-line bg-surface p-5 shadow-2xl"
          >
            <div className="border-b border-line pb-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-success">Bulk Payroll Disbursement</p>
              <h3 className="mt-0.5 text-base font-bold text-ink">Mark all Paid · {periodName}</h3>
              <p className="text-xs text-muted">
                {count} {count === 1 ? "person" : "people"} not yet paid · Total net{" "}
                <strong className="font-bold tabular-nums text-success">{formatMoney(totalCents)}</strong>. Each person is
                paid their own net pay.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-ink">
                Payment Method
                <select
                  value={method}
                  onChange={(e) => setMethod(e.target.value as PayoutMethod)}
                  className="mt-1 w-full rounded-lg border border-line bg-surface px-2.5 py-2 text-xs font-semibold text-ink focus:border-brand focus:outline-none"
                >
                  {PAYOUT_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-semibold text-ink">
                Payment Date
                <input
                  type="date"
                  required
                  value={paidOn}
                  onChange={(e) => setPaidOn(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none"
                />
              </label>
            </div>

            <label className="block text-xs font-semibold text-ink">
              Reference / Batch No.
              <input
                type="text"
                maxLength={120}
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none"
              />
            </label>

            <label className="block text-xs font-semibold text-ink">
              Proof of Payment (PDF, PNG, or JPEG) <span className="text-danger">* Required</span>
              <input
                type="file"
                required
                accept="application/pdf,image/png,image/jpeg"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="mt-1 block w-full text-xs text-ink file:mr-3 file:rounded-lg file:border-0 file:bg-brand file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
              />
              <span className="mt-1 block text-[11px] font-normal text-muted">
                The same file is attached to every person&apos;s payout (up to 10 MB).
              </span>
            </label>

            {error && (
              <p role="alert" className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-xs font-semibold text-danger">
                {error}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 border-t border-line pt-3">
              <button
                type="button"
                disabled={isPending}
                onClick={() => setOpen(false)}
                className="rounded-lg border border-line bg-surface px-3.5 py-2 text-xs font-semibold text-muted hover:text-ink disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="rounded-lg bg-success px-4 py-2 text-xs font-bold text-white transition hover:opacity-95 active:scale-95 disabled:opacity-60"
              >
                {isPending ? "Recording Payments…" : `✓ Mark ${count} Paid`}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
