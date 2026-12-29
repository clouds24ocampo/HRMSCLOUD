import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Logo } from "@/components/Logo";
import { Tour } from "./Tour";

export const metadata: Metadata = { title: "How it works" };

// Public, playable tour of the system. Pictures come from scripts/capture-tour.mjs.
export default function HowItWorksPage() {
  return (
    <div className="min-h-dvh text-ink">
      <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4">
        <Link href="/" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" /> Main page</Link>
        <span className="inline-flex items-center gap-2 font-headline text-sm font-semibold"><Logo className="h-6 w-6" /> <span className="sr-only sm:not-sr-only">Quantum Cloud H.R.M.S.</span></span>
        <Link href="/presentation" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand hover:underline">Presentation</Link>
      </header>
      <main className="mx-auto max-w-6xl px-4 pb-24">
        <h1 className="mb-6 text-3xl font-medium text-balance sm:text-5xl">Watch it work</h1>
        <Tour />
      </main>
    </div>
  );
}
