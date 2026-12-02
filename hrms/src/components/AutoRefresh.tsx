"use client";

import { useEffect, useRef, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";

// Only these pages show things other people change while you watch. Everywhere else a refresh just redoes the page for nothing.
// (The bell and chat numbers in the header update on their own, on every page: see HeaderBadges.)
const LIVE = [/^\/dashboard$/, /^\/schedule\/live/, /^\/notifications/, /^\/worksync/, /^\/leave/, /^\/overtime/, /^\/requests/, /^\/cash-advance/];
const QUIET_MS = 15_000; // someone who just clicked, typed or scrolled is never interrupted

// Re-fetches the page's data while the tab is visible. router.refresh() keeps client state (typed text, open rows).
// It waits for the page to be idle, never overlaps itself, and does nothing on pages that are not live: a refresh that is
// still running makes the next click wait, which felt like "the website does not respond".
export function AutoRefresh({ seconds = 45 }: { seconds?: number }) {
  const router = useRouter();
  const path = usePathname();
  const [pending, start] = useTransition();
  const busy = useRef(false);
  const lastTouch = useRef(0);

  useEffect(() => {
    busy.current = pending;
  }, [pending]);

  useEffect(() => {
    if (!LIVE.some((r) => r.test(path))) return;
    lastTouch.current = Date.now();
    const touch = () => { lastTouch.current = Date.now(); };
    const events = ["pointerdown", "keydown", "input", "scroll", "wheel"] as const;
    for (const e of events) window.addEventListener(e, touch, { passive: true, capture: true });

    const go = () => {
      if (document.visibilityState !== "visible" || !navigator.onLine || busy.current) return;
      if (Date.now() - lastTouch.current < QUIET_MS) return;
      if (document.body.hasAttribute("data-navigating")) return;
      const el = document.activeElement;
      if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
      if (document.querySelector("dialog[open], [role=dialog]")) return;
      start(() => router.refresh());
    };
    const t = setInterval(go, seconds * 1000);
    document.addEventListener("visibilitychange", go);
    window.addEventListener("online", go);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", go);
      window.removeEventListener("online", go);
      for (const e of events) window.removeEventListener(e, touch, { capture: true });
    };
  }, [router, seconds, path]);
  return null;
}
