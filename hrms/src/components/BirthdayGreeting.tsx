import Link from "next/link";
import type { BirthdayInfo } from "@/lib/birthday";

/**
 * Celebratory, eye-friendly Happy Birthday greeting shown on the account holder's birthday.
 * Supports both full card mode (for Account Profile) and compact banner mode (for the app shell).
 */
export function BirthdayGreeting({
  firstName,
  organizationName,
  info,
  variant = "card",
  isSelf = true,
}: {
  firstName: string;
  organizationName?: string;
  info: BirthdayInfo;
  variant?: "card" | "banner";
  isSelf?: boolean;
}) {
  if (!info.isBirthdayToday) return null;

  if (variant === "banner") {
    return (
      <aside
        aria-label="Birthday greeting"
        className="print:hidden flex flex-wrap items-center justify-between gap-2 border-b border-amber-400/35 bg-gradient-to-r from-amber-500/12 via-rose-500/10 to-indigo-500/12 px-4 py-2.5 text-sm sm:px-8"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="text-lg shrink-0" aria-hidden>
            🎂
          </span>
          <p className="text-ink leading-snug">
            <span className="font-bold text-amber-700 dark:text-amber-300">
              Happy Birthday, {firstName}!
            </span>{" "}
            <span className="text-muted">
              Wishing you a wonderful year ahead{organizationName ? ` from everyone at ${organizationName}` : ""}.
            </span>
          </p>
        </div>
        <Link
          href="/profile"
          className="shrink-0 rounded-lg border border-amber-500/40 bg-surface/80 px-3 py-1 text-xs font-semibold text-amber-800 dark:text-amber-200 transition hover:bg-amber-500/15"
        >
          View birthday profile →
        </Link>
      </aside>
    );
  }

  return (
    <section
      role="status"
      aria-label="Birthday greeting"
      className="relative overflow-hidden rounded-2xl border border-amber-400/40 bg-gradient-to-br from-amber-500/12 via-rose-500/8 to-indigo-500/12 p-5 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-amber-400/40 bg-surface/80 text-2xl shadow-xs"
            aria-hidden
          >
            🎂
          </div>
          <div className="min-w-0 space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
              🎉 Today is {isSelf ? "Your" : `${firstName}'s`} Special Day
            </p>
            <h2 className="text-lg font-bold tracking-tight text-ink sm:text-xl">
              {isSelf ? `Happy Birthday, ${firstName}!` : `Happy Birthday to ${firstName}!`}
            </h2>
            <p className="text-xs leading-relaxed text-muted sm:text-sm">
              {isSelf
                ? `Wishing you joy, good health, and continued success on your birthday${
                    organizationName ? ` — from all of us at ${organizationName}` : ""
                  }!`
                : `Today (${info.monthDayLabel}) is ${firstName}'s birthday. Don't forget to send your warm wishes!`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-line/70 bg-surface/85 px-3 py-1.5 text-ink shadow-2xs">
            <span aria-hidden>{info.zodiac.symbol}</span>
            <span>{info.zodiac.name}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-line/70 bg-surface/85 px-3 py-1.5 text-ink shadow-2xs">
            <span aria-hidden>{info.chineseZodiac.emoji}</span>
            <span>{info.chineseZodiac.label}</span>
          </span>
        </div>
      </div>
    </section>
  );
}
