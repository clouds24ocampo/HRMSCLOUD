"use client";

import React, { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { Badge, Card, EmptyState, Stat, inputClass } from "@/components/ui";
import { Alert } from "@/components/Fields";
import {
  formatFreshness,
  googleMapsPinUrl,
  LOCATION_STATUS_META,
  osmEmbedUrl,
  type EmployeeLocationSnapshot,
  type EmployeeLocationStatus,
  type LocationTrailPoint,
} from "@/lib/location-tracker-types";
import { requestEmployeeLocationPingAction } from "./actions";
import { LiveCameraViewer } from "./LiveCameraViewer";

type FilterKey = "ALL" | "TRIP_OR_FIELD" | "ON_TRIP" | "ON_FIELD" | "LIVE_GPS" | "OFFICE_REMOTE" | "NO_GPS";

function formatClockTime(iso: string, tz: string): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      hour: "numeric",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function LiveLocationTracker({
  initialDay,
  todayKey,
  timezone,
  initialGeneratedAt,
  initialEmployees,
  initialSelectedEmployeeId,
}: {
  initialDay: string;
  todayKey: string;
  timezone: string;
  initialGeneratedAt: string;
  initialEmployees: EmployeeLocationSnapshot[];
  initialSelectedEmployeeId?: string;
}) {
  const [day, setDay] = useState(initialDay);
  const [employees, setEmployees] = useState<EmployeeLocationSnapshot[]>(initialEmployees);
  const [generatedAt, setGeneratedAt] = useState(initialGeneratedAt);
  const [filter, setFilter] = useState<FilterKey>("ALL");
  const [search, setSearch] = useState("");
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(() => {
    if (initialSelectedEmployeeId && initialEmployees.some((e) => e.employeeId === initialSelectedEmployeeId)) {
      return initialSelectedEmployeeId;
    }
    return initialEmployees.find((e) => e.currentFix)?.employeeId ?? initialEmployees[0]?.employeeId ?? null;
  });
  const [focusedPoint, setFocusedPoint] = useState<LocationTrailPoint | null>(null);
  const [pingReason, setPingReason] = useState("");
  const [pingStatus, setPingStatus] = useState<{ ok?: string; error?: string } | null>(null);
  const [copiedCoords, setCopiedCoords] = useState(false);
  const [isPendingPing, startPing] = useTransition();

  const fetchFeed = useCallback(async (targetDay: string) => {
    setRefreshing(true);
    try {
      const res = await fetch(`/api/location/feed?day=${encodeURIComponent(targetDay)}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        day: string;
        generatedAt: string;
        employees: EmployeeLocationSnapshot[];
      };
      setEmployees(data.employees);
      setGeneratedAt(data.generatedAt);
    } catch {
      // keep previous snapshot on transient network hiccup
    } finally {
      setRefreshing(false);
    }
  }, []);

  // Auto-refresh every 15s when viewing today and Auto-Refresh is ON
  useEffect(() => {
    if (!autoRefresh || day !== todayKey) return;
    const id = setInterval(() => {
      void fetchFeed(day);
    }, 15_000);
    return () => clearInterval(id);
  }, [autoRefresh, day, todayKey, fetchFeed]);

  const counts = useMemo(() => {
    let onTrip = 0;
    let onField = 0;
    let liveNow = 0;
    let tracked = 0;
    for (const e of employees) {
      if (e.isOnTrip) onTrip++;
      if (e.isOnField) onField++;
      if (e.isLiveActive) liveNow++;
      if (e.currentFix) tracked++;
    }
    return { onTrip, onField, liveNow, tracked, total: employees.length };
  }, [employees]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((e) => {
      if (filter === "TRIP_OR_FIELD" && !e.isOnTrip && !e.isOnField) return false;
      if (filter === "ON_TRIP" && !e.isOnTrip) return false;
      if (filter === "ON_FIELD" && !e.isOnField) return false;
      if (filter === "LIVE_GPS" && !e.isLiveActive) return false;
      if (filter === "OFFICE_REMOTE" && e.status !== "OFFICE" && e.status !== "REMOTE") return false;
      if (filter === "NO_GPS" && e.status !== "NO_GPS") return false;

      if (q) {
        const hay = [
          e.fullName,
          e.employeeNo,
          e.departmentName ?? "",
          e.positionTitle ?? "",
          e.activeTrip?.from ?? "",
          e.activeTrip?.to ?? "",
          e.activeTrip?.reason ?? "",
          e.currentFix?.note ?? "",
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [employees, filter, search]);

  const selected = useMemo(
    () => employees.find((e) => e.employeeId === selectedId) ?? filtered[0] ?? null,
    [employees, filtered, selectedId]
  );

  const activeMapCoords = useMemo(() => {
    if (focusedPoint) {
      return {
        lat: focusedPoint.lat,
        lng: focusedPoint.lng,
        accuracy: focusedPoint.accuracy,
        at: focusedPoint.at,
        label: focusedPoint.label,
      };
    }
    if (selected?.currentFix) {
      return {
        lat: selected.currentFix.lat,
        lng: selected.currentFix.lng,
        accuracy: selected.currentFix.accuracy,
        at: selected.currentFix.at,
        label: selected.currentFix.label,
      };
    }
    return null;
  }, [focusedPoint, selected]);

  const handleSelectEmployee = (empId: string) => {
    setSelectedId(empId);
    setFocusedPoint(null);
    setPingStatus(null);
    setCopiedCoords(false);
  };

  const handleDayChange = (nextDay: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(nextDay)) return;
    setDay(nextDay);
    setFocusedPoint(null);
    void fetchFeed(nextDay);
  };

  const handleCopyCoords = () => {
    if (!activeMapCoords) return;
    const text = `${activeMapCoords.lat.toFixed(6)}, ${activeMapCoords.lng.toFixed(6)}`;
    void navigator.clipboard?.writeText(text);
    setCopiedCoords(true);
    setTimeout(() => setCopiedCoords(false), 2000);
  };

  const handleRequestPing = () => {
    if (!selected) return;
    setPingStatus(null);
    startPing(async () => {
      const res = await requestEmployeeLocationPingAction(selected.employeeId, pingReason);
      setPingStatus(res);
      if (res.ok) setPingReason("");
    });
  };

  const statusTone = (st: EmployeeLocationStatus) => LOCATION_STATUS_META[st].tone;

  return (
    <div className="space-y-6">
      {/* Live KPI Summary Bar */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label="On Official Trip"
          value={counts.onTrip}
          tone={counts.onTrip > 0 ? "warning" : "neutral"}
          hint="Active field trips"
        />
        <Stat
          label="Field / Client Site"
          value={counts.onField}
          tone={counts.onField > 0 ? "brand" : "neutral"}
          hint="Working outside office"
        />
        <Stat
          label="Live GPS Active"
          value={counts.liveNow}
          tone={counts.liveNow > 0 ? "success" : "neutral"}
          hint="Pinged within 15 min"
        />
        <Stat
          label="Located with GPS"
          value={`${counts.tracked} / ${counts.total}`}
          hint={day === todayKey ? `Updated ${formatClockTime(generatedAt, timezone)}` : `Snapshot for ${day}`}
        />
      </div>

      {/* Controls & Filters */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-end gap-3">
          <label className="block min-w-0 flex-1 basis-56 text-xs font-semibold text-muted">
            Search employee, department or trip destination
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Name, ID number, department, trip destination…"
              className={inputClass}
            />
          </label>

          <label className="block text-xs font-semibold text-muted">
            Date
            <input
              type="date"
              value={day}
              max={todayKey}
              onChange={(e) => handleDayChange(e.target.value)}
              className={inputClass}
            />
          </label>

          <div className="flex flex-wrap items-center gap-2">
            {day === todayKey && (
              <button
                type="button"
                onClick={() => setAutoRefresh((v) => !v)}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  autoRefresh
                    ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                    : "border-line bg-surface text-muted hover:text-ink"
                }`}
              >
                {autoRefresh ? "● Auto-refresh 15s: ON" : "Auto-refresh: OFF"}
              </button>
            )}
            <button
              type="button"
              onClick={() => void fetchFeed(day)}
              disabled={refreshing}
              className="rounded-xl border border-line bg-surface px-3.5 py-2 text-xs font-semibold text-ink transition hover:border-brand hover:text-brand disabled:opacity-60"
            >
              {refreshing ? "Refreshing…" : "🔄 Refresh GPS"}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              ["ALL", `All (${employees.length})`],
              ["TRIP_OR_FIELD", `🚗📍 Trips & Field (${counts.onTrip + counts.onField})`],
              ["ON_TRIP", `🚗 On Official Trip (${counts.onTrip})`],
              ["ON_FIELD", `📍 Field / Client Site (${counts.onField})`],
              ["LIVE_GPS", `🟢 Live GPS Now (${counts.liveNow})`],
              ["OFFICE_REMOTE", "🏢 Office / Remote"],
              ["NO_GPS", "⚪ No GPS Yet"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                filter === key
                  ? "border-brand bg-brand/10 text-brand"
                  : "border-line bg-surface text-muted hover:bg-bg hover:text-ink"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </Card>

      {/* Main Split Command View: Roster + Live Map & GPS Trail */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Roster */}
        <Card className="p-0 lg:col-span-5 overflow-hidden">
          <div className="border-b border-line px-4 py-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-ink">Personnel GPS Roster ({filtered.length})</h2>
            <span className="text-[11px] text-muted">Click any employee to inspect map</span>
          </div>

          {filtered.length === 0 ? (
            <div className="p-6">
              <EmptyState title="No employees match this filter" hint="Try switching filter chips or clearing your search." />
            </div>
          ) : (
            <ul className="divide-y divide-line max-h-[680px] overflow-y-auto">
              {filtered.map((emp) => {
                const isSelected = selected?.employeeId === emp.employeeId;
                return (
                  <li key={emp.employeeId}>
                    <button
                      type="button"
                      onClick={() => handleSelectEmployee(emp.employeeId)}
                      className={`w-full text-left px-4 py-3.5 transition flex items-start gap-3 ${
                        isSelected ? "bg-brand/10 ring-1 ring-inset ring-brand/40" : "hover:bg-bg/70"
                      }`}
                    >
                      <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-xl bg-bg ring-1 ring-line flex items-center justify-center text-xs font-bold text-muted">
                        {emp.photoKey ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={`/employees/${emp.employeeId}/photo?v=${emp.photoKey.slice(-8)}`}
                            alt={emp.fullName}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          `${emp.firstName[0] ?? ""}${emp.lastName[0] ?? ""}`
                        )}
                        {emp.isLiveActive && (
                          <span
                            title="Live GPS active"
                            className="absolute bottom-0.5 right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-surface"
                          />
                        )}
                      </span>

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <p className="truncate text-sm font-bold text-ink">{emp.fullName}</p>
                          <Badge tone={statusTone(emp.status)}>
                            {LOCATION_STATUS_META[emp.status].shortLabel}
                          </Badge>
                        </div>

                        <p className="truncate text-xs text-muted">
                          {emp.employeeNo}
                          {emp.positionTitle ? ` · ${emp.positionTitle}` : ""}
                          {emp.departmentName ? ` · ${emp.departmentName}` : ""}
                        </p>

                        {emp.activeTrip && (
                          <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-[11px] font-semibold text-amber-800 dark:text-amber-300 truncate">
                            🚗 Trip: {emp.activeTrip.from || "Origin"} → {emp.activeTrip.to || "Field Destination"}
                          </p>
                        )}

                        {emp.currentFix ? (
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
                            <span className="font-mono">
                              {emp.currentFix.lat.toFixed(5)}, {emp.currentFix.lng.toFixed(5)}
                              {emp.currentFix.accuracy != null ? ` (±${Math.round(emp.currentFix.accuracy)}m)` : ""}
                            </span>
                            <span className="font-semibold text-ink">
                              {formatFreshness(emp.currentFix.at)}
                            </span>
                          </div>
                        ) : (
                          <p className="text-[11px] text-muted italic">No GPS coordinates captured yet</p>
                        )}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        {/* Right Live Map & Detailed Inspector */}
        <div className="space-y-5 lg:col-span-7">
          {selected ? (
            <>
              <Card className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-bold text-ink">{selected.fullName}</h2>
                      <Badge tone={statusTone(selected.status)}>
                        {LOCATION_STATUS_META[selected.status].label}
                      </Badge>
                      {selected.isLiveActive && <Badge tone="success">● Live Now</Badge>}
                    </div>
                    <p className="text-xs text-muted mt-0.5">
                      {selected.employeeNo}
                      {selected.positionTitle ? ` · ${selected.positionTitle}` : ""}
                      {selected.departmentName ? ` · ${selected.departmentName}` : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/dtr?employee=${selected.employeeId}`}
                      className="rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-brand hover:text-brand"
                    >
                      View DTR
                    </Link>
                    <Link
                      href={`/employees/${selected.employeeId}`}
                      className="rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-brand hover:text-brand"
                    >
                      Profile
                    </Link>
                  </div>
                </div>

                {/* Live Camera & Mic: shows only while the employee has it turned on themselves,
                    and only if they are on this viewer's own team (team-isolated server-side) */}
                <LiveCameraViewer employeeId={selected.employeeId} employeeName={selected.fullName} />

                {/* Active Trip Callout */}
                {selected.activeTrip && (
                  <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs space-y-1">
                    <p className="font-bold text-amber-800 dark:text-amber-300 uppercase tracking-wider text-[11px]">
                      🚗 Active Official Trip / Field Assignment
                    </p>
                    <p className="text-sm font-bold text-ink">
                      {selected.activeTrip.from || "Starting Point"} → {selected.activeTrip.to || "Client / Field Site"}
                    </p>
                    {selected.activeTrip.reason && (
                      <p className="text-muted">Purpose: {selected.activeTrip.reason}</p>
                    )}
                    <p className="text-[11px] text-muted">
                      Started {formatClockTime(selected.activeTrip.startedAt, timezone)} · Today&apos;s tracked distance:{" "}
                      <strong className="text-ink">{selected.totalDistanceKm} km</strong>
                    </p>
                  </div>
                )}

                {/* Embedded Interactive Map */}
                {activeMapCoords ? (
                  <div className="space-y-3">
                    <div className="relative overflow-hidden rounded-2xl border border-line bg-bg shadow-xs">
                      <iframe
                        key={`${activeMapCoords.lat}-${activeMapCoords.lng}`}
                        title={`Live GPS Map of ${selected.fullName}`}
                        src={osmEmbedUrl(activeMapCoords.lat, activeMapCoords.lng)}
                        className="h-[340px] w-full border-0"
                        loading="lazy"
                        referrerPolicy="no-referrer-when-downgrade"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line/70 bg-bg/60 px-3.5 py-2.5 text-xs">
                      <div className="space-y-0.5">
                        <p className="font-bold text-ink">
                          📍 {activeMapCoords.label}{" "}
                          <span className="font-normal text-muted">
                            · {formatClockTime(activeMapCoords.at, timezone)} ({formatFreshness(activeMapCoords.at)})
                          </span>
                        </p>
                        <p className="font-mono text-[11px] text-muted">
                          Lat {activeMapCoords.lat.toFixed(6)}, Lng {activeMapCoords.lng.toFixed(6)}
                          {activeMapCoords.accuracy != null ? ` · Accuracy ±${Math.round(activeMapCoords.accuracy)}m` : ""}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {focusedPoint && (
                          <button
                            type="button"
                            onClick={() => setFocusedPoint(null)}
                            className="rounded-lg border border-brand/40 bg-brand/10 px-2.5 py-1.5 text-xs font-semibold text-brand"
                          >
                            Back to Latest Fix
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={handleCopyCoords}
                          className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink hover:border-brand"
                        >
                          {copiedCoords ? "✓ Copied" : "Copy GPS"}
                        </button>
                        <a
                          href={googleMapsPinUrl(activeMapCoords.lat, activeMapCoords.lng)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white transition hover:opacity-90"
                        >
                          Open in Google Maps ↗
                        </a>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-dashed border-line bg-bg/40 p-8 text-center space-y-2">
                    <p className="text-2xl" aria-hidden>📡</p>
                    <p className="font-semibold text-ink">No GPS coordinates recorded for {selected.fullName} yet</p>
                    <p className="text-xs text-muted">
                      Send a live GPS check-in request below—once they tap the notification on their phone or DTR page, their live pin will appear right here.
                    </p>
                  </div>
                )}

                {/* Request Live GPS Check-In Bar */}
                <div className="border-t border-line pt-4 space-y-2.5">
                  <p className="text-xs font-bold text-ink">📡 Request Live GPS Location Check-In</p>
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={pingReason}
                      onChange={(e) => setPingReason(e.target.value)}
                      placeholder="Optional note (e.g. Confirm arrival at client site / trip checkpoint)"
                      maxLength={140}
                      className="min-w-0 flex-1 rounded-xl border border-line bg-bg px-3 py-2 text-xs text-ink focus:border-brand focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={isPendingPing}
                      onClick={handleRequestPing}
                      className="rounded-xl bg-brand px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
                    >
                      {isPendingPing ? "Sending…" : "Send GPS Check-In Request"}
                    </button>
                  </div>
                  {pingStatus?.error && <Alert kind="error">{pingStatus.error}</Alert>}
                  {pingStatus?.ok && <Alert kind="success">{pingStatus.ok}</Alert>}
                </div>
              </Card>

              {/* Daily GPS Movement & Trip Trail */}
              <Card className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-ink">
                      Daily GPS Trail &amp; Field Check-Ins ({selected.trail.length})
                    </h3>
                    <p className="text-xs text-muted">
                      Every GPS punch and live field/trip ping recorded on {day}. Click any entry to pin it on the map.
                    </p>
                  </div>
                  {selected.totalDistanceKm > 0 && (
                    <Badge tone="brand">Distance: {selected.totalDistanceKm} km</Badge>
                  )}
                </div>

                {selected.trail.length === 0 ? (
                  <p className="text-xs text-muted">No GPS trail entries recorded on {day}.</p>
                ) : (
                  <ol className="space-y-2 max-h-80 overflow-y-auto pr-1">
                    {[...selected.trail].reverse().map((pt) => {
                      const isFocused = focusedPoint?.id === pt.id;
                      return (
                        <li key={pt.id}>
                          <button
                            type="button"
                            onClick={() => setFocusedPoint(pt)}
                            className={`w-full text-left rounded-xl border p-3 text-xs transition ${
                              isFocused
                                ? "border-brand bg-brand/10"
                                : "border-line/70 bg-bg/50 hover:border-brand/50"
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-bold text-ink">
                                {pt.source === "LIVE_PING" ? "🟢" : "⏱️"} {pt.label}
                              </span>
                              <span className="font-mono text-[11px] text-muted">
                                {formatClockTime(pt.at, timezone)}
                              </span>
                            </div>
                            {(pt.tripFrom || pt.tripTo) && (
                              <p className="mt-1 font-semibold text-amber-800 dark:text-amber-300">
                                🚗 {pt.tripFrom || "Origin"} → {pt.tripTo || "Destination"}
                                {pt.tripReason ? ` · ${pt.tripReason}` : ""}
                              </p>
                            )}
                            {pt.note && <p className="mt-0.5 text-muted">Note: {pt.note}</p>}
                            <p className="mt-1 font-mono text-[11px] text-muted">
                              {pt.lat.toFixed(6)}, {pt.lng.toFixed(6)}
                              {pt.accuracy != null ? ` (±${Math.round(pt.accuracy)}m)` : ""} · {pt.workContext}
                            </p>
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </Card>
            </>
          ) : (
            <Card>
              <EmptyState title="Select an employee" hint="Choose an employee from the roster to view their live GPS pin and trip trail." />
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
