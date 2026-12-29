import type { Metadata } from "next";
import Link from "next/link";
import { Deck } from "./Deck";

export const metadata: Metadata = { title: "Presentation" };

// Public sales deck. The files in public/presentation/ are built by scripts/build-presentation.cjs.
export default function PresentationPage() {
  const link = "rounded-lg px-4 py-2 text-sm font-semibold transition";
  return (
    <main className="mx-auto min-h-dvh max-w-6xl px-4 py-6 text-ink">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link href="/" className="text-sm font-medium text-muted hover:text-ink">← Home</Link>
        <div className="flex flex-wrap gap-2">
          <a href="/presentation/Quantum-Cloud-HRMS-Presentation.pptx" download className={`${link} bg-brand text-brand-ink hover:opacity-90`}>Download PowerPoint</a>
          <a href="/presentation/Quantum-Cloud-HRMS-Presentation.pdf" download className={`${link} border border-line bg-surface hover:border-brand`}>Download PDF</a>
        </div>
      </div>
      <h1 className="sr-only">Quantum Cloud H.R.M.S. presentation</h1>
      <Deck />
      <p className="mt-4 text-center text-sm text-muted">
        Google Slides: download the PowerPoint file, upload it to Google Drive, then choose Open with → Google Slides.
      </p>
    </main>
  );
}
