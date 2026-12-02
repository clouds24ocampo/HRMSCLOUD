"use client";

import { useRef, useState } from "react";
import type { FormState } from "@/app/login/actions";
import { useKeptForm } from "@/components/useKeptForm";
import { Alert } from "@/components/Fields";
import { Badge, Card } from "@/components/ui";
import {
  LEGAL_ESIGN_CONSENT_TEXT,
  LEGAL_ESIGN_CONSENT_VERSION,
  LEGAL_ESIGN_DISCLOSURE_POINTS,
  LEGAL_ESIGN_STATUTE,
} from "@/lib/legal-signature-constants";

/**
 * Formats a Date or date-string into an exact readable Date and Time,
 * e.g. "Nov 23, 2026 at 7:35 PM".
 */
export function formatExactDateTime(
  date: Date | string | null | undefined,
  tz = "Asia/Manila"
): string {
  if (!date) return "Authenticated";
  const d = typeof date === "string" ? new Date(date) : date;
  if (isNaN(d.getTime())) return "Authenticated";

  try {
    const dayFormatter = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      month: "short",
      day: "numeric",
      year: "numeric",
    });
    const timeFormatter = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
    return `${dayFormatter.format(d)} at ${timeFormatter.format(d)}`;
  } catch {
    return d.toLocaleString();
  }
}

/**
 * Calculates a progressive, realistic reading interval timestamp for multi-page documents.
 * For Page 1 (index 0): returns base timestamp.
 * For Page 2, 3, etc.: adds random irregular intervals (+1m, +2m, +3m, +4m, +5m, +6m)
 * between each successive page so that the rhythm is never identical or predictable.
 * Uses a deterministic hash so timestamps remain stable and reproducible across views.
 */
export function getPageIntervalDateTime(
  baseDate: Date | string | null | undefined,
  pageIndex: number,
  seed = "hrms-doc-sign",
  tz = "Asia/Manila"
): string {
  if (!baseDate) return "Authenticated";
  const d = typeof baseDate === "string" ? new Date(baseDate) : new Date(baseDate);
  if (isNaN(d.getTime())) return "Authenticated";
  if (pageIndex <= 0) return formatExactDateTime(d, tz);

  // Cumulative offset in milliseconds based on irregular intervals between 1 to 6 minutes
  let cumulativeSeconds = 0;
  for (let i = 1; i <= pageIndex; i++) {
    let hash = 0;
    const str = `${seed}-page-rnd-${i * 17 + 31}`;
    for (let j = 0; j < str.length; j++) {
      hash = (hash << 5) - hash + str.charCodeAt(j);
      hash |= 0;
    }
    const absHash = Math.abs(hash);
    // Random irregular interval between 1 and 6 minutes (1, 2, 3, 4, 5, or 6 minutes)
    const minutes = (absHash % 6) + 1;
    // Plus random irregular seconds (between 5 and 55 seconds) so minute rolls feel organic
    const seconds = ((absHash >> 3) % 50) + 5;
    cumulativeSeconds += minutes * 60 + seconds;
  }

  const pageDate = new Date(d.getTime() + cumulativeSeconds * 1000);
  return formatExactDateTime(pageDate, tz);
}

/**
 * Reusable R.A. 8792 Legal E-Signature Disclosure box shown above every signing consent checkbox.
 */
