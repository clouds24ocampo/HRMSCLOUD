"use client";

import { useActionState, useState, useTransition } from "react";
import { useKeptForm } from "@/components/useKeptForm";
import { Alert, SubmitButton } from "@/components/Fields";
import { Badge, inputClass } from "@/components/ui";
import type { FormState } from "@/app/login/actions";
import {
  cancelLeave,
  decideCreditGrant,
  decideLeave,
  requestCreditApproval,
  requestLeave,
  seedDoleStatutoryLeaves,
  updateLeaveTypePolicy,
} from "./actions";

export interface LeaveTypeOption {
  id: string;
  code: string;
  name: string;
  label: string;
  paid: boolean;
  availableDays: number;
  entitledDays: number;
  isZero: boolean;
  creditMode: "AUTOMATIC" | "FOR_APPROVAL";
  pendingCreditApproval: boolean;
  status: string;
  reason: string;
  unlockDate: string | null;
  legalBasis: string;
  governingLaw: string;
  documentRequirements: string;
  processToAcquire: string[];
  requiresRegular: boolean;
}

export function RequestLeaveForm({
  types,
  today,
}: {
  types: LeaveTypeOption[];
  today: string;
}) {
  const [selectedId, setSelectedId] = useState(types[0]?.id ?? "");
  const [reason, setReason] = useState("");
  const [docUrl, setDocUrl] = useState("");

  const selected = types.find((t) => t.id === selectedId);

  const { state, pending, formProps } = useKeptForm(
    async (prev: FormState, fd: FormData) => {
      const r = await requestLeave(prev, fd);
      if (r?.ok) {
        setReason("");
        setDocUrl("");
      }
      return r;
    },
  );

  return (
    <form {...formProps} className="space-y-4">
      <label className="block text-sm font-medium text-ink">
        Leave Type
        <select
          name="leaveTypeId"
          required
          value={selectedId}
          onChange={(e) => setSelectedId(e.target.value)}
          className={inputClass}
        >
          {types.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name} · {t.availableDays} day{t.availableDays === 1 ? "" : "s"} available{" "}
              {t.isZero ? "(0 Balance)" : ""}
            </option>
          ))}
        </select>
      </label>

      {/* Dynamic DOLE Entitlement & Legal Basis Preview Card */}
      {selected && (
        <div
          className={`rounded-xl border p-3.5 text-xs transition ${
            selected.isZero
              ? "border-warning/40 bg-warning/5"
              : "border-success/30 bg-success/5"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-ink">
              {selected.name} · Balance:{" "}
              <strong className={selected.isZero ? "text-warning" : "text-success"}>
                {selected.availableDays} days
              </strong>
            </span>
            <div className="flex items-center gap-1.5">
              <Badge tone={selected.creditMode === "AUTOMATIC" ? "brand" : "neutral"}>
                {selected.creditMode === "AUTOMATIC" ? "⚡ Automatic Mode" : "📋 For Approval"}
              </Badge>
              {selected.requiresRegular && (
                <Badge tone="warning">Regular Employees Only</Badge>
              )}
            </div>
          </div>

          <p className="mt-2 text-muted leading-relaxed">
            <strong className="text-ink">Legal Rule:</strong> {selected.reason}
          </p>

          <p className="mt-1 text-muted">
            <strong className="text-ink">Statutory Basis:</strong> {selected.legalBasis}
          </p>

          {selected.documentRequirements && (
            <p className="mt-1 text-muted">
              <strong className="text-ink">Required Proof:</strong>{" "}
              {selected.documentRequirements}
            </p>
          )}

          {selected.isZero && (
            <div className="mt-2.5 rounded-lg border border-warning/30 bg-warning/10 p-2 font-medium text-warning">
              ⚠️ <strong>Starts at 0:</strong> You currently have 0 available days for this leave type.
              {selected.unlockDate && ` Entitlement legally unlocks on ${selected.unlockDate}.`}
              {selected.creditMode === "FOR_APPROVAL" && (
                <span>
                  {" "}This leave requires prior HR/Supervisor document verification and credit approval.
                </span>
              )}
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <label className="block text-sm font-medium text-ink">
          From
          <input
            type="date"
            name="from"
            defaultValue={today}
            required
            className={inputClass}
          />
        </label>
        <label className="block text-sm font-medium text-ink">
          To
          <input
            type="date"
            name="to"
            defaultValue={today}
            required
            className={inputClass}
          />
        </label>
      </div>

      <label className="block text-sm font-medium text-ink">
        Reason
        <input
          name="reason"
          required
          maxLength={300}
          placeholder="State your reason clearly…"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className={inputClass}
        />
      </label>

      {selected?.creditMode === "FOR_APPROVAL" && (
        <label className="block text-sm font-medium text-ink">
          Document / Certificate Reference (Optional)
          <input
            name="documentUrl"
            maxLength={300}
            placeholder="e.g. SSS Mat-1 No., Solo Parent ID No., Medical Cert Reference"
            value={docUrl}
            onChange={(e) => setDocUrl(e.target.value)}
            className={inputClass}
          />
          <span className="mt-1 block text-xs text-muted">
            For statutory leaves requiring proof ({selected.documentRequirements}).
          </span>
        </label>
      )}

      {state?.error && <Alert kind="error">{state.error}</Alert>}
      {state?.ok && <Alert kind="success">{state.ok}</Alert>}

      <SubmitButton pending={pending} disabled={selected?.isZero}>
        {selected?.isZero ? "Unavailable (0 Balance)" : "Send Request"}
      </SubmitButton>
    </form>
  );
}

export function CancelButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      disabled={pending}
      onClick={() => start(() => cancelLeave(id))}
      className="rounded-lg border border-line px-3 py-1.5 text-xs font-medium transition hover:bg-bg active:scale-95 disabled:opacity-60"
    >
      {pending ? "Cancelling…" : "Cancel request"}
    </button>
  );
}

export function DecideForm({ id }: { id: string }) {
  const [decision, setDecision] = useState<"APPROVED" | "REJECTED">("APPROVED");
  const [state, action, pending] = useActionState(
    (p: FormState, fd: FormData) => decideLeave(id, decision, p, fd),
    undefined,
  );
  return (
    <form action={action} className="mt-3 flex flex-wrap items-start gap-2">
      <input
        name="note"
        placeholder="Note (required to reject)"
        aria-label="Note"
        maxLength={300}
        className="min-w-0 flex-1 basis-48 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs"
      />
      <button
        disabled={pending}
        onClick={() => setDecision("APPROVED")}
        className="rounded-lg bg-success px-3.5 py-1.5 text-xs font-semibold text-white transition active:scale-95 disabled:opacity-60"
      >
        Approve
      </button>
      <button
        disabled={pending}
        onClick={() => setDecision("REJECTED")}
        className="rounded-lg border border-danger px-3.5 py-1.5 text-xs font-semibold text-danger transition hover:bg-danger/10 active:scale-95 disabled:opacity-60"
      >
        Reject
      </button>
      {state?.error && (
        <p role="alert" className="w-full text-xs text-danger font-medium">
          {state.error}
        </p>
      )}
    </form>
  );
}

// Form for Approving/Rejecting Employee Leave Credit Grants (Option: For Approval)
export function DecideCreditGrantForm({ grantId }: { grantId: string }) {
  const [decision, setDecision] = useState<"ACTIVE" | "REJECTED">("ACTIVE");
  const [state, action, pending] = useActionState(
    (p: FormState, fd: FormData) => decideCreditGrant(grantId, decision, p, fd),
    undefined,
  );

  return (
    <form action={action} className="mt-2.5 flex flex-wrap items-center gap-2">
      <input
        name="note"
        placeholder="HR Verification Note (e.g. Solo Parent ID / Medical Cert Verified)"
        maxLength={200}
        className="min-w-0 flex-1 basis-48 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs"
      />
      <button
        disabled={pending}
        onClick={() => setDecision("ACTIVE")}
        className="rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-brand/90 active:scale-95 disabled:opacity-60"
      >
        Approve Credit
      </button>
      <button
        disabled={pending}
        onClick={() => setDecision("REJECTED")}
        className="rounded-lg border border-danger px-3 py-1.5 text-xs font-semibold text-danger hover:bg-danger/10 active:scale-95 disabled:opacity-60"
      >
        Reject Credit
      </button>
      {state?.error && (
        <p role="alert" className="w-full text-xs text-danger font-medium">
          {state.error}
        </p>
      )}
      {state?.ok && (
        <p role="status" className="w-full text-xs text-success font-medium">
          {state.ok}
        </p>
      )}
    </form>
  );
}

// Employee applying for credit under a FOR_APPROVAL leave type
export function ApplyCreditForm({
  leaveTypeId,
  name,
  documentReq,
}: {
  leaveTypeId: string;
  name: string;
  documentReq: string;
}) {
  const [notes, setNotes] = useState("");
  const { state, pending, formProps } = useKeptForm(
    async (prev: FormState, fd: FormData) => {
      const r = await requestCreditApproval(leaveTypeId, prev, fd);
      if (r?.ok) setNotes("");
      return r;
    },
  );

  return (
    <form {...formProps} className="space-y-2">
      <label className="block text-xs font-medium text-ink">
        Submit Document Proof for {name}
        <input
          name="notes"
          required
          placeholder={`Details / ID number for: ${documentReq}`}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className={inputClass}
        />
      </label>
      {state?.error && <Alert kind="error">{state.error}</Alert>}
      {state?.ok && <Alert kind="success">{state.ok}</Alert>}
      <SubmitButton pending={pending}>Apply for Credit</SubmitButton>
    </form>
  );
}

// Seed all DOLE Statutory Leaves button
export function SeedDoleLeavesButton() {
  const [pending, start] = useTransition();
  const [status, setStatus] = useState<string | null>(null);

  return (
    <div className="flex items-center gap-2">
      <button
        disabled={pending}
        onClick={() => {
          start(async () => {
            const res = await seedDoleStatutoryLeaves();
            if (res?.ok) setStatus(res.ok);
            else if (res?.error) setStatus(res.error);
          });
        }}
        className="rounded-xl border border-brand bg-brand/10 px-3.5 py-1.5 text-xs font-semibold text-brand hover:bg-brand/20 active:scale-95 disabled:opacity-50"
      >
        {pending ? "Seeding DOLE Leaves…" : "⚡ Seed 10 DOLE Statutory Presets"}
      </button>
      {status && <span className="text-xs font-medium text-ink">{status}</span>}
    </div>
  );
}

// Configure Leave Policy Form (Toggle Automatic vs For Approval and Regular Only)
export function ConfigurePolicyForm({
  leaveTypeId,
  name,
  creditMode,
  requiresRegular,
  minMonthsTenure,
}: {
  leaveTypeId: string;
  name: string;
  creditMode: "AUTOMATIC" | "FOR_APPROVAL";
  requiresRegular: boolean;
  minMonthsTenure: number;
}) {
  const [mode, setMode] = useState(creditMode);
  const [regOnly, setRegOnly] = useState(requiresRegular);
  const [months, setMonths] = useState(minMonthsTenure);
  const [pending, start] = useTransition();
  const [status, setStatus] = useState<string | null>(null);

  const handleSave = () => {
    start(async () => {
      const res = await updateLeaveTypePolicy(leaveTypeId, mode, regOnly, months);
      if (res?.ok) setStatus(res.ok);
      else if (res?.error) setStatus(res.error);
    });
  };

  return (
    <div className="rounded-xl border border-line bg-surface p-3.5 text-xs space-y-3">
      <div className="flex items-center justify-between">
        <strong className="text-sm text-ink">{name}</strong>
        <Badge tone={mode === "AUTOMATIC" ? "brand" : "neutral"}>
          {mode === "AUTOMATIC" ? "Automatic Credit" : "For Approval"}
        </Badge>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div>
          <label className="block text-[11px] font-medium text-muted">
            Credit Grant Mode
          </label>
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value as "AUTOMATIC" | "FOR_APPROVAL")}
            className="mt-1 w-full rounded-lg border border-line bg-bg px-2.5 py-1.5 text-xs text-ink"
          >
            <option value="AUTOMATIC">⚡ Automatic (Tenure Milestone)</option>
            <option value="FOR_APPROVAL">📋 For Approval (HR Validates)</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-muted">
            Employment Restriction
          </label>
          <select
            value={regOnly ? "true" : "false"}
            onChange={(e) => setRegOnly(e.target.value === "true")}
            className="mt-1 w-full rounded-lg border border-line bg-bg px-2.5 py-1.5 text-xs text-ink"
          >
            <option value="true">🔒 Regular Employees Only</option>
            <option value="false">👥 Regular & Probationary</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-muted">
            Min. Tenure Months (Starts 0)
          </label>
          <input
            type="number"
            min={0}
            max={36}
            value={months}
            onChange={(e) => setMonths(parseInt(e.target.value || "0", 10))}
            className="mt-1 w-full rounded-lg border border-line bg-bg px-2.5 py-1.5 text-xs text-ink"
          />
        </div>
      </div>

      <div className="flex items-center justify-between pt-1">
        <span className="text-[11px] text-muted">
          {mode === "AUTOMATIC"
            ? "Credits automatically unlock once tenure milestone is reached."
            : "Employee must apply with documents; HR reviews and approves credit."}
        </span>
        <button
          disabled={pending}
          onClick={handleSave}
          className="rounded-lg bg-ink px-3 py-1 text-xs font-semibold text-surface hover:opacity-90 active:scale-95 disabled:opacity-50"
        >
          {pending ? "Saving…" : "Save Policy"}
        </button>
      </div>
      {status && <p className="text-xs text-brand font-medium">{status}</p>}
    </div>
  );
}

// Collapsible DOLE & NLRC Statutory Guide Component
export function DoleLegalGuide() {
  const [open, setOpen] = useState(false);

  return (
    <div className="rounded-2xl border border-line bg-surface p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="text-2xl" aria-hidden>
            ⚖️
          </span>
          <div>
            <h3 className="text-base font-semibold text-ink">
              DOLE & NLRC Statutory Guide: How to Acquire Leaves Legally
            </h3>
            <p className="text-xs text-muted">
              Complete reference on statutory minimums, tenure qualifications, and legal procedures under Philippine Labor Law.
            </p>
          </div>
        </div>
        <button
          onClick={() => setOpen(!open)}
          className="rounded-xl border border-line px-3 py-1.5 text-xs font-semibold text-ink hover:border-brand hover:text-brand transition"
        >
          {open ? "Hide Guide ↑" : "Read DOLE & NLRC Rules ↓"}
        </button>
      </div>

      {open && (
        <div className="mt-4 border-t border-line pt-4 space-y-4 text-xs leading-relaxed">
          <div className="rounded-xl bg-bg p-3 border border-line">
            <h4 className="font-bold text-ink text-sm">1. Core Rule: Leaves Start at Zero</h4>
            <p className="mt-1 text-muted">
              Under Philippine jurisprudence and the Labor Code, an employee starts with <strong>0 leave credits</strong> upon hiring. Entitlements do not exist until the employee meets the statutory continuous service requirement or regularization milestone.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-line p-3">
              <h5 className="font-semibold text-ink">Service Incentive Leave (SIL - Art. 95)</h5>
              <p className="mt-1 text-muted">
                <strong>Mandate:</strong> 5 days with pay after at least one (1) year of continuous service.
              </p>
              <p className="mt-0.5 text-muted">
                <strong>Tenure:</strong> 0 days during months 0–11. Unlocked on the 365th day.
              </p>
              <p className="mt-0.5 text-muted">
                <strong>Cash Conversion:</strong> Unused SIL credits must be converted to cash at the end of the year or upon separation.
              </p>
            </div>

            <div className="rounded-xl border border-line p-3">
              <h5 className="font-semibold text-ink">Vacation & Sick Leave (Company CBA / Policy)</h5>
              <p className="mt-1 text-muted">
                <strong>Mandate:</strong> Discretionary company benefit above Labor Code minimums.
              </p>
              <p className="mt-0.5 text-muted">
                <strong>Tenure:</strong> Reserved strictly for Regular employees upon passing the 6-month probationary evaluation.
              </p>
              <p className="mt-0.5 text-muted">
                <strong>Subcontractors:</strong> Independent consultants and project workers are not covered.
              </p>
            </div>

            <div className="rounded-xl border border-line p-3">
              <h5 className="font-semibold text-ink">Solo Parent Leave (RA 8972 / RA 11861)</h5>
              <p className="mt-1 text-muted">
                <strong>Mandate:</strong> 7 working days with full pay annually.
              </p>
              <p className="mt-0.5 text-muted">
                <strong>Requirement:</strong> At least six (6) months of continuous service + valid Solo Parent ID from DSWD/LGU.
              </p>
            </div>

            <div className="rounded-xl border border-line p-3">
              <h5 className="font-semibold text-ink">Special Leave for Women (RA 9710)</h5>
              <p className="mt-1 text-muted">
                <strong>Mandate:</strong> Up to two (2) months (60 days) full pay following gynecological surgery.
              </p>
              <p className="mt-0.5 text-muted">
                <strong>Requirement:</strong> At least 6 months continuous aggregate service in the last 12 months prior to surgery + medical certificate.
              </p>
            </div>

            <div className="rounded-xl border border-line p-3">
              <h5 className="font-semibold text-ink">Maternity Leave (RA 11210)</h5>
              <p className="mt-1 text-muted">
                <strong>Mandate:</strong> 105 days with full pay for live birth (120 for solo parents, 60 for miscarriage).
              </p>
              <p className="mt-0.5 text-muted">
                <strong>Requirement:</strong> Female employees with at least 3 monthly SSS contributions + SSS Mat-1 filing.
              </p>
            </div>

            <div className="rounded-xl border border-line p-3">
              <h5 className="font-semibold text-ink">Paternity Leave (RA 8187)</h5>
              <p className="mt-1 text-muted">
                <strong>Mandate:</strong> 7 calendar days with full pay for first 4 deliveries of lawful spouse.
              </p>
              <p className="mt-0.5 text-muted">
                <strong>Requirement:</strong> Married male employee cohabiting with legitimate spouse + marriage certificate.
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-bg p-3 border border-line">
            <h4 className="font-bold text-ink">2. Two Credit Granting Options</h4>
            <ul className="mt-1 list-disc list-inside space-y-1 text-muted">
              <li>
                <strong>Option A (Automatic):</strong> The engine computes the employee&apos;s tenure from hire date. As soon as the legal tenure threshold is crossed (e.g. 1 year for SIL), credits are immediately available to file.
              </li>
              <li>
                <strong>Option B (For Approval):</strong> For leaves requiring documentary proof (Solo Parent ID, Marriage/Birth Cert, Medical Record), the employee applies for credit and HR verifies documentation before activating the balance.
              </li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
