import { describe, expect, it } from "vitest";
import { CRITICAL_DECISION } from "@/lib/exam-bank/critical-decision";
import { psychOptions } from "@/lib/exam-bank";
import { criticalMindsetBand, traitExtremes } from "@/lib/critical-mindset-result";

describe("Critical Mindset & Strategic Decision Under Pressure Exam", () => {
  it("has exactly 30 complicated realistic dilemma scenarios across 10 traits", () => {
    expect(CRITICAL_DECISION).toHaveLength(30);

    const traitCounts = new Map<string, number>();
    for (const q of CRITICAL_DECISION) {
      const trait = q[0];
      traitCounts.set(trait, (traitCounts.get(trait) ?? 0) + 1);
      // Question scenario text
      expect(q[1].length).toBeGreaterThan(40);
      // Exactly 4 options
      expect(q[2].length).toBeGreaterThan(10);
      expect(q[3].length).toBeGreaterThan(10);
      expect(q[4].length).toBeGreaterThan(10);
      expect(q[5].length).toBeGreaterThan(10);
    }

    expect(traitCounts.size).toBe(10);
    for (const [, count] of traitCounts) {
      expect(count).toBe(3);
    }
  });

  it("rotates choices while preserving points 4, 3, 1, 0 correctly", () => {
    for (let i = 0; i < CRITICAL_DECISION.length; i++) {
      const opts = psychOptions(CRITICAL_DECISION[i], i);
      expect(opts).toHaveLength(4);
      const points = opts.map((o) => o.points).sort((a, b) => b - a);
      expect(points).toEqual([4, 3, 1, 0]);
    }
  });

  it("classifies score percentages into exact corporate well-being mindset bands", () => {
    expect(criticalMindsetBand(100).label).toBe("Executive Crisis Steward");
    expect(criticalMindsetBand(85).label).toBe("Executive Crisis Steward");
    expect(criticalMindsetBand(85).tone).toBe("success");

    expect(criticalMindsetBand(84).label).toBe("Resilient Operational Decision-Maker");
    expect(criticalMindsetBand(70).label).toBe("Resilient Operational Decision-Maker");
    expect(criticalMindsetBand(70).tone).toBe("brand");

    expect(criticalMindsetBand(69).label).toBe("Pressure-Vulnerable / Tactical Compromiser");
    expect(criticalMindsetBand(50).label).toBe("Pressure-Vulnerable / Tactical Compromiser");
    expect(criticalMindsetBand(50).tone).toBe("warning");

    expect(criticalMindsetBand(49).label).toBe("High Enterprise Liability Risk");
    expect(criticalMindsetBand(0).label).toBe("High Enterprise Liability Risk");
    expect(criticalMindsetBand(0).tone).toBe("danger");
  });

  it("correctly extracts high and low trait extremes from breakdown", () => {
    const breakdown = {
      "Crisis Composure & Panic Resistance": { score: 12, max: 12 },
      "Corporate Stewardship Under Extortion": { score: 11, max: 12 },
      "Regulatory Integrity vs. Expediency": { score: 10, max: 12 },
      "Confidentiality & Information Defense": { score: 8, max: 12 },
      "Sustainable Well-Being & Resilience": { score: 3, max: 12 },
    };
    const extremes = traitExtremes(breakdown);
    expect(extremes).not.toBeNull();
    expect(extremes?.best.name).toBe("Crisis Composure & Panic Resistance");
    expect(extremes?.best.pct).toBe(100);
    expect(extremes?.worst.name).toBe("Sustainable Well-Being & Resilience");
    expect(extremes?.worst.pct).toBe(25);
  });
});
