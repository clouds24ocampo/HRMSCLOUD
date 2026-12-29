"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Maximize, Volume2, VolumeX } from "lucide-react";
import slides from "./deck.json";
import { VOICEOVER_SCRIPTS, pickAuthoritativeVoice } from "./voiceover";

type Slide = { type: string; title: string; lead: string; shot?: string; foot?: string; items?: string[][]; rows?: string[][] };
const deck = slides as Slide[];
const rise = (n: number) => ({ animationDelay: `${120 + n * 90}ms` });

function Shot({ id, alt, className = "" }: { id: string; alt: string; className?: string }) {
  return <Image src={`/tour/${id}-desktop.jpg`} alt={alt} width={1600} height={1000} unoptimized className={`w-full rounded-xl border border-line shadow-2xl shadow-black/40 ${className}`} />;
}

// Points are always visible; clicking one brings it forward for the person presenting.
function Points({ items }: { items: string[][] }) {
  const [on, setOn] = useState(-1);
  return (
    <ul className={`grid flex-1 gap-3 sm:grid-cols-2 ${items.length > 4 ? "lg:grid-cols-3" : ""}`}>
      {items.map(([head, body], n) => (
        <li key={head} className="tour-rise" style={rise(n)}>
          <button type="button" aria-pressed={on === n} onClick={() => setOn(on === n ? -1 : n)}
            className={`flex h-full w-full flex-col items-start rounded-2xl border p-5 text-left transition duration-300 sm:p-6 ${on === n ? "scale-[1.03] border-brand bg-brand text-brand-ink" : "border-line bg-surface hover:-translate-y-1 hover:border-brand"}`}>
            <span className={`text-xl font-semibold lg:text-2xl ${on === n ? "" : "text-brand"}`}>{head}</span>
            <span className="mt-3 text-base leading-relaxed lg:text-lg">{body}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function Tabs({ rows }: { rows: string[][] }) {
  const [on, setOn] = useState(0);
  const [name, what, buttons, shot] = rows[on];
  return (
    <div className="grid flex-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.2fr)]">
      <div className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
        {rows.map((r, n) => (
          <button key={r[0]} type="button" aria-pressed={on === n} onClick={() => setOn(n)}
            className={`tour-rise min-h-11 shrink-0 rounded-xl border px-4 py-2.5 text-left font-semibold transition ${on === n ? "border-brand bg-brand text-brand-ink" : "border-line bg-surface hover:border-brand"}`} style={rise(n)}>
            {r[0]}
          </button>
        ))}
      </div>
      <div key={name} className="tour-fade">
        <p className="text-lg lg:text-xl">{what}</p>
        <ul aria-label="Buttons" className="mt-3 flex flex-wrap gap-2">
          {buttons.split(" · ").map((b) => <li key={b} className="rounded-full border border-brand/50 px-3 py-1 text-sm font-semibold text-brand">{b}</li>)}
        </ul>
        <Shot id={shot} alt={`${name} screen`} className="mt-4 max-h-[46vh] object-cover object-top" />
      </div>
    </div>
  );
}

function Savings() {
  const [v, setV] = useState({ people: 50, minutes: 10, rate: 80, days: 26 });
  const monthly = (v.people * v.minutes * v.rate * v.days) / 60;
  const peso = (n: number) => `₱${Math.round(n).toLocaleString("en-PH")}`;
  const fields = [["people", "Employees", 5, 500, 5], ["minutes", "Minutes overstated per person each day", 1, 60, 1], ["rate", "Pay per hour (₱)", 50, 500, 5], ["days", "Working days a month", 20, 30, 1]] as const;
  return (
    <div className="grid flex-1 items-center gap-8 lg:grid-cols-2">
      <div className="space-y-6">
        {fields.map(([k, label, min, max, step]) => (
          <label key={k} className="block">
            <span className="flex justify-between gap-4 font-semibold"><span>{label}</span><span className="tabular-nums text-brand">{v[k]}</span></span>
            <input type="range" min={min} max={max} step={step} value={v[k]} onChange={(e) => setV({ ...v, [k]: Number(e.target.value) })} className="mt-2 h-11 w-full accent-[var(--brand)]" />
          </label>
        ))}
      </div>
      <output className="block rounded-2xl border border-brand bg-surface p-8 text-center">
        <span className="block text-muted">Time paid but not worked</span>
        <span className="mt-3 block text-4xl font-semibold tabular-nums text-brand sm:text-6xl">{peso(monthly)}</span>
        <span className="mt-1 block">a month</span>
        <span className="mt-5 block text-2xl tabular-nums">{peso(monthly * 12)} a year</span>
        <span className="mt-4 block text-sm text-muted">An estimate from your numbers, not a measured or promised result.</span>
      </output>
    </div>
  );
}

export function Deck() {
  const [i, setI] = useState(0);
  const [voiceOn, setVoiceOn] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const skipNextSpeakRef = useRef(false);
  const slide = deck[i];
  const go = (n: number) => setI(Math.max(0, Math.min(deck.length - 1, n)));
  const fullscreen = () => (document.fullscreenElement ? document.exitFullscreen() : stage.current?.requestFullscreen?.());

  const speakSlide = (idx: number) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const synth = window.speechSynthesis;
    synth.cancel();
    synth.resume();
    const script = VOICEOVER_SCRIPTS[idx];
    if (!script) return;
    const utter = new SpeechSynthesisUtterance(script);
    const chosen = pickAuthoritativeVoice(synth.getVoices());
    if (chosen) utter.voice = chosen;
    utter.lang = "en-US";
    utter.rate = 1.05;
    utter.pitch = 0.94;
    utter.volume = 1;
    utter.onstart = () => setSpeaking(true);
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    synth.speak(utter);
  };

  useEffect(() => {
    if (!voiceOn) return;
    if (skipNextSpeakRef.current) {
      skipNextSpeakRef.current = false;
      return;
    }
    speakSlide(i);
  }, [i, voiceOn]);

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
      speakSlide(i);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Sliders and the slide list use the arrow keys themselves.
      if (e.target instanceof HTMLSelectElement || e.target instanceof HTMLInputElement) return;
      const step = ["ArrowRight", "PageDown"].includes(e.key) ? 1 : ["ArrowLeft", "PageUp"].includes(e.key) ? -1 : 0;
      if (step) {
        e.preventDefault();
        setI((c) => Math.max(0, Math.min(deck.length - 1, c + step)));
      } else if (e.key.toLowerCase() === "f") void fullscreen();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const button = "inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-semibold transition hover:border-brand disabled:opacity-40";
  return (
    <div ref={stage} className="bg-bg [&:fullscreen]:overflow-auto [&:fullscreen]:p-8">
      <section key={i} aria-roledescription="slide" aria-label={`${i + 1} of ${deck.length}`} className="tour-fade flex min-h-[70dvh] flex-col rounded-2xl border border-line bg-[radial-gradient(120%_90%_at_100%_0%,var(--line),transparent_60%)] p-5 sm:p-10">
        {slide.type === "cover" ? (
          <div className="grid flex-1 items-center gap-8 lg:grid-cols-2">
            <div>
              <h2 className="tour-rise text-4xl font-medium leading-tight text-balance sm:text-6xl">{slide.title}</h2>
              <p className="tour-rise mt-6 max-w-xl text-lg text-muted sm:text-xl" style={rise(2)}>{slide.lead}</p>
              <button type="button" onClick={() => go(1)} className="tour-rise mt-8 min-h-12 rounded-full bg-brand px-8 font-semibold text-brand-ink" style={rise(4)}>Start</button>
            </div>
            <div className="tour-rise" style={rise(3)}><Shot id={slide.shot!} alt="The payroll screen" /></div>
          </div>
        ) : (
          <>
            <h2 className="tour-rise text-3xl font-medium text-balance sm:text-4xl">{slide.title}</h2>
            <p className="tour-rise mt-2 mb-6 text-muted sm:text-lg" style={rise(1)}>{slide.lead}</p>
            {slide.items && <Points items={slide.items} />}
            {slide.rows && <Tabs rows={slide.rows} />}
            {slide.type === "savings" && <Savings />}
            {slide.foot && <p className="mt-4 text-sm text-muted">{slide.foot}</p>}
          </>
        )}
      </section>
      <div className="mt-3 h-1 overflow-hidden rounded-full bg-line"><div className="h-full bg-brand transition-[width] duration-500" style={{ width: `${((i + 1) / deck.length) * 100}%` }} /></div>
      <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
        <button type="button" className={button} onClick={() => go(i - 1)} disabled={i === 0}><ChevronLeft className="h-4 w-4" /> Back</button>
        <select aria-label="Jump to slide" value={i} onChange={(e) => go(Number(e.target.value))} className={`${button} max-w-56`}>
          {deck.map((s, n) => <option key={s.title} value={n}>{n + 1}. {s.title}</option>)}
        </select>
        <button type="button" className={button} onClick={() => go(i + 1)} disabled={i === deck.length - 1}>Next <ChevronRight className="h-4 w-4" /></button>
        <button type="button" className={button} onClick={() => void fullscreen()} aria-label="Full screen"><Maximize className="h-4 w-4" /></button>
        <button
          type="button"
          aria-pressed={voiceOn}
          onClick={toggleVoice}
          className={`${button} ${voiceOn ? "border-brand bg-brand text-brand-ink" : ""}`}
        >
          {voiceOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          <span>{voiceOn ? (speaking ? "Speaking… (Stop)" : "Voice over On") : "Voice over"}</span>
        </button>
      </div>
    </div>
  );
}
