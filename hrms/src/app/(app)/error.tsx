"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/Icon";

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();

  useEffect(() => {
    console.error("Application boundary caught an unhandled error:", error);
  }, [error]);

  return (
    <div className="mx-auto my-12 max-w-md rounded-3xl border border-line bg-surface p-8 text-center shadow-lg">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-warning/15 text-warning">
        <Icon name="warning" className="h-7 w-7" />
      </div>
      <h2 className="text-xl font-bold tracking-tight text-ink">
        We could not load this section
      </h2>
      <p className="mt-2 text-sm text-muted">
        {error?.message && !error.message.includes("digest")
          ? error.message
          : "An unexpected error occurred while loading this page."}
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2.5">
        <button
          type="button"
          onClick={() => reset()}
          className="rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-brand-ink shadow-sm transition hover:brightness-110 active:scale-95"
        >
          Try again
        </button>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-xl border border-line bg-surface px-5 py-2.5 text-sm font-semibold text-ink transition hover:bg-bg active:scale-95"
        >
          Reload page
        </button>
        <button
          type="button"
          onClick={() => router.push("/dashboard")}
          className="rounded-xl border border-line bg-surface px-5 py-2.5 text-sm font-semibold text-ink transition hover:bg-bg active:scale-95"
        >
          Go to Dashboard
        </button>
      </div>
    </div>
  );
}
