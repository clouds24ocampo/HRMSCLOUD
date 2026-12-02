"use client";

import { useRef, useState, useTransition } from "react";
import type { FormState } from "@/app/login/actions";
import { useKeptForm } from "@/components/useKeptForm";
import { Alert, Field, SubmitButton } from "@/components/Fields";
import { inputClass } from "@/components/ui";
import { LegalConsentDisclosure } from "@/components/DualPartySignoff";
import { LEGAL_ESIGN_CONSENT_TEXT, LEGAL_ESIGN_CONSENT_VERSION } from "@/lib/legal-signature-constants";
import { archivePolicy, publishPolicy, restorePolicy, signPolicy } from "./actions";

export function PublishPolicyForm({ kinds }: { kinds: { value: string; label: string }[] }) {
  const f = useKeptForm(publishPolicy);
  return (
    <form {...f.formProps} encType="multipart/form-data" className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Title" id="title" required maxLength={120} placeholder="Code of Conduct" />
        <label className="block text-sm font-medium">
          Kind
          <select name="kind" defaultValue="COMPANY_POLICY" className={inputClass}>
            {kinds.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
          </select>
        </label>
      </div>
      <label className="block text-sm font-medium">
        PDF file
        <input type="file" name="file" accept="application/pdf" className={`${inputClass} file:mr-3 file:rounded-md file:border-0 file:bg-brand/10 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-brand`} />
      </label>
      <label className="block text-sm font-medium">
        …or the text of the policy
        <textarea name="body" rows={5} maxLength={50_000} className={inputClass} />
      </label>
      <label className="flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" name="requiresSignature" defaultChecked className="h-4 w-4 accent-brand" /> Every employee must sign it
      </label>
      <p className="text-xs text-muted">Using the title of a current policy publishes a new version: everyone signs again, and earlier signatures stay on record with the old version.</p>
      {f.state?.error && <Alert kind="error">{f.state.error}</Alert>}
      {f.state?.ok && <Alert kind="success">{f.state.ok}</Alert>}
      <SubmitButton pending={f.pending}>Publish</SubmitButton>
    </form>
  );
}

export function ArchivePolicyButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} onClick={() => window.confirm("Archive this policy? Signatures stay on record.") && start(() => archivePolicy(id))} className="rounded-lg border border-line px-3 py-1.5 text-sm font-medium transition hover:bg-bg disabled:opacity-60">
      Archive
    </button>
  );
}

export function RestorePolicyButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  return (
    <span className="flex flex-col items-end gap-1">
      <button type="button" disabled={pending} onClick={() => start(async () => setError((await restorePolicy(id))?.error ?? ""))} className="rounded-lg border border-line px-3 py-1.5 text-sm font-medium transition hover:bg-bg disabled:opacity-60">
        Restore
      </button>
      {error && <span role="alert" className="text-xs text-danger">{error}</span>}
    </span>
  );
}

// A drawn signature: mouse, pen or finger. Sent as a PNG with the typed name and password authentication.
// Matches the user's exact specification in media_1795433384490_e7317523.png
export function SignPolicyForm({
  policyId,
  defaultName,
  action = signPolicy,
}: {
  policyId: string;
  defaultName: string;
  action?: (policyId: string, prev: FormState, form: FormData) => Promise<FormState>;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [drawn, setDrawn] = useState(false);
  const [sig, setSig] = useState("");
  const [fullName, setFullName] = useState(defaultName);
  const [agreed, setAgreed] = useState(false);
  const f = useKeptForm(action.bind(null, policyId));

  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = canvas.current!;
    const r = c.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * c.width, y: ((e.clientY - r.top) / r.height) * c.height };
  };
  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    canvas.current!.setPointerCapture(e.pointerId);
    drawing.current = true;
    const p = point(e);
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#0f172a";
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  };
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    const ctx = canvas.current!.getContext("2d")!;
    const p = point(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    if (!drawn) setDrawn(true);
  };
  const up = () => {
    if (!drawing.current) return;
    drawing.current = false;
    if (canvas.current) {
      setSig(canvas.current.toDataURL("image/png"));
    }
  };
  const clear = () => {
    const c = canvas.current!;
    c.getContext("2d")!.clearRect(0, 0, c.width, c.height);
    setDrawn(false);
    setSig("");
  };

  return (
    <form {...f.formProps} className="space-y-4">
      <div>
        <label htmlFor="policy-signedName" className="block text-sm font-medium text-ink">
          Your full name
        </label>
        <input
          id="policy-signedName"
          name="signedName"
          type="text"
          required
          minLength={3}
          maxLength={120}
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          className="mt-1 w-full rounded-xl border border-line bg-bg px-3.5 py-2.5 text-sm text-ink shadow-xs focus:border-brand focus:outline-none"
        />
      </div>

      <div>
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-ink">Sign here</span>
          <button type="button" onClick={clear} className="text-sm text-muted hover:text-ink transition">
            Clear
          </button>
        </div>
        <div className="mt-1 overflow-hidden rounded-xl border-2 border-dashed border-line bg-white">
          <canvas
            ref={canvas}
            width={600}
            height={180}
            aria-label="Signature box: draw your signature with a finger, pen or mouse"
            role="img"
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerLeave={up}
            className="h-36 w-full touch-none cursor-crosshair bg-white"
          />
        </div>
        <input type="hidden" name="signature" value={sig} />
      </div>

      <div className="space-y-1">
        <label htmlFor="auth-password" className="block text-sm font-medium text-ink">
          Account Password
        </label>
        <input
          id="auth-password"
          type="password"
          name="password"
          required
          autoComplete="current-password"
          placeholder="Enter your account login password to verify identity"
          className="w-full rounded-xl border border-line bg-bg px-3.5 py-2.5 text-sm text-ink shadow-xs focus:border-brand focus:outline-none"
        />
        <p className="text-[11px] text-muted">
          Your account password verifies your identity and guarantees that this document is executed with your knowledge.
        </p>
      </div>

      <LegalConsentDisclosure />

      <label className="flex items-start gap-2.5 text-xs text-ink/90 cursor-pointer pt-1">
        <input
          type="checkbox"
          name="agree"
          required
          checked={agreed}
          onChange={(e) => setAgreed(e.target.checked)}
          className="mt-0.5 h-4 w-4 rounded accent-[#8275f5]"
        />
        <span className="leading-relaxed">{LEGAL_ESIGN_CONSENT_TEXT}</span>
      </label>
      <input type="hidden" name="legalConsent" value={agreed ? "on" : ""} />
      <input type="hidden" name="consentVersion" value={LEGAL_ESIGN_CONSENT_VERSION} />

      {f.state?.error && <Alert kind="error">{f.state.error}</Alert>}
      {f.state?.ok && <Alert kind="success">{f.state.ok}</Alert>}

      <button
        type="submit"
        disabled={f.pending || !drawn || !agreed}
        className="w-full rounded-xl bg-[#8275f5] hover:bg-[#7264e8] active:scale-[0.99] py-3 px-4 font-semibold text-sm text-white shadow-xs transition disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {f.pending
          ? "Signing…"
          : !drawn
          ? "Draw your signature to sign"
          : "Confirm & Sign Document"}
      </button>
    </form>
  );
}
