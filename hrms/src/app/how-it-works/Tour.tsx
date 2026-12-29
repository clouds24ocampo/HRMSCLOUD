"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { MousePointer2, Pause, Play, SkipBack, SkipForward, Volume2, VolumeX } from "lucide-react";
import chapters from "./tour.json";
import hotspots from "./hotspots.json";
import { TOUR_VOICEOVER } from "./voiceover";
import { pickAuthoritativeVoice } from "@/app/presentation/voiceover";

const STEP_MS = 8000;
type View = "desktop" | "phone";
const spots = hotspots as Record<string, Partial<Record<View, { x: number; y: number }>>>;
const steps = chapters.flatMap((c, chapter) => c.steps.map((s) => ({ ...s, chapter })));
const shot = (id: string, view: View) => `/tour/${id}-${view}.jpg`;
const size = { desktop: { width: 1600, height: 1000 }, phone: { width: 780, height: 1560 } };

export function Tour() {
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [voiceOn, setVoiceOn] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [view, setView] = useState<View>("desktop");
  const player = useRef<HTMLElement>(null);
  const playingRef = useRef(playing);
  const skipNextSpeakRef = useRef(false);
  const step = steps[i];
  const spot = spots[step.id]?.[view];

  useEffect(() => {
    playingRef.current = playing;
  }, [playing]);

  const speakStep = useCallback((idx: number) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const synth = window.speechSynthesis;
    synth.cancel();
    synth.resume();
    const script = TOUR_VOICEOVER[steps[idx]?.id] || steps[idx]?.detail;
    if (!script) return;
    const utter = new SpeechSynthesisUtterance(script);
    const chosen = pickAuthoritativeVoice(synth.getVoices());
    if (chosen) utter.voice = chosen;
    utter.lang = "en-US";
    utter.rate = 1.05;
    utter.pitch = 0.94;
    utter.volume = 1;
    utter.onstart = () => setSpeaking(true);
    utter.onend = () => {
      setSpeaking(false);
      if (playingRef.current) {
        setI((prev) => (prev + 1) % steps.length);
      }
    };
    utter.onerror = () => setSpeaking(false);
    synth.speak(utter);
  }, []);

  const go = useCallback((n: number) => setI((n + steps.length) % steps.length), []);
  const watch = (id: string) => {
    const nextIdx = steps.findIndex((s) => s.id === id);
    go(nextIdx);
    setPlaying(true);
    if (voiceOn && nextIdx >= 0) {
      skipNextSpeakRef.current = true;
      speakStep(nextIdx);
    }
    player.current?.scrollIntoView({ behavior: "smooth" });
  };

  // Choose the picture that fits this screen, and start playing unless the visitor asked for less motion.
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      if (window.matchMedia("(max-width: 640px)").matches) setView("phone");
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) setPlaying(true);
    });
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    if (!playing || voiceOn) return;
    const id = setTimeout(() => go(i + 1), STEP_MS);
    return () => clearTimeout(id);
  }, [i, playing, voiceOn, go]);

  useEffect(() => {
    if (!voiceOn) return;
    if (skipNextSpeakRef.current) {
      skipNextSpeakRef.current = false;
      return;
    }
    speakStep(i);
  }, [i, voiceOn, speakStep]);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const toggleVoice = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (voiceOn) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      setVoiceOn(false);
    } else {
      skipNextSpeakRef.current = true;
      setVoiceOn(true);
      speakStep(i);
    }
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight") go(i + 1);
    else if (e.key === "ArrowLeft") go(i - 1);
  };

  const control = "grid h-11 min-w-11 place-items-center rounded-full border border-line bg-surface px-3 text-sm font-semibold transition hover:border-brand";
  return (
    <>
      <section ref={player} aria-label="Guided tour" onKeyDown={onKey} className="scroll-mt-4">
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-3 sm:mx-0 sm:flex-wrap sm:px-0">
          {chapters.map((c, n) => (
            <button key={c.title} type="button" onClick={() => go(steps.findIndex((s) => s.chapter === n))} aria-current={step.chapter === n ? "step" : undefined}
              className={`min-h-11 shrink-0 rounded-full px-4 text-sm font-semibold transition ${step.chapter === n ? "bg-brand text-brand-ink" : "border border-line text-muted hover:text-ink"}`}>
              {c.title}
            </button>
          ))}
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2.4fr)_minmax(0,1fr)]">
          <div className={view === "phone" ? "mx-auto w-full max-w-[19rem]" : "w-full"}>
            <button type="button" onClick={() => go(i + 1)} aria-label="Next step"
              className={`relative block w-full overflow-hidden border border-line-strong bg-black shadow-2xl shadow-black/40 ${view === "phone" ? "aspect-[1/2] rounded-[2.25rem] border-4" : "aspect-[16/10] rounded-2xl"}`}>
              <Image key={`${step.id}-${view}`} src={shot(step.id, view)} alt={`${step.title} screen`} {...size[view]} unoptimized priority={i === 0} className="tour-fade h-full w-full object-cover object-top" />
              {spot && (
                <span aria-hidden className="pointer-events-none absolute transition-[left,top] duration-1000 ease-[cubic-bezier(0.16,1,0.3,1)]" style={{ left: `${spot.x}%`, top: `${spot.y}%` }}>
                  <span key={step.id} className="tour-tap absolute -left-6 -top-6 h-12 w-12 rounded-full border-2 border-brand bg-brand/25" />
                  <MousePointer2 className="h-7 w-7 -translate-x-1 -translate-y-1 fill-white text-black drop-shadow-lg" />
                </span>
              )}
            </button>
          </div>

          <div aria-live={playing ? "off" : "polite"}>
            <p className="text-sm text-muted">Step {i + 1} of {steps.length}</p>
            <h2 className="mt-1 text-2xl font-semibold text-balance">{step.title}</h2>
            <p className="mt-3 text-base leading-relaxed text-ink/90">{step.detail}</p>
            <div className="mt-5 h-1 overflow-hidden rounded-full bg-line">
              <div key={`${i}-${playing}`} className={`h-full origin-left bg-brand ${playing ? "tour-fill" : "scale-x-0"}`} style={{ animationDuration: `${STEP_MS}ms` }} />
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button type="button" className={control} onClick={() => go(i - 1)} aria-label="Previous step"><SkipBack className="h-4 w-4" /></button>
              <button type="button" className={`${control} !border-brand !bg-brand px-6 text-brand-ink`} onClick={() => setPlaying((p) => !p)}>
                <span className="flex items-center gap-2">{playing ? <><Pause className="h-4 w-4" /> Pause</> : <><Play className="h-4 w-4" /> Play tour</>}</span>
              </button>
              <button type="button" className={control} onClick={() => go(i + 1)} aria-label="Next step"><SkipForward className="h-4 w-4" /></button>
              <button type="button" className={control} onClick={() => setView((v) => (v === "desktop" ? "phone" : "desktop"))}>
                Show {view === "desktop" ? "phone" : "computer"}
              </button>
              <button
                type="button"
                aria-pressed={voiceOn}
                onClick={toggleVoice}
                className={`${control} flex items-center gap-2 ${voiceOn ? "!border-brand !bg-brand text-brand-ink" : ""}`}
              >
                {voiceOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                <span>{voiceOn ? (speaking ? "Speaking… (Stop)" : "Voice over On") : "Voice over"}</span>
              </button>
            </div>
            <p className="mt-4 text-xs text-muted">Pictures show a sample company with made-up people.</p>
          </div>
        </div>
      </section>

      <section aria-labelledby="detail" className="mt-24">
        <h2 id="detail" className="max-w-2xl text-3xl font-medium text-balance sm:text-4xl">How the whole system works</h2>
        <p className="mt-4 max-w-2xl text-lg text-muted">One record moves through the system: a person is hired, gets a schedule, stamps time, has it approved, and is paid from it. Choose any screen to watch it in the tour.</p>
        {chapters.map((c) => (
          <div key={c.title} className="mt-14 grid gap-x-10 gap-y-6 border-t border-line pt-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
            <div className="lg:sticky lg:top-6 lg:self-start">
              <h3 className="text-2xl font-semibold">{c.title}</h3>
              <p className="mt-3 text-muted">{c.summary}</p>
            </div>
            <ol className="space-y-6">
              {c.steps.map((s) => (
                <li key={s.id} className="flex flex-col gap-4 sm:flex-row">
                  <button type="button" onClick={() => watch(s.id)} className="group relative shrink-0 overflow-hidden rounded-xl border border-line sm:w-52" aria-label={`Watch: ${s.title}`}>
                    <Image src={shot(s.id, "desktop")} alt="" {...size.desktop} unoptimized loading="lazy" className="aspect-[16/10] w-full object-cover object-top transition duration-500 group-hover:scale-105" />
                    <span className="absolute inset-0 grid place-items-center bg-black/35 opacity-100 transition group-hover:bg-black/10">
                      <span className="grid h-11 w-11 place-items-center rounded-full bg-brand text-brand-ink"><Play className="h-5 w-5" /></span>
                    </span>
                  </button>
                  <div>
                    <h4 className="text-lg font-semibold">{s.title}</h4>
                    <p className="mt-1 max-w-[65ch] text-muted">{s.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        ))}
      </section>
    </>
  );
}
