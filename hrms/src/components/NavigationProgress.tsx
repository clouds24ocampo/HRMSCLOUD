"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";

// Instant answer to every click on a link: a bar runs across the top and the page dims until the next page arrives.
// Without it a slow page looks exactly like a link that does nothing.
function Bar() {
  const path = usePathname();
  const search = useSearchParams().toString();
  const routeKey = `${path}?${search}`;
  const routeKeyRef = useRef(routeKey);
  const [waitingFrom, setWaitingFrom] = useState<string | null>(null);

  useEffect(() => {
    routeKeyRef.current = routeKey;
  }, [routeKey]);

  const waiting = waitingFrom !== null && waitingFrom === routeKey;

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      // Links that download a file, open a document or call an API do not replace this page: nothing to wait for.
      if (/^\/api\/|\.[a-z0-9]{2,5}$|\/(export|file|photo|signature|logo|proof|report|doc|download)(\/|$)/i.test(url.pathname)) return;
      if (url.origin !== location.origin || (url.pathname === location.pathname && url.search === location.search)) return;
      setWaitingFrom(routeKeyRef.current);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  // Never leave the screen dimmed: give up after 10 seconds (an error page or a download took over).
  useEffect(() => {
    if (!waiting) return;
    const t = setTimeout(() => setWaitingFrom(null), 10_000);
    return () => clearTimeout(t);
  }, [waiting]);

  useEffect(() => {
    document.body.toggleAttribute("data-navigating", waiting);
    return () => document.body.removeAttribute("data-navigating");
  }, [waiting]);

  return waiting ? (
    <div role="progressbar" aria-label="Loading the next page" className="pointer-events-none fixed inset-x-0 top-0 z-100 h-1 overflow-hidden bg-brand/20 print:hidden">
      <div className="nav-progress-bar h-full w-1/3 rounded-full bg-brand" />
    </div>
  ) : null;
}

export function NavigationProgress() {
  return (
    <Suspense fallback={null}>
      <Bar />
    </Suspense>
  );
}
