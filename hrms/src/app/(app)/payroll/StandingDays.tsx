"use client";

import { useEffect, useRef, useState } from "react";
import { Icon, StampIcon, ICON_INLINE } from "@/components/Icon";
import { Badge } from "@/components/ui";
import { formatMoney } from "@/lib/money";
import { formatDay, formatDuration, formatTime } from "@/lib/time";
import { mapUrl } from "@/lib/locale";
import type { ActivityDay } from "@/lib/pay-breakdown";
import { loadStandingDays } from "./actions";

const VERB = { IN: "", OUT: "", PAUSE_START: "start", PAUSE_END: "end" } as const;

// One day: its tags (late, undertime, issue time, overtime, system time-out, missing location), every stamp with where, and the pay.
function Day({ d, tz }: { d: ActivityDay; tz: string }) {
  return (
    <li className="rounded-xl border border-line p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold">{formatDay(d.day)}</p>
        <p className="text-sm tabular-nums"><span className="text-muted">{formatDuration(d.paidMinutes) || "0m"} paid · </span><span className="font-bold">{formatMoney(d.dayCents)}</span></p>
      </div>
      <div className="mt-1 flex flex-wrap gap-1">
        {d.status === "ABSENT" && <Badge tone="danger">Absent</Badge>}
        {d.status === "LEAVE" && <Badge tone="brand">On leave</Badge>}
        {d.status === "INCOMPLETE" && <Badge tone="warning">No time out yet (not paid until closed)</Badge>}
        {d.lateMinutes > 0 && <Badge tone="warning">Late {formatDuration(d.lateMinutes)}</Badge>}
        {d.undertimeMinutes > 0 && d.status === "PRESENT" && <Badge tone="warning">Under {formatDuration(d.undertimeMinutes)}</Badge>}
        {d.issueMinutes > 0 && <Badge tone="danger">Issue {formatDuration(d.issueMinutes)} · not paid</Badge>}
        {d.recoveredMinutes > 0 && <Badge tone="success">Recovered {formatDuration(d.recoveredMinutes)} of earlier issue time</Badge>}
        {d.approvedOtMinutes > 0 && <Badge tone="success">Overtime {formatDuration(d.approvedOtMinutes)} approved</Badge>}
        {d.overtimeMinutes - d.approvedOtMinutes - d.recoveredMinutes > 0 && <Badge>Extra {formatDuration(d.overtimeMinutes - d.approvedOtMinutes - d.recoveredMinutes)} not approved, not paid</Badge>}
        {d.systemTimeout && <Badge tone="danger">System time-out</Badge>}
        {d.noLocation > 0 && <Badge tone="danger">{d.noLocation} without location</Badge>}
      </div>
      {d.stamps.length > 0 && (
        <ol className="mt-2 space-y-1 text-xs">
          {d.stamps.map((e) => (
            <li key={e.id} className="flex flex-wrap items-baseline gap-x-2">
              <span className="w-16 shrink-0 font-semibold tabular-nums">{formatTime(e.at, tz)}</span>
              <span><StampIcon value={e.icon} className="h-4 w-4 inline align-text-bottom" /> {e.name} {VERB[e.type]}{e.issue && <span className="text-danger"> (issue)</span>}</span>
              {e.lat != null && e.lng != null ? (
                <a href={mapUrl(e.lat, e.lng)} target="_blank" rel="noopener noreferrer" className={e.gpsStatus === "OK" ? "text-brand hover:underline" : "text-warning hover:underline"}>
                  <Icon name="location" className={ICON_INLINE} /> ±{Math.round(e.accuracy ?? 0)} m{e.device === "DESKTOP" ? " · computer" : e.device ? " · phone" : ""}
                </a>
              ) : e.source === "SYSTEM" ? <span className="font-semibold text-danger">by the system (no log out)</span>
                : e.source === "MANUAL" ? <span className="text-warning">added by HR</span> : <span className="text-danger">no location</span>}
              {e.note && <span className="basis-full pl-18 italic text-muted">“{e.note}”</span>}
            </li>
          ))}
        </ol>
      )}
    </li>
  );
}


// A person's days, fetched the moment their row is opened (a closed row costs nothing). Sending every day of every person
// with the page made it 4 MB for 60 people.
export function StandingDays({ periodId, employeeId, tz }: { periodId: string; employeeId: string; tz: string }) {
  const [days, setDays] = useState<ActivityDay[] | null>(null);
  const [failed, setFailed] = useState(false);
  const mark = useRef<HTMLDivElement>(null);
  const started = useRef(false);

  useEffect(() => {
    const el = mark.current;
    if (!el) return;
    // A closed <details> has no box, so this only fires once the row is opened.
    const watch = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting) || started.current) return;
      started.current = true;
      watch.disconnect();
      loadStandingDays(periodId, employeeId).then(setDays).catch(() => setFailed(true));
    });
    watch.observe(el);
    return () => watch.disconnect();
  }, [periodId, employeeId]);

  return (
    <div ref={mark}>
      {failed ? (
        <p className="text-sm text-danger" role="alert">Could not load the daily log. Close this row and open it again.</p>
      ) : days === null ? (
        <p className="text-sm text-muted" role="status">Loading the daily log…</p>
      ) : days.length === 0 ? (
        <p className="text-sm text-muted">No time stamps in this cut-off.</p>
      ) : (
        <ul className="space-y-2">{days.map((d) => <Day key={d.day} d={d} tz={tz} />)}</ul>
      )}
    </div>
  );
}
