"use client";

import { Icon, ICON_INLINE } from "@/components/Icon";
import { useState, type ReactNode } from "react";
import { LoginForm } from "./LoginForm";
import { TimeStampPanel } from "./TimeStampPanel";

// The login page has two doors: sign in to the workspace, or just time stamp with an ID number and password.
// The landing page hero (the liquid sculpture) is the background of both doors; the form is a card on top of it.
// The card section lets pointer events through outside the card, so the sculpture still reacts to the cursor.
export function LoginShell({ startOnStamp, top, bottom, hero }: { startOnStamp: boolean; top: ReactNode; bottom: ReactNode; hero: ReactNode }) {
  const [tab, setTab] = useState<"signin" | "stamp">(startOnStamp ? "stamp" : "signin");
  const btn = (k: "signin" | "stamp", text: ReactNode) => (
    <button
      type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
      className={`flex min-h-11 flex-1 items-center justify-center rounded-lg px-3 py-2 text-sm font-semibold transition ${tab === k ? "border border-line-strong bg-surface text-brand" : "text-muted hover:text-ink"}`}
    >
      {text}
    </button>
  );
  return (
    <main className="relative min-h-dvh bg-bg lg:overflow-hidden">
      <div className="absolute inset-0 hidden lg:block">{hero}</div>
      <section className="pointer-events-none relative z-10 flex min-h-dvh items-start justify-center overflow-y-auto px-4 py-6 lg:items-center lg:justify-end lg:py-10 lg:pr-[8vw]">
        <div className="pointer-events-auto w-full max-w-sm rounded-2xl border border-line-strong bg-surface p-7 sm:p-8">
          {top}
          <div role="tablist" aria-label="Sign in or time stamp" className="mb-6 flex gap-1 rounded-xl bg-bg p-1">
            {btn("signin", "Sign in")}
            {btn("stamp", <><Icon name="dtr" className={ICON_INLINE} /> Time stamp</>)}
          </div>
          {tab === "signin" ? (
            <>
              <LoginForm />
              {bottom}
            </>
          ) : (
            <TimeStampPanel />
          )}
        </div>
      </section>
    </main>
  );
}
