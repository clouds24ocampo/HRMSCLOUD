"use client";

import { useMemo, useState } from "react";
import { Badge, Card, EmptyState } from "@/components/ui";
import { LiveCameraViewer } from "../LiveCameraViewer";

export type RoomPerson = {
  employeeId: string;
  name: string;
  departmentName: string | null;
  positionTitle: string | null;
};

type Room = { leader: RoomPerson; members: RoomPerson[]; departmentName: string };

/** Tabs to jump between team rooms, then a live grid of that one team's camera shares. */
export function TeamRooms({ rooms }: { rooms: Room[] }) {
  const [activeIdx, setActiveIdx] = useState(0);
  const active = rooms[activeIdx] ?? null;

  const roster = useMemo(() => (active ? [active.leader, ...active.members] : []), [active]);

  if (rooms.length === 0) {
    return (
      <Card>
        <EmptyState title="No team rooms yet" hint="A room appears once someone has direct reports under them in the org chart." />
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      {/* Jump between rooms */}
      <div className="flex flex-wrap gap-2">
        {rooms.map((r, i) => (
          <button
            key={r.leader.employeeId}
            type="button"
            onClick={() => setActiveIdx(i)}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
              i === activeIdx ? "border-brand bg-brand/10 text-brand" : "border-line bg-surface text-muted hover:bg-bg hover:text-ink"
            }`}
          >
            🏠 {r.leader.name}&apos;s Team
            <span className="ml-1.5 rounded-full bg-black/10 px-1.5 py-0.2 text-[10px]">{r.members.length + 1}</span>
          </button>
        ))}
      </div>

      {active && (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
            <div>
              <h2 className="text-base font-bold text-ink">🏠 {active.leader.name}&apos;s Team Room</h2>
              <p className="text-xs text-muted mt-0.5">{active.departmentName} · {roster.length} people</p>
            </div>
            <Badge tone="brand">Isolated to this team</Badge>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {roster.map((p) => (
              <div key={p.employeeId} className="space-y-2 rounded-2xl border border-line/70 bg-bg/40 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-sm font-bold text-ink">{p.name}</p>
                  {p.employeeId === active.leader.employeeId && <Badge tone="brand">Leader</Badge>}
                </div>
                {p.positionTitle && <p className="truncate text-[11px] text-muted">{p.positionTitle}</p>}
                <LiveCameraViewer employeeId={p.employeeId} employeeName={p.name} />
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
