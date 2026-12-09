"use client";

import { useState, useRef, useEffect, useTransition } from "react";
import { Badge } from "@/components/ui";
import { getPageIntervalDateTime } from "@/components/DualPartySignoff";
import { useLanguage } from "@/components/LanguageProvider";

export type BookPage = {
  id: string;
  title: string;
  content: string;
  sortOrder?: number;
  category?: string;
  slug?: string;
};

export type DualPartySignatureData = {
  // Employee signatory
  employeeSignatureImage?: string | null;
  employeeSignedName?: string | null;
  employeeSignedAt?: Date | string | null;
  employeeTitle?: string | null;
  employeeNo?: string | null;
  isAuthenticated?: boolean;
  authMethod?: string | null;
  
  // Company representative
  companyRepresentativeName?: string | null;
  companyRepresentativeTitle?: string | null;
  companySignatureImage?: string | null;
  companySignedAt?: Date | string | null;
};

export function BookReader({
  title,
  subtitle,
  documentType = "HANDBOOK",
  organizationName,
  pages,
  isSigned,
  signatureData,
  signAction,
  allowSigning = false,
  signButtonText = "Sign All Pages via E-Signature",
  initialLang = "en",
}: {
  title: string;
  subtitle?: string;
  documentType?: "HANDBOOK" | "POLICY" | "CONTRACT";
  organizationName: string;
  pages: BookPage[];
  isSigned: boolean;
  signatureData?: DualPartySignatureData | null;
  signAction?: (formData: FormData) => Promise<{ error?: string; success?: boolean }>;
  allowSigning?: boolean;
  signButtonText?: string;
  initialLang?: "en" | "tl";
}) {
  const { lang: systemLang } = useLanguage();
  const [prevSystemLang, setPrevSystemLang] = useState(systemLang);
  const [currentPage, setCurrentPage] = useState(0);
  const [docLang, setDocLang] = useState<"en" | "tl">(initialLang === "tl" || systemLang === "tl" ? "tl" : "en");
  const [translatedDocTitle, setTranslatedDocTitle] = useState<string | null>(null);
  const [translatedPages, setTranslatedPages] = useState<Record<string, { title: string; content: string }>>({});
  const [failedPages, setFailedPages] = useState<Record<string, string>>({});
  const [showSignModal, setShowSignModal] = useState(false);

  if (prevSystemLang !== systemLang) {
    setPrevSystemLang(systemLang);
    setDocLang(systemLang);
  }
  const [password, setPassword] = useState("");
  const [signedName, setSignedName] = useState(signatureData?.employeeSignedName || "");
  const [hasDrawn, setHasDrawn] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);

  const safePages = pages.length > 0 ? pages : [
    { id: "empty", title: "Document Overview", content: "No sections found." }
  ];

  const current = safePages[currentPage] || safePages[0];
  const progressPercent = Math.round(((currentPage + 1) / safePages.length) * 100);
  const translatedCurrent = docLang === "tl" ? translatedPages[current.id] : undefined;
  const translateError = docLang === "tl" ? failedPages[current.id] ?? null : null;
  const translatingPage = docLang === "tl" && !translatedCurrent && !translateError;
  const displayDocTitle = docLang === "tl" && translatedDocTitle ? translatedDocTitle : title;
  const displayPageTitle = translatedCurrent?.title ?? current.title;
  const displayPageContent = translatedCurrent?.content ?? current.content;

  // Automatically translate the visible page whenever Tagalog mode is enabled
  useEffect(() => {
    if (docLang !== "tl") return;
    if (translatedPages[current.id] || failedPages[current.id]) return;

    let cancelled = false;

    (async () => {
      try {
        const res = await fetch("/api/translate/document", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind: "text",
            title: current.title,
            text: current.content,
          }),
        });
        if (!res.ok) {
          if (!cancelled) {
            setFailedPages((prev) => ({ ...prev, [current.id]: "Could not translate right now. Showing English." }));
          }
          return;
        }
        const data = (await res.json()) as { title?: string; content?: string; translated?: boolean };
        if (cancelled) return;
        setTranslatedPages((prev) => ({
          ...prev,
          [current.id]: {
            title: data.title || current.title,
            content: data.content || current.content,
          },
        }));
        if (!translatedDocTitle) {
          const titleRes = await fetch("/api/translate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ texts: [title] }),
          });
          if (titleRes.ok && !cancelled) {
            const titleData = (await titleRes.json()) as { translations?: string[] };
            if (titleData.translations?.[0]) setTranslatedDocTitle(titleData.translations[0]);
          }
        }
      } catch {
        if (!cancelled) {
          setFailedPages((prev) => ({ ...prev, [current.id]: "Translation failed offline. Showing English." }));
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [docLang, current.id, current.title, current.content, translatedPages, failedPages, translatedDocTitle, title]);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (showSignModal) return;
      if (e.key === "ArrowRight" || e.key === "PageDown") {
        setCurrentPage((prev) => Math.min(prev + 1, safePages.length - 1));
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        setCurrentPage((prev) => Math.max(prev - 1, 0));
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [safePages.length, showSignModal]);

  // Canvas drawing handlers with Pointer Events for mobile touch & stylus support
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

  const startDrawing = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const { x, y } = getCanvasCoords(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#1e293b";
  };

  const draw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const { x, y } = getCanvasCoords(e);
    ctx.lineTo(x, y);
    ctx.stroke();
    setHasDrawn(true);
  };

  const stopDrawing = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isDrawingRef.current) {
      isDrawingRef.current = false;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // pointer capture release fallback
      }
    }
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawn(false);
  };

  const handleSignSubmit = (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!password) {
      setError("Please enter your account password to authenticate.");
      return;
    }
    if (!hasDrawn && !signatureData?.employeeSignatureImage) {
      setError("Please provide your handwritten signature on the canvas.");
      return;
    }
    if (!signAction) {
      setError("Sign action handler is not configured.");
      return;
    }

    const canvas = canvasRef.current;
    const signatureImage = canvas ? canvas.toDataURL("image/png") : "";

    setError(null);
    startTransition(async () => {
      const fd = new FormData();
      fd.append("password", password);
      fd.append("signature", signatureImage);
      if (signedName) fd.append("signedName", signedName);

      const res = await signAction(fd);
      if (res?.error) {
        setError(res.error);
      } else {
        setShowSignModal(false);
        setPassword("");
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* Top Book Navigation & Reading Progress */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-surface p-4 shadow-xs print:hidden">
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand/10 text-brand font-bold text-sm">
            📖
          </span>
          <div>
            <h3 className="text-sm font-bold text-ink">{displayDocTitle}</h3>
            {subtitle && <p className="text-xs text-muted">{subtitle}</p>}
          </div>
        </div>

        {/* Page Switcher & Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* 1-Click English <-> Tagalog Toggle */}
          <button
            type="button"
            data-no-translate
            aria-pressed={docLang === "tl"}
            onClick={() => setDocLang((prev) => (prev === "en" ? "tl" : "en"))}
            className={`rounded-xl border px-3 py-1.5 text-xs font-bold shadow-xs transition flex items-center gap-1.5 ${
              docLang === "tl"
                ? "border-brand bg-brand/10 text-brand hover:bg-brand/15"
                : "border-line bg-bg text-ink hover:border-brand hover:text-brand"
            }`}
          >
            <span aria-hidden="true">{docLang === "tl" ? "🇵🇭" : "🌐"}</span>
            <span>
              {translatingPage
                ? "Translating to Tagalog…"
                : docLang === "tl"
                ? "Tagalog · Show English"
                : "Translate to Tagalog"}
            </span>
          </button>
          {/* Chapter Selector Dropdown */}
          <select
            value={currentPage}
            onChange={(e) => setCurrentPage(Number(e.target.value))}
            aria-label="Select page or chapter"
            className="rounded-xl border border-line bg-bg px-3 py-1.5 text-xs font-semibold text-ink shadow-xs focus:border-brand focus:outline-none"
          >
            {safePages.map((p, idx) => (
              <option key={p.id} value={idx}>
                Page {idx + 1}: {p.title}
              </option>
            ))}
          </select>

          {/* Previous Page */}
          <button
            type="button"
            disabled={currentPage === 0}
            onClick={() => setCurrentPage((prev) => Math.max(0, prev - 1))}
            className="rounded-xl border border-line bg-bg px-3 py-1.5 text-xs font-semibold text-ink shadow-xs transition hover:bg-surface disabled:opacity-40 disabled:cursor-not-allowed"
          >
            ◀ Prev Page
          </button>

          {/* Page Indicator */}
          <span className="px-2 font-mono text-xs font-bold text-muted">
            {currentPage + 1} / {safePages.length}
          </span>

          {/* Next Page */}
          <button
            type="button"
            disabled={currentPage === safePages.length - 1}
            onClick={() => setCurrentPage((prev) => Math.min(safePages.length - 1, prev + 1))}
            className="rounded-xl border border-line bg-bg px-3 py-1.5 text-xs font-semibold text-ink shadow-xs transition hover:bg-surface disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Next Page ▶
          </button>

          {/* E-Sign Trigger Button */}
          {allowSigning && !isSigned && (
            <button
              type="button"
              onClick={() => setShowSignModal(true)}
              className="rounded-xl bg-brand px-3.5 py-1.5 text-xs font-bold text-white shadow-xs transition hover:opacity-95"
            >
              ✍️ {signButtonText}
            </button>
          )}

          {isSigned && (
            <Badge tone="success">
              ✓ Fully Signed & Authenticated
            </Badge>
          )}
        </div>
      </div>

      {/* Reading Progress Line */}
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-line/40 print:hidden">
        <div
          className="h-full bg-brand transition-all duration-300"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Book Paper Reader Container */}
      <div className="relative mx-auto rounded-3xl border border-amber-900/15 dark:border-white/10 bg-[#fdfbf7] dark:bg-[#141824] p-8 sm:p-14 shadow-xl transition print:shadow-none print:border-none print:p-0">
        {/* Subtle Book Spine Fold Effect (Desktop) */}
        <div className="pointer-events-none absolute inset-y-0 left-0 hidden w-6 bg-gradient-to-r from-black/5 to-transparent sm:block dark:from-black/40" />

        {/* Page Top Header */}
        <div className="mb-8 border-b-2 border-stone-800/10 pb-4 dark:border-stone-200/10 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-mono font-bold uppercase tracking-wider text-muted">
              {organizationName} · {documentType}
            </span>
            <span className="text-muted">·</span>
            <span className="font-semibold text-brand">
              Page {currentPage + 1} of {safePages.length}
            </span>
          </div>

          <div className="font-mono text-[11px] text-muted">
            {isSigned ? (
              <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                🔒 Verified Signatures Active on this Page ({getPageIntervalDateTime(signatureData?.employeeSignedAt, currentPage, title)})
              </span>
            ) : (
              <span>Draft / Reading Mode</span>
            )}
          </div>
        </div>

        {/* Current Chapter Content */}
        <article className="min-h-[420px] space-y-6" data-no-translate>
          {docLang === "tl" && (
            <div data-no-translate className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand/25 bg-brand/5 px-3.5 py-2 text-xs text-brand">
              <span className="font-semibold">
                🇵🇭 {translatingPage ? "Isinasalin sa Tagalog ang pahinang ito…" : "Salin sa Tagalog (Para sa malinaw na pagbabasa · ang orihinal na Ingles ang opisyal na tala)"}
              </span>
              {translateError && <span className="text-danger">{translateError}</span>}
            </div>
          )}
          <header className="space-y-1">
            <span className="text-xs font-bold uppercase tracking-widest text-muted">
              {current.sortOrder ? `Section ${current.sortOrder}` : `Chapter ${currentPage + 1}`}
            </span>
            <h2 className="text-2xl sm:text-3xl font-serif font-black tracking-tight text-ink">
              {displayPageTitle}
            </h2>
          </header>

          <div className="whitespace-pre-wrap font-serif text-base leading-relaxed text-ink/90 sm:text-lg">
            {displayPageContent}
          </div>
        </article>

        {/* =============================================================== */}
        {/* RUNNING DUAL-PARTY SIGNATURE FOOTER ON EACH AND EVERY PAGE      */}
        {/* Left Side: Company Representative | Right Side: Employee Signer */}
        {/* =============================================================== */}
        <footer className="mt-14 pt-6 border-t-2 border-stone-800/20 dark:border-stone-200/20">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs">
            {/* LEFT SIDE: COMPANY REPRESENTATIVE */}
            <div className="rounded-2xl border border-stone-300/60 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.02] p-4 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-black uppercase tracking-wider text-muted">
                    🏢 Company Authorized Representative
                  </span>
                  <span className="rounded bg-stone-200/60 dark:bg-white/10 px-1.5 py-0.5 text-[10px] font-bold text-ink">
                    Official Corporate Seal
                  </span>
                </div>
                <p className="mt-2 text-sm font-bold text-ink">
                  {signatureData?.companyRepresentativeName || organizationName}
                </p>
                <p className="text-xs text-muted">
                  {signatureData?.companyRepresentativeTitle || "People Operations & Human Resources"}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-stone-300/40 dark:border-white/10 flex items-center justify-between text-[11px] text-muted">
                <span className="font-medium">Republic of the Philippines</span>
                <span className="font-mono text-[10px] text-emerald-700 dark:text-emerald-400 font-bold">
                  ✓ Verified Corporate Entity
                </span>
              </div>
            </div>

            {/* RIGHT SIDE: EMPLOYEE SIGNATORY */}
            <div className="rounded-2xl border border-stone-300/60 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.02] p-4 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-black uppercase tracking-wider text-muted">
                    ✍️ Employee Signatory
                  </span>
                  {isSigned ? (
                    <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                      ✓ Legally Signed
                    </span>
                  ) : (
                    <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                      Pending Sign-off
                    </span>
                  )}
                </div>

                {/* Signature Graphic Display */}
                {isSigned && signatureData?.employeeSignatureImage ? (
                  <div className="mt-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={signatureData.employeeSignatureImage}
                      alt="Employee Signature"
                      className="h-14 max-w-[200px] object-contain"
                    />
                  </div>
                ) : isSigned ? (
                  <div className="mt-2 font-serif italic text-lg font-bold text-brand">
                    {signatureData?.employeeSignedName || "Signed Electronically"}
                  </div>
                ) : allowSigning ? (
                  <button
                    type="button"
                    onClick={() => setShowSignModal(true)}
                    className="mt-3 w-full rounded-xl border-2 border-dashed border-[#8275f5] bg-[#8275f5]/10 p-2.5 text-center text-xs font-bold text-[#8275f5] hover:bg-[#8275f5]/20 active:scale-[0.99] transition flex items-center justify-center gap-1.5"
                  >
                    <span>✍️</span> Click here to Draw Signature & Authenticate
                  </button>
                ) : (
                  <div className="mt-3 rounded-lg border border-dashed border-stone-400/50 p-2 text-center text-xs text-muted">
                    Awaiting digital signature & password authentication
                  </div>
                )}

                <p className="mt-1 text-sm font-bold text-ink">
                  {signatureData?.employeeSignedName || "Authorized Employee"}
                </p>
                {signatureData?.employeeTitle && (
                  <p className="text-xs text-muted">{signatureData.employeeTitle}</p>
                )}
                {signatureData?.employeeNo && (
                  <p className="text-[11px] font-mono text-muted">ID: {signatureData.employeeNo}</p>
                )}
              </div>

              <div className="mt-4 pt-3 border-t border-stone-300/40 dark:border-white/10 flex flex-wrap items-center justify-between gap-1 text-[11px] text-muted">
                {isSigned ? (
                  <>
                    <span className="font-mono text-[10px] text-ink font-medium">
                      🕒 {getPageIntervalDateTime(signatureData?.employeeSignedAt, currentPage, title)}
                    </span>
                    <span className="font-bold text-emerald-700 dark:text-emerald-400">
                      🔒 Password-Verified & Authenticated
                    </span>
                  </>
                ) : (
                  <span className="text-[11px] italic text-muted">
                    Signature applies to all pages upon completion
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="mt-4 text-center text-[11px] text-muted font-mono">
            Document Sign-off · Page {currentPage + 1} of {safePages.length} · Timestamp: {getPageIntervalDateTime(signatureData?.employeeSignedAt, currentPage, title)} · Both parties acknowledge this page
          </div>
        </footer>
      </div>

      {/* Bottom Page Jumper Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <button
          type="button"
          disabled={currentPage === 0}
          onClick={() => setCurrentPage((prev) => Math.max(0, prev - 1))}
          className="rounded-xl border border-line bg-surface px-4 py-2 text-xs font-semibold text-ink shadow-xs transition hover:border-brand disabled:opacity-40"
        >
          ◀ Previous Chapter
        </button>

        <div className="flex flex-wrap gap-1">
          {safePages.map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setCurrentPage(idx)}
              className={`h-7 w-7 rounded-lg text-xs font-bold transition ${
                idx === currentPage
                  ? "bg-brand text-white shadow-xs"
                  : "border border-line bg-surface text-ink hover:bg-bg"
              }`}
            >
              {idx + 1}
            </button>
          ))}
        </div>

        <button
          type="button"
          disabled={currentPage === safePages.length - 1}
          onClick={() => setCurrentPage((prev) => Math.min(safePages.length - 1, prev + 1))}
          className="rounded-xl border border-line bg-surface px-4 py-2 text-xs font-semibold text-ink shadow-xs transition hover:border-brand disabled:opacity-40"
        >
          Next Chapter ▶
        </button>
      </div>

      {/* =============================================================== */}
      {/* SIGNATURE & PASSWORD AUTHENTICATION MODAL (Matches Image Spec)   */}
      {/* =============================================================== */}
      {showSignModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="relative w-full max-w-lg rounded-2xl border border-line bg-surface p-6 sm:p-8 shadow-2xl">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div>
                <h3 className="text-lg font-bold text-ink">Sign this document</h3>
                <p className="text-xs text-muted">
                  Signs all {safePages.length} pages of {title} with your authenticated signature
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSignModal(false)}
                className="rounded-xl p-2 text-muted hover:bg-bg hover:text-ink transition"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSignSubmit} className="mt-4 space-y-4">
              {error && (
                <div className="rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-xs font-semibold text-rose-700 dark:text-rose-300">
                  {error}
                </div>
              )}

              {/* Full Name */}
              <div>
                <label className="block text-sm font-medium text-ink">
                  Your full name
                </label>
                <input
                  type="text"
                  value={signedName}
                  onChange={(e) => setSignedName(e.target.value)}
                  placeholder="Juan Dela Cruz"
                  required
                  className="mt-1 w-full rounded-xl border border-line bg-bg px-3.5 py-2.5 text-sm text-ink shadow-xs focus:border-brand focus:outline-none"
                />
              </div>

              {/* Mobile Touch & Pointer Signature Canvas */}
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
                    width={460}
                    height={160}
                    onPointerDown={startDrawing}
                    onPointerMove={draw}
                    onPointerUp={stopDrawing}
                    onPointerLeave={stopDrawing}
                    className="h-36 w-full touch-none cursor-crosshair bg-white"
                  />
                </div>
              </div>

              {/* Password Verification Field */}
              <div className="space-y-1">
                <label className="block text-sm font-medium text-ink">
                  Account Password
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your account login password to authenticate"
                  required
                  className="w-full rounded-xl border border-line bg-bg px-3.5 py-2.5 text-sm text-ink shadow-xs focus:border-brand focus:outline-none"
                />
                <p className="text-[11px] text-muted">
                  Your account password verifies your identity and guarantees that this document is executed with your knowledge.
                </p>
              </div>

              {/* Legal Confirmation Checkbox */}
              <label className="flex items-start gap-2.5 text-xs text-ink/90 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  required
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded accent-[#8275f5]"
                />
                <span>
                  I have read this document in full, and I agree to it. I understand this electronic signature is as binding as my handwritten one.
                </span>
              </label>

              {/* Submit Buttons */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isPending || !agreed || !hasDrawn}
                  className="w-full rounded-xl bg-[#8275f5] hover:bg-[#7264e8] active:scale-[0.99] py-3 px-4 font-semibold text-sm text-white shadow-xs transition disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isPending
                    ? "Authenticating & Signing…"
                    : !hasDrawn
                    ? "Draw your signature to sign"
                    : "Confirm & Sign Document"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
