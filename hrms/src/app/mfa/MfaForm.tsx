"use client";

import { useActionState } from "react";
import Link from "next/link";
import { confirmMfa, type MfaState } from "./actions";
import { Field, SubmitButton, Alert } from "@/components/Fields";

export function MfaForm({ enabled, qr, secret, home }: { enabled: boolean; qr: string | null; secret: string | null; home: string }) {
  const [state, action, pending] = useActionState(confirmMfa, undefined as MfaState);
  if (state?.codes) {
    return (
      <section className="w-full max-w-md rounded-2xl border border-line-strong bg-surface p-6">
        <h1 className="text-2xl font-semibold">Save these backup codes</h1>
        <p className="mt-2 text-sm text-muted">Each code works once if you lose the authenticator. They will not be shown again.</p>
        <ul className="mt-4 grid grid-cols-2 gap-2 font-mono text-sm">
          {state.codes.map((c) => <li key={c} className="rounded-lg border border-line bg-bg px-3 py-2">{c}</li>)}
        </ul>
        <Link href={home} className="mt-6 flex min-h-11 items-center justify-center rounded-lg bg-brand font-semibold text-brand-ink">Continue</Link>
      </section>
    );
  }
  return (
    <section className="w-full max-w-md rounded-2xl border border-line-strong bg-surface p-6">
      <h1 className="text-2xl font-semibold">{enabled ? "Enter your code" : "Set up the authenticator"}</h1>
      <p className="mt-2 text-sm text-muted">
        {enabled
          ? "Admin and payroll sign-in needs the 6-digit code from your authenticator app."
          : "Scan the code with an authenticator app, then enter the 6-digit code."}
      </p>
      {qr && secret && (
        <div className="mt-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt="Authenticator setup code" width={220} height={220} className="mx-auto rounded-lg bg-white p-2" />
          <p className="mt-3 break-all text-center font-mono text-xs text-muted">{secret}</p>
        </div>
      )}
      <form action={action} className="mt-4 space-y-4">
        <Field label="6-digit code" id="code" inputMode="numeric" autoComplete="one-time-code" required autoFocus />
        {state?.error && <Alert kind="error">{state.error}</Alert>}
        <SubmitButton pending={pending}>Continue</SubmitButton>
      </form>
    </section>
  );
}
