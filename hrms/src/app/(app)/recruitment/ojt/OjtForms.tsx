"use client";

import { useKeptForm } from "@/components/useKeptForm";
import { Alert, SubmitButton } from "@/components/Fields";
import { inputClass } from "@/components/ui";
import { openAllOjtJobs, openOjtJob } from "../actions";

export function OpenAllOjtForm({ missing }: { missing: number }) {
  const f = useKeptForm(openAllOjtJobs);
  return (
    <form {...f.formProps} className="flex flex-wrap items-end gap-3">
      <label className="block text-sm font-medium">
        Goal hours
        <input type="number" name="ojtGoalHours" min={1} max={5000} defaultValue={480} required className={inputClass} />
      </label>
      <SubmitButton pending={f.pending}>{`Open OJT for ${missing} position${missing === 1 ? "" : "s"}`}</SubmitButton>
      {f.state?.error && <Alert kind="error">{f.state.error}</Alert>}
      {f.state?.ok && <Alert kind="success">{f.state.ok}</Alert>}
    </form>
  );
}

export function OpenOjtForm({ positionId }: { positionId: string }) {
  const f = useKeptForm(openOjtJob.bind(null, positionId));
  return (
    <form {...f.formProps} className="flex items-center gap-2">
      <input type="number" name="ojtGoalHours" min={1} max={5000} defaultValue={480} required aria-label="Goal hours" className={`${inputClass} !w-24`} />
      <button disabled={f.pending} className="rounded-lg border border-line px-3 py-1.5 text-sm font-medium transition hover:bg-bg active:scale-95 disabled:opacity-60">Open OJT</button>
      {f.state?.error && <span className="text-xs text-danger">{f.state.error}</span>}
    </form>
  );
}
