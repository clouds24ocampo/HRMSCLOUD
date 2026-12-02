"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Badge, Card, inputClass } from "@/components/ui";
import { Alert } from "@/components/Fields";
import { bestFix } from "@/lib/geo-client";

type WorkMode = "FIELD" | "CLIENT_SITE" | "REMOTE" | "OFFICE";

/**
 * Employee-side Live Field / Official Trip GPS Check-In & Streaming Widget.
 * Allows employees on official trips or field assignments to share a 1-tap GPS check-in
 * or turn on transparent 30-second live GPS streaming with a clear indicator and Stop button.
 */
export function LiveGpsShareCard({ highlighted = false }: { highlighted?: boolean }) {
  const [workContext, setWorkContext] = useState<WorkMode>("FIELD");
  const [onTrip, setOnTrip] = useState(false);
  const [tripFrom, setTripFrom] = useState("");
  const [tripTo, setTripTo] = useState("");
  const [note, setNote] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [sending, setSending] = useState(false);
  const [lastPing, setLastPing] = useState<{ lat: number; lng: number; accuracy: number | null; at: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [okMsg, setOkMsg] = useState<string | null>(null);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const sendPing = useCallback(async () => {
    setSending(true);
    setError(null);
    try {
      const fix = await bestFix({ targetMeters: 25, maxMs: 10_000 });
      if (!fix.geo) {
        setError(
          fix.geoError === "DENIED"
            ? "Location permission was denied. Please allow GPS access in your browser to share your field/trip location."
            : "Could not acquire a GPS fix right now. Ensure device location services are turned on."
        );
        return false;
      }

      const res = await fetch("/api/location/ping", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lat: fix.geo.lat,
          lng: fix.geo.lng,
          accuracy: Math.round(fix.geo.accuracy),
          workContext,
          tripStatus: onTrip ? "ON_TRIP" : "NONE",
          tripFrom: onTrip ? tripFrom.trim() || null : null,
          tripTo: onTrip ? tripTo.trim() || null : null,
          note: note.trim() || null,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string; recordedAt?: string; lat?: number; lng?: number; accuracy?: number | null };
      if (!res.ok || !json.ok) {
        setError(json.error ?? "Failed to record GPS location.");
        return false;
      }

      setLastPing({
        lat: json.lat ?? fix.geo.lat,
        lng: json.lng ?? fix.geo.lng,
        accuracy: json.accuracy ?? Math.round(fix.geo.accuracy),
        at: json.recordedAt ?? new Date().toISOString(),
      });
      setOkMsg("Live GPS coordinates shared with the location monitor.");
      return true;
    } catch {
      setError("Network error while sending GPS location.");
      return false;
    } finally {
      setSending(false);
    }
  }, [workContext, onTrip, tripFrom, tripTo, note]);

  useEffect(() => {
    if (!streaming) {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    timerRef.current = setInterval(() => {
      void sendPing();
    }, 30_000);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [streaming, sendPing]);

  const handleToggleStreaming = () => {
    const next = !streaming;
    setStreaming(next);
    if (next) {
      void sendPing();
    }
  };

  return (
    <Card
      className={`space-y-4 ${
        highlighted
          ? "border-amber-500/60 bg-amber-500/[0.04] ring-1 ring-amber-500/20"
          : streaming
          ? "border-emerald-500/50 bg-emerald-500/[0.03]"
          : ""
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-line pb-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-bold text-ink">📍 Live Field &amp; Trip GPS Check-In</h2>
            {streaming && <Badge tone="success">● Sharing Live GPS (Every 30s)</Badge>}
            {highlighted && !streaming && <Badge tone="warning">Admin Requested Check-In</Badge>}
          </div>
          <p className="text-xs text-muted mt-0.5">
            On an official trip or working at a client / field site? Share your exact GPS location so authorized admins can verify your location safely.
          </p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-xs font-semibold text-ink">
          Current Work Location Mode
          <select
            value={workContext}
            onChange={(e) => setWorkContext(e.target.value as WorkMode)}
            className={inputClass}
          >
            <option value="FIELD">Field Work</option>
            <option value="CLIENT_SITE">Client Site</option>
            <option value="REMOTE">Remote / WFH</option>
            <option value="OFFICE">Office</option>
          </select>
        </label>

        <div className="flex items-end">
          <label className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl border border-line bg-bg px-3.5 py-2.5 text-xs font-semibold text-ink">
            <input
              type="checkbox"
              checked={onTrip}
              onChange={(e) => setOnTrip(e.target.checked)}
              className="h-4 w-4 rounded accent-brand"
            />
            <span>🚗 I am currently on an Official Trip / Transit</span>
          </label>
        </div>
      </div>

      {onTrip && (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-semibold text-ink">
            Trip Origin (From)
            <input
              type="text"
              value={tripFrom}
              onChange={(e) => setTripFrom(e.target.value)}
              placeholder="e.g. HQ Office / Cavite"
              maxLength={120}
              className={inputClass}
            />
          </label>
          <label className="block text-xs font-semibold text-ink">
            Trip Destination (To)
            <input
              type="text"
              value={tripTo}
              onChange={(e) => setTripTo(e.target.value)}
              placeholder="e.g. Makati Client Site / Data Center"
              maxLength={120}
              className={inputClass}
            />
          </label>
        </div>
      )}

      <label className="block text-xs font-semibold text-ink">
        Location / Field Checkpoint Note (Optional)
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="e.g. Arrived at client lobby for installation"
          maxLength={240}
          className={inputClass}
        />
      </label>

      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          disabled={sending}
          onClick={() => void sendPing()}
          className="rounded-xl bg-brand px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:opacity-90 disabled:opacity-60"
        >
          {sending ? "Acquiring GPS Fix…" : "📍 Share Current GPS Location Now"}
        </button>

        <button
          type="button"
          onClick={handleToggleStreaming}
          className={`rounded-xl border px-4 py-2.5 text-xs font-bold transition ${
            streaming
              ? "border-danger/50 bg-danger/10 text-danger hover:bg-danger/15"
              : "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15"
          }`}
        >
          {streaming ? "⏹ Stop Live GPS Streaming" : "🛰️ Start Live Field / Trip Streaming (30s)"}
        </button>
      </div>

      {lastPing && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs text-ink flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono">
            Last fix: {lastPing.lat.toFixed(6)}, {lastPing.lng.toFixed(6)}
            {lastPing.accuracy != null ? ` (±${Math.round(lastPing.accuracy)}m)` : ""}
          </span>
          <span className="text-emerald-700 dark:text-emerald-300 font-semibold">
            ✓ Recorded at {new Date(lastPing.at).toLocaleTimeString()}
          </span>
        </div>
      )}

      {error && <Alert kind="error">{error}</Alert>}
      {okMsg && !error && <Alert kind="success">{okMsg}</Alert>}
    </Card>
  );
}
