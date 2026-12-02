"use client";

import { useState, useTransition } from "react";
import { Badge, Card } from "@/components/ui";
import { setStatutoryDeduction } from "./setup/actions";
import type { FormState } from "@/app/login/actions";

interface Props {
  deductStatutory: boolean;
  className?: string;
}

const STATUTORY_ITEMS = [
  {
    name: "SSS / GSIS",
    icon: "🛡️",
    desc: "Social Security System",
    code: "RA 11199",
  },
  {
    name: "PhilHealth",
    icon: "🏥",
    desc: "Health Insurance",
    code: "UHC Act",
  },
  {
    name: "Pag-IBIG",
    icon: "🏠",
    desc: "HDMF Housing Fund",
    code: "RA 9679",
  },
  {
    name: "BIR Tax",
    icon: "⚖️",
    desc: "Withholding Tax",
    code: "TRAIN Law",
  },
] as const;

export function MandatedBenefitsBar({ deductStatutory, className = "" }: Props) {
  const [pending, start] = useTransition();
  const [state, setState] = useState<FormState>();
  const [isDeducting, setIsDeducting] = useState(deductStatutory);

  const handleToggle = (value: boolean) => {
    if (value === isDeducting || pending) return;
    setIsDeducting(value);
    start(async () => {
      const res = await setStatutoryDeduction(value);
      setState(res);
      if (res?.error) {
        setIsDeducting(!value); // revert
      }
    });
  };

  return (
    <Card className={`space-y-4 border-brand/30 bg-surface/90 shadow-sm ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-xl" aria-hidden>🇵🇭</span>
            <h2 className="text-base font-semibold text-ink">Mandated Statutory Benefits & Withholding Tax</h2>
            <Badge tone={isDeducting ? "success" : "warning"}>
              {isDeducting ? "✓ Deducted from Net Pay" : "○ Show Only (Exempt / Not Deducted)"}
            </Badge>
          </div>
          <p className="text-xs text-muted">
            {isDeducting
              ? "All mandated government contributions (SSS, PhilHealth, Pag-IBIG) and withholding tax are actively deducted from net pay."
              : "Mandated benefits are calculated and displayed on the payslip voucher for audit & compliance, but net pay is not reduced."}
          </p>
        </div>

        {/* Automatic One-Click Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={pending || isDeducting}
            onClick={() => handleToggle(true)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition active:scale-95 disabled:cursor-default ${
              isDeducting
                ? "bg-success text-white shadow-sm ring-2 ring-success/30"
                : "border border-line bg-surface text-muted hover:border-brand hover:text-ink disabled:opacity-50"
            }`}
          >
            <span>🛡️</span>
            <span>{pending && isDeducting ? "Updating…" : "Deduct Mandated Benefits"}</span>
            {isDeducting && <span className="rounded-full bg-white/20 px-1.5 py-0.2 text-[10px] font-bold">Active</span>}
          </button>

          <button
            type="button"
            disabled={pending || !isDeducting}
            onClick={() => handleToggle(false)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition active:scale-95 disabled:cursor-default ${
              !isDeducting
                ? "bg-warning/20 text-warning shadow-sm ring-2 ring-warning/30 font-bold"
                : "border border-line bg-surface text-muted hover:border-brand hover:text-ink disabled:opacity-50"
            }`}
          >
            <span>👁️</span>
            <span>{pending && !isDeducting ? "Updating…" : "Show Only (Do Not Deduct)"}</span>
            {!isDeducting && <span className="rounded-full bg-warning/20 px-1.5 py-0.2 text-[10px] font-bold">Active</span>}
          </button>
        </div>
      </div>

      {/* Grid of Mandated Statutory Items */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {STATUTORY_ITEMS.map((item) => (
          <div
            key={item.name}
            className={`flex items-center gap-3 rounded-xl border p-2.5 transition ${
              isDeducting ? "border-success/30 bg-success/5" : "border-line bg-bg/50"
            }`}
          >
            <span className="text-2xl" aria-hidden>{item.icon}</span>
            <div className="min-w-0">
              <p className="text-xs font-bold leading-tight text-ink">{item.name}</p>
              <p className="truncate text-[11px] text-muted">{item.desc}</p>
              <span className={`inline-block mt-0.5 text-[10px] font-medium ${isDeducting ? "text-success font-semibold" : "text-muted"}`}>
                {isDeducting ? "Deductible" : "Informational"}
              </span>
            </div>
          </div>
        ))}
      </div>

      {state?.error && <p role="alert" className="text-xs font-medium text-danger">{state.error}</p>}
      {state?.ok && <p role="status" className="text-xs font-medium text-success">{state.ok}</p>}
    </Card>
  );
}
