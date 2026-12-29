"use client";

import { useEffect, useState } from "react";
import { Download, Monitor, Smartphone } from "lucide-react";

type InstallPrompt = Event & { prompt: () => Promise<void> };

// Quantum Cloud H.R.M.S. is a web app: every system installs it from its browser. There is no store package to download.
const SYSTEMS = [
  { key: "android", name: "Android", kind: "Phone and tablet", steps: ["Open this page in Chrome.", "Tap the ⋮ menu, then Install app (or Add to Home screen).", "In Samsung Internet: menu, Add page to, Home screen.", "Open it from your home screen like any app."] },
  { key: "ios", name: "iPhone and iPad", kind: "iOS and iPadOS", steps: ["Open this page in Safari.", "Tap the Share button.", "Choose Add to Home Screen, then Add.", "Open it from your home screen like any app."] },
  { key: "other", name: "HarmonyOS and others", kind: "Huawei, KaiOS and other phones", steps: ["Open this page in your phone's browser.", "Open the browser menu.", "Choose Add to Home screen, if it is offered.", "If it is not, bookmark the page. Everything works in the browser."] },
  { key: "windows", name: "Windows", kind: "Computer", steps: ["Open this page in Edge or Chrome.", "Click the install icon at the right of the address bar.", "Choose Install.", "Start it from the Start menu or taskbar."] },
  { key: "mac", name: "macOS", kind: "Computer", steps: ["In Safari: File, then Add to Dock.", "In Chrome or Edge: click the install icon in the address bar.", "Start it from the Dock or Launchpad."] },
  { key: "linux", name: "Linux and ChromeOS", kind: "Computer and Chromebook", steps: ["Open this page in Chrome, Chromium or Edge.", "Click the install icon in the address bar.", "Start it from your app list."] },
] as const;
type Key = (typeof SYSTEMS)[number]["key"];

function detect(ua: string): Key {
  if (/harmonyos|kaios/i.test(ua)) return "other";
  if (/android/i.test(ua)) return "android";
  // iPadOS asks for desktop sites and calls itself a Mac; a Mac has no touch screen.
  if (/iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  if (/windows/i.test(ua)) return "windows";
  if (/macintosh/i.test(ua)) return "mac";
  if (/linux|cros/i.test(ua)) return "linux";
  return "other";
}

export function GetTheApp() {
  const [mine, setMine] = useState<Key | null>(null);
  const [picked, setPicked] = useState<Key | null>(null);
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const key = picked ?? mine ?? "android";
  const system = SYSTEMS.find((s) => s.key === key)!;

  useEffect(() => {
    const id = requestAnimationFrame(() => setMine(detect(navigator.userAgent)));
    const onPrompt = (e: Event) => { e.preventDefault(); setPrompt(e as InstallPrompt); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => { cancelAnimationFrame(id); window.removeEventListener("beforeinstallprompt", onPrompt); };
  }, []);

  return (
    <section id="download" aria-labelledby="download-title" className="mx-auto max-w-6xl scroll-mt-6 px-4 py-20 sm:px-6">
      <h2 id="download-title" className="font-headline text-2xl font-medium tracking-tight sm:text-3xl">Download the app</h2>
      <p className="mt-3 max-w-2xl text-muted">Works on phones, tablets and computers. It installs from your browser, so there is no store to visit and it updates by itself. An internet connection is needed.</p>

      <div role="tablist" aria-label="Your device" className="mt-8 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {SYSTEMS.map((s) => (
          <button key={s.key} type="button" role="tab" id={`tab-${s.key}`} aria-selected={s.key === key} aria-controls="install-steps" onClick={() => setPicked(s.key)}
            className={`flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-xl border px-2 py-3 text-center text-sm font-semibold transition ${s.key === key ? "border-brand bg-brand text-brand-ink" : "border-line bg-surface text-ink hover:border-brand"}`}>
            {["windows", "mac", "linux"].includes(s.key) ? <Monitor className="h-5 w-5" /> : <Smartphone className="h-5 w-5" />}
            {s.name}
          </button>
        ))}
      </div>

      <div id="install-steps" role="tabpanel" aria-labelledby={`tab-${key}`} className="mt-4 rounded-2xl border border-line bg-surface p-6 sm:p-8">
        <p className="text-sm text-muted">{system.kind}{key === mine ? " · this is your device" : ""}</p>
        <ol className="mt-4 list-decimal space-y-3 pl-5 text-base sm:text-lg">
          {system.steps.map((s) => <li key={s}>{s}</li>)}
        </ol>
        {prompt && key === mine && (
          <button type="button" onClick={async () => { await prompt.prompt(); setPrompt(null); }} className="mt-6 inline-flex min-h-12 items-center gap-2 rounded-full bg-brand px-7 font-semibold text-brand-ink transition hover:brightness-110">
            <Download className="h-5 w-5" /> Install now
          </button>
        )}
        <p className="mt-6 text-sm text-muted">The install option appears when the site is opened at its secure (https) address.</p>
      </div>
    </section>
  );
}
