"use client";

import { useState, useTransition } from "react";
import { autoDeductAttendancePenalties } from "../actions";
import { Alert } from "@/components/Fields";
import type { FormState } from "@/app/login/actions";

interface Props {
  periodId: string;
  disabled?: boolean;
}

export function AutoDeductPenaltiesButton({ periodId, disabled = false }: Props) {
  const [pending, start] = useTransition();
  const [state, setState] = useState<FormState>();

  const handleDeduct = () => {
    if (
      !window.confirm(
        "Audit this pay cut-off for attendance infractions (No Time In, Missing Clock Out / System Time-Out, Undertime, Lates) and automatically record and deduct all corresponding penalties with full timestamp trace?"
      )
    ) {
      return;
    }

    setState(undefined);
    start(async () => {
      const res = await autoDeductAttendancePenalties(periodId);
      setState(res);
    });
  };

  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={disabled || pending}
        onClick={handleDeduct}
        className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-danger to-danger/90 px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-danger/20 transition hover:brightness-110 active:scale-95 disabled:opacity-50"
      >
        <span>⚡</span>
        <span>
          {pending
            ? "Auditing & Deducting Attendance Penalties…"
            : "1-Click: Deduct All Attendance Penalties (with Time Stamp Trace)"}
        </span>
      </button>

      {state?.error && <Alert kind="error">{state.error}</Alert>}
      {state?.ok && <Alert kind="success">{state.ok}</Alert>}
    </div>
  );
}
