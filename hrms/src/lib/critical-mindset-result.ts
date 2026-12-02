// Evaluation model and reading guide for the Critical Mindset & Strategic Decision Under Pressure Exam.
// Analyzes applicant responses based on corporate stewardship, crisis composure, and institutional well-being.

export type CriticalBand = {
  key: "executive" | "resilient" | "vulnerable" | "risk";
  label: string;
  tone: "success" | "brand" | "warning" | "danger";
  hint: string;
  recommendation: string;
};

export const CRITICAL_MINDSET_BANDS: CriticalBand[] = [
  {
    key: "executive",
    label: "Executive Crisis Steward",
    tone: "success",
    hint: "85% and above: Exceptional crisis composure; consistently prioritizes enterprise sustainability, legal compliance, and long-term corporate health over personal panic or shortcuts.",
    recommendation: "Highly recommended for leadership, crisis-sensitive, or high-fiduciary roles. Demonstrates mature corporate stewardship under extreme fire.",
  },
  {
    key: "resilient",
    label: "Resilient Operational Decision-Maker",
    tone: "brand",
    hint: "70% to 84%: Strong operational alignment; dependable in crisis and makes sound decisions that protect corporate assets under pressure.",
    recommendation: "Solid operational candidate. Trusted to handle high-pressure workflows with clear institutional guidelines.",
  },
  {
    key: "vulnerable",
    label: "Pressure-Vulnerable / Tactical Compromiser",
    tone: "warning",
    hint: "50% to 69%: Susceptible to stress, intimidation, or expediency. May compromise corporate standing or delay escalation to avoid immediate friction.",
    recommendation: "Needs structured supervision in crisis conditions. Deep-dive into their weakest decision trait during behavioral interviews.",
  },
  {
    key: "risk",
    label: "High Enterprise Liability Risk",
    tone: "danger",
    hint: "Below 50%: Serious organizational risk; exhibits self-preservation, concealment habits, or reckless decision-making when pressure escalates.",
    recommendation: "Extreme caution advised. Tendency to sacrifice corporate well-being or conceal critical defects under high stakes.",
  },
];

export function criticalMindsetBand(pct: number): CriticalBand {
  if (pct >= 85) return CRITICAL_MINDSET_BANDS[0];
  if (pct >= 70) return CRITICAL_MINDSET_BANDS[1];
  if (pct >= 50) return CRITICAL_MINDSET_BANDS[2];
  return CRITICAL_MINDSET_BANDS[3];
}

export type Breakdown = Record<string, { score: number; max: number }>;
const pctOf = (v: { score: number; max: number }) => (v.max ? Math.round((v.score / v.max) * 100) : 0);

// Identifies strongest and weakest dimensions for quick table scanning.
export function traitExtremes(breakdown: Breakdown | null | undefined) {
  const rows = Object.entries(breakdown ?? {}).map(([name, v]) => ({ name, pct: pctOf(v) }));
  if (rows.length === 0) return null;
  let best = rows[0],
    worst = rows[0];
  for (const r of rows) {
    if (r.pct > best.pct) best = r;
    if (r.pct < worst.pct) worst = r;
  }
  return { best, worst };
}
