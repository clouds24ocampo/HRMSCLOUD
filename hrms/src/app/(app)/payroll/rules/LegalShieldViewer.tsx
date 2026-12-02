"use client";

import { useState } from "react";
import { Icon } from "@/components/Icon";
import { Badge, Card } from "@/components/ui";
import type { LegalDefenseTopic } from "@/lib/ph/legal-counter-shield";

const CATEGORY_LABELS: Record<LegalDefenseTopic["category"], string> = {
  HOURS_AND_OVERTIME: "Hours & Overtime (Art. 82-87)",
  HOLIDAYS_AND_LEAVES: "Holidays & Leaves (Art. 94-95)",
  PAYROLL_AND_BENEFITS: "Payroll & Deductions (PD 851, Art. 113)",
  CONTRACTING_AND_TENURE: "Subcon & Security of Tenure (DO 174-17)",
  DISCIPLINE_AND_TERMINATION: "Discipline & Quitclaim (Art. 297, Due Process)",
  REMOTE_AND_IP: "Telecommuting & IP Rights (RA 11165, RA 8293)",
};

export function LegalShieldViewer({ topics }: { topics: LegalDefenseTopic[] }) {
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(topics[0]?.id ?? null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = topics.filter((t) => {
    const matchesCat = selectedCategory === "ALL" || t.category === selectedCategory;
    const q = searchQuery.toLowerCase().trim();
    if (!q) return matchesCat;
    const matchesQuery =
      t.title.toLowerCase().includes(q) ||
      t.statutoryBasis.toLowerCase().includes(q) ||
      t.summary.toLowerCase().includes(q) ||
      t.potentialClaim.toLowerCase().includes(q) ||
      t.denialGrounds.some((g) => g.toLowerCase().includes(q)) ||
      t.supremeCourtPrecedents.some((p) => p.toLowerCase().includes(q));
    return matchesCat && matchesQuery;
  });

  const handleCopyClause = (id: string, clause: string) => {
    navigator.clipboard.writeText(clause);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2500);
  };

  return (
    <Card className="border-2 border-red-500/40 bg-gradient-to-b from-red-500/5 via-surface to-surface space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center justify-center rounded-lg bg-red-600/15 p-1.5 text-red-600 dark:text-red-400">
              <Icon name="users" className="h-5 w-5" />
            </span>
            <h2 className="text-lg font-bold tracking-tight text-ink">
              Super Admin Legal Defense & Claims Counter-Shield
            </h2>
            <Badge tone="danger">
              CONFIDENTIAL · SUPER ADMIN ONLY
            </Badge>
          </div>
          <p className="text-xs text-muted max-w-2xl">
            Statutory bases, Supreme Court jurisprudence, mandatory evidence checklists, and contract counter-clauses to legally defeat and counter unauthorized money claims, regularization demands, and DOLE/NLRC complaints.
          </p>
        </div>

        {/* Search */}
        <div className="relative w-full sm:w-64">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search article, doctrine, or claim..."
            className="w-full rounded-xl border border-line bg-surface px-3 py-1.5 text-xs text-ink placeholder:text-muted focus:border-red-500 focus:outline-hidden"
          />
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setSelectedCategory("ALL")}
          className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
            selectedCategory === "ALL"
              ? "bg-red-600 text-white shadow-xs"
              : "bg-surface text-muted hover:text-ink hover:bg-line/40"
          }`}
        >
          All Domains ({topics.length})
        </button>
        {Object.entries(CATEGORY_LABELS).map(([catKey, label]) => {
          const count = topics.filter((t) => t.category === catKey).length;
          return (
            <button
              key={catKey}
              type="button"
              onClick={() => setSelectedCategory(catKey)}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                selectedCategory === catKey
                  ? "bg-red-600 text-white shadow-xs"
                  : "bg-surface text-muted hover:text-ink hover:bg-line/40"
              }`}
            >
              {label} ({count})
            </button>
          );
        })}
      </div>

      {/* Topics Accordion List */}
      <div className="space-y-3 pt-2">
        {filtered.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line p-6 text-center text-xs text-muted">
            No defense topics found matching your criteria.
          </p>
        ) : (
          filtered.map((t) => {
            const isExpanded = expandedId === t.id;
            return (
              <div
                key={t.id}
                className={`rounded-xl border transition ${
                  isExpanded
                    ? "border-red-500/50 bg-surface shadow-xs"
                    : "border-line bg-surface/60 hover:border-line hover:bg-surface"
                }`}
              >
                {/* Topic Bar */}
                <button
                  type="button"
                  onClick={() => setExpandedId(isExpanded ? null : t.id)}
                  className="flex w-full items-start justify-between gap-3 p-3.5 text-left"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="danger">{t.statutoryBasis}</Badge>
                      <h3 className="text-sm font-semibold text-ink">{t.title}</h3>
                    </div>
                    <p className="text-xs text-muted line-clamp-1">{t.summary}</p>
                  </div>
                  <span className="shrink-0 text-muted mt-1 text-xs">
                    {isExpanded ? "▲" : "▼"}
                  </span>
                </button>

                {/* Expanded Details */}
                {isExpanded && (
                  <div className="border-t border-line px-4 py-4 space-y-4 text-xs">
                    {/* Potential Claim Scenario */}
                    <div className="rounded-lg bg-red-500/5 border border-red-500/20 p-3 space-y-1">
                      <div className="flex items-center gap-1.5 font-bold text-red-600 dark:text-red-400">
                        <Icon name="warning" className="h-4 w-4" />
                        <span>Potential Claim / Dispute Scenario</span>
                      </div>
                      <p className="text-ink leading-relaxed">{t.potentialClaim}</p>
                    </div>

                    {/* Grounds for Denial & Counter-Defense */}
                    <div className="space-y-1.5">
                      <h4 className="font-bold text-ink uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                        <Icon name="noShow" className="h-3.5 w-3.5 text-red-500" />
                        <span>Statutory Grounds for Claim Denial (Legal Counter)</span>
                      </h4>
                      <ul className="grid gap-1.5 pl-2">
                        {t.denialGrounds.map((g, idx) => (
                          <li key={idx} className="flex items-start gap-2 text-ink">
                            <span className="text-red-500 font-bold shrink-0">•</span>
                            <span className="leading-relaxed">{g}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Supreme Court Precedents & Jurisprudence */}
                    <div className="space-y-1.5">
                      <h4 className="font-bold text-ink uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                        <Icon name="organization" className="h-3.5 w-3.5 text-blue-500" />
                        <span>Supreme Court Doctrines & Binding Precedents</span>
                      </h4>
                      <ul className="grid gap-1.5 pl-2">
                        {t.supremeCourtPrecedents.map((p, idx) => (
                          <li key={idx} className="flex items-start gap-2 text-muted">
                            <span className="text-blue-500 font-bold shrink-0">§</span>
                            <span className="italic leading-relaxed">{p}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Required Documentary Evidence */}
                    <div className="space-y-1.5">
                      <h4 className="font-bold text-ink uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                        <Icon name="ok" className="h-3.5 w-3.5 text-emerald-500" />
                        <span>Required Corporate Evidence Checklist (Burden of Proof)</span>
                      </h4>
                      <div className="grid gap-1 sm:grid-cols-2">
                        {t.requiredEvidence.map((e, idx) => (
                          <div key={idx} className="rounded-md border border-line bg-surface p-2 text-ink">
                            ✓ {e}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Statutory Exceptions to Watch */}
                    {t.statutoryExceptions.length > 0 && (
                      <div className="space-y-1">
                        <h4 className="font-semibold text-warning uppercase tracking-wider text-[10px]">
                          ⚠️ Exceptions to Caution Management (Vulnerability Check)
                        </h4>
                        <ul className="list-disc pl-5 text-muted space-y-0.5">
                          {t.statutoryExceptions.map((ex, idx) => (
                            <li key={idx}>{ex}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* 100% Protection Contract Counter-Clause */}
                    <div className="rounded-xl border border-line bg-muted/5 p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold uppercase tracking-wider text-[11px] text-ink">
                          🛡️ Recommended Contractual Counter-Clause
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyClause(t.id, t.protectiveContractClause)}
                          className="rounded-lg border border-line bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink hover:bg-line/40 transition"
                        >
                          {copiedId === t.id ? "✓ Copied to Clipboard" : "Copy Clause"}
                        </button>
                      </div>
                      <p className="font-mono text-[11px] text-muted leading-relaxed bg-surface p-2.5 rounded-lg border border-line">
                        {t.protectiveContractClause}
                      </p>
                    </div>

                    {/* Recommended Action */}
                    <div className="text-[11px] text-muted border-t border-line pt-2">
                      <strong className="text-ink">Recommended HR/Payroll Directive:</strong> {t.recommendedAction}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </Card>
  );
}
