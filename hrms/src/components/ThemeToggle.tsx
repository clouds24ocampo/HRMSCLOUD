"use client";

import { useState } from "react";
import { setThemeMode } from "@/lib/theme-action";
import { THEME_COOKIE, type ThemeMode } from "@/lib/theme-mode";

export function applyTheme(mode: ThemeMode) {
  document.documentElement.dataset.mode = mode;
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${THEME_COOKIE}=${mode}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", mode === "day" ? "#f6f3ea" : "#050816");
}

export function ThemeToggle({ place, mode }: { place: "header" | "float"; mode: ThemeMode }) {
  const [current, setCurrent] = useState(mode);
  const next: ThemeMode = current === "day" ? "night" : "day";
  const label = current === "day" ? "Day" : "Night";
  const className =
    place === "float"
      ? "theme-float fixed bottom-4 left-4 z-50 inline-flex min-h-11 items-center rounded-full border border-line-strong bg-surface px-4 text-sm font-semibold text-ink shadow-sm print:hidden"
      : "inline-flex min-h-11 items-center rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-ink transition-colors hover:border-line-strong";
  return (
    <form action={setThemeMode} className="contents">
      <input type="hidden" name="mode" value={next} />
      <button
        type="submit"
        onClick={() => {
          applyTheme(next);
          setCurrent(next);
        }}
        aria-pressed={current === "day"}
        title={current === "day" ? "Switch to night mode" : "Switch to day mode"}
        className={className}
      >
        {label}
      </button>
    </form>
  );
}