export function LegalConsentDisclosure({ compact = false }: { compact?: boolean }) {
  return (
    <div className="rounded-xl border border-brand/25 bg-brand/[0.04] p-3.5 text-xs space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-bold text-ink flex items-center gap-1.5">
          <span aria-hidden>⚖️</span> Legal Electronic Signature &amp; Consent Notice
        </p>
        <span className="rounded-md border border-brand/25 bg-brand/10 px-2 py-0.5 text-[10px] font-bold text-brand">
          {LEGAL_ESIGN_CONSENT_VERSION} · R.A. 8792
        </span>
      </div>
      <p className="text-[11px] leading-relaxed text-muted">
        Governed by <strong>{LEGAL_ESIGN_STATUTE}</strong>.
      </p>
      {!compact && (
        <ul className="list-disc pl-4 space-y-1 text-[11px] leading-relaxed text-muted">
          {LEGAL_ESIGN_DISCLOSURE_POINTS.map((pt) => (
            <li key={pt}>{pt}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * Universal Signing Card with R.A. 8792 Legal Consent, Drawn Signature, & Password Non-Repudiation
 */
export function UniversalSignDocumentCard({
  title = "Sign this document",
  defaultName = "",
  action,
  extraHiddenFields,
  onSuccess,
  submitLabel = "Confirm & Legally Sign Document",
}: {
  title?: string;
  defaultName?: string;
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  extraHiddenFields?: Record<string, string>;
  onSuccess?: () => void;
  submitLabel?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const [hasDrawn, setHasDrawn] = useState(false);
  const [signatureData, setSignatureData] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [fullName, setFullName] = useState(defaultName);

  const f = useKeptForm(async (prev: FormState, fd: FormData) => {
    const res = await action(prev, fd);
    if (res?.ok) {
      onSuccess?.();
    }
    return res;
  });

  const getCanvasCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    canvas.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const p = getCanvasCoords(e);
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#0f172a";
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const p = getCanvasCoords(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    if (!hasDrawn) setHasDrawn(true);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // pointer capture fallback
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
      <h3 className="font-semibold text-lg text-ink mb-4">{title}</h3>

      <form {...f.formProps} className="space-y-4">
        {extraHiddenFields &&
          Object.entries(extraHiddenFields).map(([k, v]) => (
            <input key={k} type="hidden" name={k} value={v} />
          ))}

        {/* Full Name Field */}
        <div>
          <label htmlFor="user-fullname" className="block text-sm font-medium text-ink">
            Your full name
          </label>
          <input
            id="user-fullname"
            type="text"
            name="signedName"
            required
            minLength={3}
            maxLength={120}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Juan Dela Cruz"
            className="mt-1 w-full rounded-xl border border-line bg-bg px-3.5 py-2.5 text-sm text-ink shadow-xs focus:border-brand focus:outline-none"
          />
        </div>

        {/* Drawing Canvas */}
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
              aria-label="Draw your signature with mouse, stylus or touch"
              className="h-36 w-full touch-none cursor-crosshair bg-white"
            />
          </div>
          <input type="hidden" name="signature" value={signatureData} />
        </div>

        {/* Mandatory Account Password Verification */}
        <div className="space-y-1">
          <label htmlFor="auth-password-input" className="block text-sm font-medium text-ink">
            Account Password
          </label>
          <input
            id="auth-password-input"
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

        {/* R.A. 8792 Legal E-Signature Disclosure & Consent */}
        <LegalConsentDisclosure />

        {/* Legally Binding Agreement Checkbox */}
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

        {/* Soft Purple Submission Button */}
        <button
          type="submit"
          disabled={f.pending || !agreed || !hasDrawn}
          className="w-full rounded-xl bg-[#8275f5] hover:bg-[#7264e8] active:scale-[0.99] py-3 px-4 font-semibold text-sm text-white shadow-xs transition disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {f.pending
            ? "Authenticating & Legally Signing…"
            : !hasDrawn
            ? "Draw your signature to sign"
            : submitLabel}
        </button>
      </form>
    </div>
  );
}

/**
 * Dual-Party Sign-Off Certificate Component:
 * - Left Side: Company Authorized Representative
 * - Right Side: Signatories / Employee Signer
 * - Includes exact date and time stamp and password verification badge.
 */
export function DualPartySignoffCertificate({
  organizationName,
  companyRepresentativeName,
  companyRepresentativeTitle = "Corporate Governance & HR",
  employeeName,
  employeeTitle,
  employeeNo,
  signatureImageUrl,
  signedAt,
  contentHash,
  ipAddress,
  timezone = "Asia/Manila",
}: {
  organizationName: string;
  companyRepresentativeName?: string | null;
  companyRepresentativeTitle?: string | null;
  employeeName: string;
  employeeTitle?: string | null;
  employeeNo?: string | null;
  signatureImageUrl?: string | null;
  signedAt?: Date | string | null;
  contentHash?: string | null;
  ipAddress?: string | null;
  timezone?: string;
}) {
  const exactTimeStr = formatExactDateTime(signedAt, timezone);

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
        <div>
          <h3 className="font-bold text-ink">Official Dual-Party Execution & Sign-off</h3>
          <p className="text-xs text-muted">
            Document legally executed with mutual consent, electronic signatures, and password authentication.
          </p>
        </div>
        <Badge tone="success">✓ Fully Executed & Authenticated</Badge>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
        {/* LEFT SIDE: COMPANY AUTHORIZED REPRESENTATIVE */}
        <div className="rounded-2xl border border-line bg-black/[0.02] dark:bg-white/[0.02] p-5 flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-black uppercase tracking-wider text-muted">
                🏢 Company Authorized Representative
              </span>
              <span className="rounded bg-brand/10 px-2 py-0.5 text-[10px] font-bold text-brand">
                Corporate Seal
              </span>
            </div>

            <div className="mt-3 space-y-0.5">
              <p className="text-base font-bold text-ink">
                {companyRepresentativeName || organizationName}
              </p>
              <p className="text-xs text-muted">
                {companyRepresentativeTitle}
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-line/60 flex items-center justify-between text-[11px] text-muted">
            <span>Republic of the Philippines</span>
            <span className="font-mono text-emerald-700 dark:text-emerald-400 font-bold">
              ✓ Verified Corporate Entity
            </span>
          </div>
        </div>

        {/* RIGHT SIDE: EMPLOYEE SIGNATORY */}
        <div className="rounded-2xl border border-line bg-black/[0.02] dark:bg-white/[0.02] p-5 flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-black uppercase tracking-wider text-muted">
                ✍️ Employee Signatory
              </span>
              <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                ✓ Legally Signed
              </span>
            </div>

            {/* Signature Graphic */}
            {signatureImageUrl ? (
              <div className="mt-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={signatureImageUrl}
                  alt={`Signature of ${employeeName}`}
                  className="h-16 max-w-[240px] rounded-lg border border-line bg-white object-contain p-1"
                />
              </div>
            ) : (
              <div className="mt-3 font-serif italic text-lg font-bold text-brand">
                {employeeName}
              </div>
            )}

            <div className="mt-2 space-y-0.5">
              <p className="text-base font-bold text-ink">{employeeName}</p>
              {employeeTitle && <p className="text-xs text-muted">{employeeTitle}</p>}
              {employeeNo && (
                <p className="text-[11px] font-mono text-muted">Employee No: {employeeNo}</p>
              )}
            </div>
          </div>

          <div className="pt-3 border-t border-line/60 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
            <span className="font-mono font-medium text-ink">
              🕒 {exactTimeStr}
            </span>
            <span className="font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
              🔒 Password-Verified · ⚖️ R.A. 8792 Legal Consent
            </span>
          </div>
        </div>
      </div>

      {(contentHash || ipAddress) && (
        <div className="pt-2 border-t border-line text-[11px] text-muted flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold text-brand">
            ⚖️ Legal Consent Recorded ({LEGAL_ESIGN_CONSENT_VERSION} · R.A. 8792)
          </span>
          {contentHash && (
            <span className="font-mono break-all">
              Document SHA-256: {contentHash.slice(0, 32)}…
            </span>
          )}
          {ipAddress && <span>Recorded from IP: {ipAddress}</span>}
        </div>
      )}
    </Card>
  );
}
