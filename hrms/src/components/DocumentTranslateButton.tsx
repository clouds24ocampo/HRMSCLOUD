"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useLanguage } from "@/components/LanguageProvider";

export type DocumentTranslateTarget =
  | { kind: "contract"; id: string; title: string }
  | { kind: "policy"; id: string; title: string }
  | { kind: "employeeDocument"; id: string; title: string }
  | { kind: "handbook"; sectionId?: string; title: string };

type TranslatedDocResult = {
  title: string;
  subtitle?: string;
  content: string;
  notice?: string;
  translated?: boolean;
  openHref?: string;
};

/**
 * One-click "Translate to Tagalog" button for any document row in the Documents tab.
 * Fetches the Tagalog translation from /api/translate/document and opens a readable modal.
 */
export function DocumentTranslateButton({
  target,
  compact = false,
}: {
  target: DocumentTranslateTarget;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TranslatedDocResult | null>(null);
  const [copied, setCopied] = useState(false);

  const handleTranslateClick = async () => {
    setOpen(true);
    if (result) return;

    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/translate/document", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          target.kind === "handbook"
            ? { kind: "handbook", sectionId: target.sectionId }
            : { kind: target.kind, id: target.id },
        ),
      });
      if (!res.ok) {
        const errBody = (await res.json().catch(() => null)) as { error?: string } | null;
        setError(errBody?.error || "Could not translate this document right now.");
        return;
      }
      const data = (await res.json()) as TranslatedDocResult;
      setResult(data);
    } catch {
      setError("Network error while translating. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const handleCopy = async () => {
    if (!result) return;
    const full = `${result.title}\n\n${result.content || result.notice || ""}`.trim();
    try {
      await navigator.clipboard.writeText(full);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard denied
    }
  };

  return (
    <>
      <button
        type="button"
        data-no-translate
        onClick={handleTranslateClick}
        title={`Translate "${target.title}" from English to Tagalog`}
        className={`inline-flex items-center gap-1.5 rounded-xl border border-brand/35 bg-brand/10 font-semibold text-brand shadow-xs transition hover:bg-brand/15 active:scale-[0.98] ${
          compact ? "px-2.5 py-1.5 text-xs" : "px-3.5 py-2 text-xs"
        }`}
      >
        <span aria-hidden="true">🇵🇭</span>
        <span>Translate to Tagalog</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Tagalog translation of ${target.title}`}
          data-no-translate
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs print:static print:bg-transparent print:p-0"
        >
          <div className="relative flex max-h-[90vh] w-full max-w-3xl flex-col rounded-2xl border border-line bg-surface shadow-2xl print:max-h-none print:border-none print:shadow-none">
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-3 border-b border-line px-6 py-4 print:hidden">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-brand/10 px-2 py-0.5 text-[11px] font-bold text-brand">
                    🇵🇭 Salin sa Tagalog
                  </span>
                  {result?.subtitle && (
                    <span className="truncate text-xs text-muted">{result.subtitle}</span>
                  )}
                </div>
                <h3 className="mt-1 truncate text-lg font-bold text-ink">
                  {result?.title || target.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close Tagalog translation"
                className="rounded-xl p-2 text-muted transition hover:bg-bg hover:text-ink"
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
              {loading && (
                <div className="space-y-3 py-8 text-center">
                  <p className="text-sm font-semibold text-brand animate-pulse">
                    Isinasalin sa Tagalog ang dokumento…
                  </p>
                  <p className="text-xs text-muted">
                    Translating document from English to Tagalog. Please wait a moment.
                  </p>
                </div>
              )}

              {error && (
                <div className="rounded-xl border border-danger/30 bg-danger/10 p-4 text-sm text-danger">
                  {error}
                </div>
              )}

              {!loading && !error && result && (
                <>
                  {result.notice && (
                    <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-900 dark:text-amber-200">
                      {result.notice}
                    </div>
                  )}

                  {result.content ? (
                    <div className="rounded-2xl border border-line bg-[#fdfbf7] dark:bg-[#141824] p-5 sm:p-7">
                      <h4 className="mb-4 border-b border-line pb-3 font-serif text-xl font-bold text-ink">
                        {result.title}
                      </h4>
                      <div className="whitespace-pre-wrap font-serif text-sm leading-relaxed text-ink/90 sm:text-base">
                        {result.content}
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-line bg-bg p-4 text-sm text-muted">
                      <p className="font-semibold text-ink">{result.title}</p>
                      {result.subtitle && <p className="mt-1 text-xs">{result.subtitle}</p>}
                    </div>
                  )}

                  <p className="text-[11px] text-muted">
                    Paalala: Ang salin sa Tagalog ay para sa mas malinaw na pag-unawa. Ang orihinal na dokumento sa Ingles ang nananatiling opisyal na tala.
                  </p>
                </>
              )}
            </div>

            {/* Modal Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-6 py-3.5 print:hidden">
              <div className="flex flex-wrap items-center gap-2">
                {result && (result.content || result.title) && (
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="rounded-xl border border-line bg-bg px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-brand hover:text-brand"
                  >
                    {copied ? "✓ Nakopya na!" : "Kopyahin (Copy)"}
                  </button>
                )}
                {result?.openHref && (
                  <Link
                    href={result.openHref}
                    target={result.openHref.endsWith("/file") ? "_blank" : undefined}
                    className="rounded-xl border border-line bg-bg px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-brand hover:text-brand"
                  >
                    Buksan ang Buong Dokumento →
                  </Link>
                )}
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-xl bg-brand px-4 py-1.5 text-xs font-bold text-white transition hover:opacity-95"
              >
                Isara (Close)
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/**
 * In-page 1-click Tagalog translation toggle for Policy detail pages (/policies/[id]).
 */
export function PolicyTranslateViewer({
  policyId,
  originalBody,
  isPdf,
  initialLang = "en",
}: {
  policyId: string;
  originalBody: string | null;
  isPdf: boolean;
  initialLang?: "en" | "tl";
}) {
  const { lang: systemLang } = useLanguage();
  const [prevSystemLang, setPrevSystemLang] = useState(systemLang);
  const [docLang, setDocLang] = useState<"en" | "tl">(
    initialLang === "tl" || systemLang === "tl" ? "tl" : "en",
  );
  const [error, setError] = useState<string | null>(null);
  const [translated, setTranslated] = useState<TranslatedDocResult | null>(null);

  if (prevSystemLang !== systemLang) {
    setPrevSystemLang(systemLang);
    setDocLang(systemLang);
  }

  const loading = docLang === "tl" && !translated && !error;

  useEffect(() => {
    if (docLang !== "tl" || translated || error) return;
    let cancelled = false;

    (async () => {
      try {
        const res = await fetch("/api/translate/document", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ kind: "policy", id: policyId }),
        });
        if (!res.ok) {
          if (!cancelled) setError("Could not translate this policy right now.");
          return;
        }
        const data = (await res.json()) as TranslatedDocResult;
        if (!cancelled) setTranslated(data);
      } catch {
        if (!cancelled) setError("Network error while translating.");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [docLang, policyId, translated, error]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-3 print:hidden">
        <div className="text-xs text-muted">
          {docLang === "tl"
            ? "🇵🇭 Viewing Tagalog translation (original English record remains official)"
            : "Read this policy in Tagalog with one click."}
        </div>
        <button
          type="button"
          data-no-translate
          aria-pressed={docLang === "tl"}
          onClick={() => setDocLang((p) => (p === "en" ? "tl" : "en"))}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
            docLang === "tl"
              ? "border-brand bg-brand/10 text-brand hover:bg-brand/15"
              : "border-brand/35 bg-brand/10 text-brand hover:bg-brand/15"
          }`}
        >
          <span aria-hidden="true">{docLang === "tl" ? "🇵🇭" : "🌐"}</span>
          <span>
            {loading
              ? "Translating to Tagalog…"
              : docLang === "tl"
              ? "Tagalog · Show English"
              : "Translate to Tagalog"}
          </span>
        </button>
      </div>

      {docLang === "tl" && (
        <div
          data-no-translate
          className="rounded-2xl border border-brand/30 bg-[#fdfbf7] dark:bg-[#141824] p-6 space-y-3"
        >
          {loading ? (
            <p className="text-sm font-semibold text-brand animate-pulse">
              Isinasalin sa Tagalog ang patakaran…
            </p>
          ) : error ? (
            <p className="text-sm text-danger">{error}</p>
          ) : translated ? (
            <>
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-brand/10 px-2 py-0.5 text-[11px] font-bold text-brand">
                  🇵🇭 Salin sa Tagalog
                </span>
              </div>
              <h2 className="font-serif text-xl font-bold text-ink">{translated.title}</h2>
              {translated.notice && (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200">
                  {translated.notice}
                </div>
              )}
              {translated.content && (
                <div className="whitespace-pre-line font-serif text-sm leading-relaxed text-ink sm:text-base">
                  {translated.content}
                </div>
              )}
            </>
          ) : null}
        </div>
      )}

      {!isPdf && originalBody && docLang === "en" && (
        <div data-no-translate className="whitespace-pre-line text-sm leading-relaxed text-ink font-serif sm:text-base">
          {originalBody}
        </div>
      )}
    </div>
  );
}
