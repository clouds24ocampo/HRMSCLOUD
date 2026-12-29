"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

type InstallPrompt = Event & { prompt: () => Promise<void> };

const DISMISS = "hrms-install-dismissed";

export function InstallApp() {
  const [promptEvent, setPromptEvent] = useState<InstallPrompt | null>(null);
  const [iosHint, setIosHint] = useState(false);
  const inExam = usePathname().startsWith("/apply/exam"); // the banner would sit on top of the Start and Submit buttons

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);

  useEffect(() => {
    if (window.matchMedia("(display-mode: standalone)").matches) return;
    if (localStorage.getItem(DISMISS) === "1") return;
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPromptEvent(event as InstallPrompt);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const already = (navigator as Navigator & { standalone?: boolean }).standalone === true;
    const hint = ios && !already ? setTimeout(() => setIosHint(true)) : undefined;
    return () => {
      clearTimeout(hint);
      window.removeEventListener("beforeinstallprompt", onPrompt);
    };
  }, []);

  if (inExam || (!promptEvent && !iosHint)) return null;

  const dismiss = () => {
    localStorage.setItem(DISMISS, "1");
    setPromptEvent(null);
    setIosHint(false);
  };

  return (
    <div className="fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-md items-center gap-3 rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink shadow-lg md:bottom-4">
      <p className="min-w-0 flex-1">
        {promptEvent
          ? "Install Quantum Cloud H.R.M.S. on this phone, tablet, or computer."
          : "On iPhone or iPad: Share, then Add to Home Screen."}
      </p>
      {promptEvent && (
        <button
          type="button"
          className="min-h-11 shrink-0 rounded-lg bg-brand px-3 font-semibold text-brand-ink"
          onClick={async () => {
            await promptEvent.prompt();
            dismiss();
          }}
        >
          Install
        </button>
      )}
      <button type="button" className="min-h-11 shrink-0 text-muted" onClick={dismiss}>
        Not now
      </button>
    </div>
  );
}
