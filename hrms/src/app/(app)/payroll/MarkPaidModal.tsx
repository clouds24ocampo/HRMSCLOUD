"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { formatMoney } from "@/lib/money";
import {
  PAYOUT_METHODS,
  PRIMARY_PAYOUT_CHANNELS,
  payoutMethodBadgeLabel,
  type PayoutMethod,
} from "@/lib/payout";
import { markPayslipPaid } from "./actions";

export type LatestPayoutInfo = {
  id: string;
  status: "WAITING" | "CONFIRMED" | "DISPUTED";
  amountCents: number;
  method: string;
  reference: string | null;
  paidOn: string;
  hasProof: boolean;
  proofName: string | null;
};

type ModalProps = {
  open: boolean;
  onClose: () => void;
  payslipId: string;
  employeeName: string;
  employeeNo: string;
  periodName: string;
  netCents: number;
  defaultDate: string;
  existingPayout?: LatestPayoutInfo | null;
};

export function MarkPaidModal({
  open,
  onClose,
  payslipId,
  employeeName,
  employeeNo,
  periodName,
  netCents,
  defaultDate,
  existingPayout,
}: ModalProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [method, setMethod] = useState<PayoutMethod>(
    (existingPayout?.method as PayoutMethod | undefined) ?? "Bank Account"
  );
  const [amount, setAmount] = useState(((existingPayout?.amountCents ?? netCents) / 100).toFixed(2));
  const [paidOn, setPaidOn] = useState(existingPayout?.paidOn ?? defaultDate);
  const [reference, setReference] = useState(existingPayout?.reference ?? "");
  const [settleImmediately, setSettleImmediately] = useState(true);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFileChange = (file: File | null) => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    if (file && file.type.startsWith("image/")) {
      setPreviewUrl(URL.createObjectURL(file));
    } else {
      setPreviewUrl(null);
    }
  };

  if (!open) return null;

  const activeChannel =
    PRIMARY_PAYOUT_CHANNELS.find((c) => c.value === method) ?? PRIMARY_PAYOUT_CHANNELS[0];

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!selectedFile) {
      setError("Proof of payment is required. Upload a PDF, PNG, or JPEG receipt or transfer screenshot.");
      return;
    }

    const fd = new FormData();
    fd.set("method", method);
    fd.set("amount", amount);
    fd.set("paidOn", paidOn);
    fd.set("reference", reference);
    if (settleImmediately) fd.set("settleImmediately", "on");
    fd.set("proof", selectedFile);

    startTransition(async () => {
      const res = await markPayslipPaid(payslipId, undefined, fd);
      if (res?.error) {
        setError(res.error);
        return;
      }
      setSuccess(res?.ok ?? "Marked as Paid.");
      router.refresh();
      setTimeout(() => {
        onClose();
      }, 450);
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={`mark-paid-title-${payslipId}`}
      className="fixed inset-0 z-100 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isPending) onClose();
      }}
    >
      <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl border border-line bg-surface p-5 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-line pb-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-success">
              Payroll Disbursement & Proof of Payment
            </p>
            <h3 id={`mark-paid-title-${payslipId}`} className="mt-0.5 text-base font-bold text-ink">
              Mark Paid · {employeeName}
            </h3>
            <p className="text-xs text-muted">
              {employeeNo} · {periodName} · Net Pay:{" "}
              <strong className="font-bold tabular-nums text-success">{formatMoney(netCents)}</strong>
            </p>
          </div>
          <button
            type="button"
            disabled={isPending}
            onClick={onClose}
            aria-label="Close payment modal"
            className="rounded-lg border border-line px-2.5 py-1 text-xs font-semibold text-muted hover:text-ink"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Quick Payment Channel Selector: Bank Account / Cash / E-Wallet */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-ink">
              Payment Method <span className="text-danger">*</span>
            </label>
            <div className="grid grid-cols-3 gap-2">
              {PRIMARY_PAYOUT_CHANNELS.map((ch) => {
                const selected = method === ch.value;
                return (
                  <button
                    key={ch.value}
                    type="button"
                    onClick={() => setMethod(ch.value)}
                    className={`rounded-xl border px-2.5 py-2.5 text-left transition ${
                      selected
                        ? "border-brand bg-brand/10 ring-1 ring-brand/40"
                        : "border-line bg-bg/50 hover:border-brand/40"
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="text-base" aria-hidden>{ch.icon}</span>
                      <span className={`text-xs font-bold ${selected ? "text-brand" : "text-ink"}`}>
                        {ch.label}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[10px] leading-tight text-muted">{ch.hint}</p>
                  </button>
                );
              })}
            </div>

            {/* Specific method selector for GCash / Maya / Check / Other */}
            <div className="mt-2 flex items-center gap-2">
              <label htmlFor={`method-select-${payslipId}`} className="shrink-0 text-[11px] font-medium text-muted">
                Specific channel:
              </label>
              <select
                id={`method-select-${payslipId}`}
                value={method}
                onChange={(e) => setMethod(e.target.value as PayoutMethod)}
                className="w-full rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink focus:border-brand focus:outline-none"
              >
                {PAYOUT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Amount & Date */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor={`pay-amount-${payslipId}`} className="mb-1 block text-xs font-semibold text-ink">
                Amount Paid (₱) <span className="text-danger">*</span>
              </label>
              <input
                id={`pay-amount-${payslipId}`}
                type="number"
                step="0.01"
                min="0"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm font-bold tabular-nums text-ink focus:border-brand focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor={`pay-date-${payslipId}`} className="mb-1 block text-xs font-semibold text-ink">
                Payment Date <span className="text-danger">*</span>
              </label>
              <input
                id={`pay-date-${payslipId}`}
                type="date"
                required
                value={paidOn}
                onChange={(e) => setPaidOn(e.target.value)}
                className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm font-medium text-ink focus:border-brand focus:outline-none"
              />
            </div>
          </div>

          {/* Reference No. */}
          <div>
            <label htmlFor={`pay-ref-${payslipId}`} className="mb-1 block text-xs font-semibold text-ink">
              Reference / Transaction / Receipt No.
            </label>
            <input
              id={`pay-ref-${payslipId}`}
              type="text"
              maxLength={120}
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder={activeChannel.refPlaceholder}
              className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted focus:border-brand focus:outline-none"
            />
          </div>

          {/* Required Proof of Payment Upload */}
          <div>
            <label htmlFor={`pay-proof-${payslipId}`} className="mb-1 block text-xs font-semibold text-ink">
              Upload Proof of Payment (PDF, PNG, or JPEG) <span className="text-danger">* Required</span>
            </label>
            <div className="rounded-xl border border-dashed border-brand/50 bg-bg/50 p-3">
              <input
                id={`pay-proof-${payslipId}`}
                type="file"
                required
                accept="application/pdf,image/png,image/jpeg"
                onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
                className="block w-full text-xs text-ink file:mr-3 file:rounded-lg file:border-0 file:bg-brand file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:opacity-90"
              />
              <p className="mt-1.5 text-[11px] text-muted">
                Attach bank transfer slip, signed cash voucher, or GCash/Maya screenshot (up to 10 MB).
              </p>
              {selectedFile && (
                <div className="mt-2 flex items-center gap-3 rounded-lg border border-line bg-surface p-2">
                  {previewUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- local ObjectURL file preview
                    <img
                      src={previewUrl}
                      alt="Proof preview"
                      className="h-12 w-12 rounded-md border border-line object-cover"
                    />
                  ) : (
                    <span className="flex h-12 w-12 items-center justify-center rounded-md bg-brand/10 text-lg">
                      📄
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-ink">{selectedFile.name}</p>
                    <p className="text-[11px] text-muted">
                      {(selectedFile.size / 1024).toFixed(1)} KB · Ready to attach
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Clear Pending Toggle (Checked by Default) */}
          <label className="flex items-start gap-2.5 rounded-xl border border-success/30 bg-success/5 p-3 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={settleImmediately}
              onChange={(e) => setSettleImmediately(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded accent-success"
            />
            <span>
              <strong className="block font-semibold text-ink">Mark directly as Paid (no pending status)</strong>
              <span className="text-muted">
                Settles the payout immediately with your uploaded proof and notifies the employee to view their receipt.
              </span>
            </span>
          </label>

          {error && (
            <p role="alert" className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-xs font-semibold text-danger">
              {error}
            </p>
          )}
          {success && (
            <p role="status" className="rounded-lg border border-success/40 bg-success/10 px-3 py-2 text-xs font-semibold text-success">
              {success}
            </p>
          )}

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 border-t border-line pt-3">
            <button
              type="button"
              disabled={isPending}
              onClick={onClose}
              className="rounded-lg border border-line bg-surface px-3.5 py-2 text-xs font-semibold text-muted hover:text-ink disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="rounded-lg bg-success px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:opacity-95 active:scale-95 disabled:opacity-60"
            >
              {isPending ? "Recording Payment…" : "✓ Confirm & Mark as Paid"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/**
 * Compact inline trigger + Paid status cell used in both StandingPay and PeriodPeopleTable.
 */
export function PayrollPaidControl({
  payslipId,
  employeeName,
  employeeNo,
  periodName,
  netCents,
  defaultDate,
  payout,
  canRecordPayment,
  compact = false,
}: {
  payslipId: string;
  employeeName: string;
  employeeNo: string;
  periodName: string;
  netCents: number;
  defaultDate: string;
  payout?: LatestPayoutInfo | null;
  canRecordPayment: boolean;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);

  const isPaid = payout?.status === "CONFIRMED";
  const isWaiting = payout?.status === "WAITING";
  const isDisputed = payout?.status === "DISPUTED";

  return (
    <>
      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
        {isPaid && payout ? (
          <>
            <span
              title={`Paid ${formatMoney(payout.amountCents)} via ${payout.method}${payout.reference ? ` (${payout.reference})` : ""} on ${payout.paidOn}`}
              className="inline-flex items-center gap-1 rounded-full border border-success/40 bg-success/10 px-2.5 py-0.5 text-[11px] font-bold text-success"
            >
              <span>✓ Paid</span>
              {!compact && (
                <span className="font-medium text-success/90">
                  · {payoutMethodBadgeLabel(payout.method)}
                </span>
              )}
            </span>
            {payout.hasProof && (
              <a
                href={`/payslips/${payslipId}/proof/${payout.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-md border border-line bg-surface px-2 py-0.5 text-[11px] font-semibold text-brand hover:bg-brand/10"
                title={payout.proofName ?? "Open uploaded proof of payment"}
              >
                Proof
              </a>
            )}
            {canRecordPayment && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setOpen(true);
                }}
                className="rounded-md border border-line bg-surface px-2 py-0.5 text-[11px] font-semibold text-muted hover:border-brand hover:text-ink"
                title="Upload updated payment proof"
              >
                Update
              </button>
            )}
          </>
        ) : (
          <>
            {isWaiting && (
              <span className="rounded-full border border-warning/40 bg-warning/10 px-2 py-0.5 text-[11px] font-semibold text-warning">
                Pending confirm
              </span>
            )}
            {isDisputed && (
              <span className="rounded-full border border-danger/40 bg-danger/10 px-2 py-0.5 text-[11px] font-semibold text-danger">
                Disputed
              </span>
            )}
            {canRecordPayment ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setOpen(true);
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-success px-2.5 py-1 text-xs font-bold text-white shadow-2xs transition hover:opacity-90 active:scale-95"
              >
                <span>💳</span>
                <span>{isWaiting || isDisputed ? "Settle Paid" : "Mark Paid"}</span>
              </button>
            ) : (
              <span className="rounded-full border border-line bg-bg px-2 py-0.5 text-[11px] font-medium text-muted">
                Unpaid
              </span>
            )}
          </>
        )}
      </div>

      {open && (
        <MarkPaidModal
          open={open}
          onClose={() => setOpen(false)}
          payslipId={payslipId}
          employeeName={employeeName}
          employeeNo={employeeNo}
          periodName={periodName}
          netCents={netCents}
          defaultDate={defaultDate}
          existingPayout={payout}
        />
      )}
    </>
  );
}
