"use client";

import { useState, useRef, useTransition } from "react";
import { useKeptForm } from "@/components/useKeptForm";
import { Alert } from "@/components/Fields";
import { buttonClass, ghostClass, inputClass } from "@/components/ui";
import { LegalConsentDisclosure } from "@/components/DualPartySignoff";
import { LEGAL_ESIGN_CONSENT_TEXT, LEGAL_ESIGN_CONSENT_VERSION } from "@/lib/legal-signature-constants";
import { acknowledgeHandbookAction, createHandbookSectionAction, installItHandbookAction, updateHandbookSectionAction } from "./actions";
import type { FormState } from "@/app/login/actions";

export function AcknowledgeHandbookForm({ defaultName = "" }: { defaultName?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const [hasDrawn, setHasDrawn] = useState(false);
  const [signatureData, setSignatureData] = useState("");
  const [fullName, setFullName] = useState(defaultName);
  const [agreed, setAgreed] = useState(false);
  const f = useKeptForm(acknowledgeHandbookAction);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    canvas.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#0f172a";
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    ctx.lineTo(x, y);
    ctx.stroke();
    if (!hasDrawn) setHasDrawn(true);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // pointer release
    }
    if (canvasRef.current) {
      setSignatureData(canvasRef.current.toDataURL("image/png"));
    }
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawn(false);
    setSignatureData("");
  };

  return (
    <div className="rounded-2xl border border-line bg-surface p-6 shadow-xs">
      <h3 className="font-semibold text-lg text-ink mb-4">Sign this document</h3>

      <form {...f.formProps} className="space-y-4">
        <div>
          <label htmlFor="handbook-signedName" className="block text-sm font-medium text-ink">
            Your full name
          </label>
          <input
            id="handbook-signedName"
            type="text"
            name="signedName"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Juan Dela Cruz"
            className="mt-1 w-full rounded-xl border border-line bg-bg px-3.5 py-2.5 text-sm text-ink shadow-xs focus:border-brand focus:outline-none"
          />
        </div>

        <div>
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-ink">Sign here</span>
            <button
              type="button"
              onClick={clearCanvas}
              className="text-sm text-muted hover:text-ink transition"
            >
              Clear
            </button>
          </div>
          <div className="mt-1 overflow-hidden rounded-xl border-2 border-dashed border-line bg-white">
            <canvas
              ref={canvasRef}
              width={600}
              height={180}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
              aria-label="Draw your signature"
              className="h-36 w-full touch-none cursor-crosshair bg-white"
            />
          </div>
          <input type="hidden" name="signature" value={signatureData} />
        </div>

        <div className="space-y-1">
          <label htmlFor="handbook-password" className="block text-sm font-medium text-ink">
            Account Password
          </label>
          <input
            id="handbook-password"
            type="password"
            name="password"
            required
            autoComplete="current-password"
            placeholder="Enter your account login password to authenticate"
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
          disabled={f.pending || !agreed || !hasDrawn}
          className="w-full rounded-xl bg-[#8275f5] hover:bg-[#7264e8] active:scale-[0.99] py-3 px-4 font-semibold text-sm text-white shadow-xs transition disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {f.pending
            ? "Authenticating & Signing…"
            : !hasDrawn
            ? "Draw your signature to sign"
            : "Confirm & Sign Document"}
        </button>
      </form>
    </div>
  );
}

export function EditHandbookSectionForm({
  section,
  onClose,
}: {
  section: { id: string; title: string; content: string };
  onClose: () => void;
}) {
  const f = useKeptForm(async (prev, fd) => {
    const res = await updateHandbookSectionAction(section.id, prev, fd);
    if (res?.ok) onClose();
    return res;
  });

  return (
    <form {...f.formProps} className="rounded-xl border border-line bg-surface p-4 space-y-3">
      <label className="block text-sm font-medium">
        Chapter Title
        <input
          name="title"
          required
          defaultValue={section.title}
          className={inputClass}
        />
      </label>

      <label className="block text-sm font-medium">
        Content
        <textarea
          name="content"
          required
          rows={10}
          defaultValue={section.content}
          className={`${inputClass} font-mono text-xs`}
        />
      </label>

      {f.state?.error && <Alert kind="error">{f.state.error}</Alert>}
      {f.state?.ok && <Alert kind="success">{f.state.ok}</Alert>}

      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className={ghostClass}>
          Cancel
        </button>
        <button disabled={f.pending} className={buttonClass}>
          {f.pending ? "Saving…" : "Save Section"}
        </button>
      </div>
    </form>
  );
}

export function AddHandbookSectionForm({ onDone }: { onDone?: () => void } = {}) {
  const [open, setOpen] = useState(false);
  const f = useKeptForm(async (prev, fd) => {
    const res = await createHandbookSectionAction(prev, fd);
    if (res?.ok) {
      setOpen(false);
      onDone?.();
    }
    return res;
  });

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-xl border border-dashed border-line p-4 text-center text-sm font-semibold text-brand hover:border-brand w-full"
      >
        + Add New Chapter to Handbook
      </button>
    );
  }

  return (
    <form {...f.formProps} className="rounded-2xl border border-line bg-surface p-5 space-y-4">
      <h3 className="font-bold text-ink">Add New Handbook Chapter</h3>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <label className="block text-xs font-medium">
            Chapter Title
            <input name="title" required placeholder="e.g. 9. Remote Work & Hybrid Schedule Guidelines" className={inputClass} />
          </label>
        </div>
        <div>
          <label className="block text-xs font-medium">
            Slug (lowercase, hyphens)
            <input name="slug" required placeholder="remote-work-guidelines" className={inputClass} />
          </label>
        </div>
      </div>

      <label className="block text-xs font-medium">
        Content
        <textarea name="content" required rows={8} placeholder="Draft the guidelines and rules for this chapter..." className={`${inputClass} font-mono text-xs`} />
      </label>

      <label className="block text-xs font-medium">
        Sort Order Position
        <input name="sortOrder" type="number" defaultValue={9} min={1} max={999} className={inputClass} />
      </label>

      {f.state?.error && <Alert kind="error">{f.state.error}</Alert>}
      {f.state?.ok && <Alert kind="success">{f.state.ok}</Alert>}

      <div className="flex justify-end gap-2">
        <button type="button" onClick={() => setOpen(false)} className={ghostClass}>
          Cancel
        </button>
        <button disabled={f.pending} className={buttonClass}>
          {f.pending ? "Adding…" : "Add Chapter"}
        </button>
      </div>
    </form>
  );
}

// HR: replaces the generic starter chapters with the full IT company handbook (software, hardware, cloud, network, security, Wi-Fi).
export function InstallItHandbookButton({ installed }: { installed: boolean }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<FormState>();
  return (
    <div className="space-y-2">
      <button
        disabled={pending}
        onClick={() => { if (confirm(installed ? "Update the IT company handbook chapters to the latest text? Chapters you edited by hand are kept." : "Replace the generic starter chapters with the full IT company handbook? Chapters you edited by hand are kept.")) start(async () => setMsg(await installItHandbookAction())); }}
        className="rounded-lg border border-brand bg-brand/10 px-4 py-2 text-sm font-semibold text-brand transition hover:bg-brand/20 active:scale-95 disabled:opacity-60"
      >
        {pending ? "Installing…" : installed ? "Update the IT company handbook" : "Install the IT company handbook"}
      </button>
      {msg?.error && <p className="text-sm text-danger">{msg.error}</p>}
      {msg?.ok && <p className="text-sm text-success">{msg.ok}</p>}
    </div>
  );
}
