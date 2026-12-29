import { describe, expect, it } from "vitest";
import deck from "./deck.json";
import chapters from "../how-it-works/tour.json";
import { VOICEOVER_SCRIPTS, pickAuthoritativeVoice } from "./voiceover";
import { TOUR_VOICEOVER } from "../how-it-works/voiceover";

describe("presentation voiceover", () => {
  it("has one non-empty authoritative script for every slide in deck.json", () => {
    expect(VOICEOVER_SCRIPTS).toHaveLength(deck.length);
    for (const script of VOICEOVER_SCRIPTS) {
      expect(script.trim().length).toBeGreaterThan(40);
    }
  });

  it("has one non-empty authoritative script for every step in how-it-works tour.json", () => {
    const steps = chapters.flatMap((c) => c.steps);
    expect(steps.length).toBe(29);
    for (const s of steps) {
      expect(TOUR_VOICEOVER[s.id]?.trim().length).toBeGreaterThan(40);
    }
  });

  it("picks an English authoritative voice when available and handles empty list", () => {
    expect(pickAuthoritativeVoice([])).toBeNull();
    const fakeVoices = [
      { name: "Other Voice", lang: "fr-FR" },
      { name: "Microsoft Guy Online (Natural)", lang: "en-US" },
    ] as unknown as SpeechSynthesisVoice[];
    expect(pickAuthoritativeVoice(fakeVoices)?.name).toBe("Microsoft Guy Online (Natural)");
  });
});
