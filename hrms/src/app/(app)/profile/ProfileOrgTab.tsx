import Link from "next/link";
import { Badge, Card } from "@/components/ui";
import { LEVEL_LABEL } from "@/lib/defaults";

export type OrgMember = {
  id: string;
  firstName: string;
  lastName: string;
  employeeNo: string;
  managerId?: string | null;
  photoKey: string | null;
  department: { name: string } | null;
  position: { title: string; level: string } | null;
};

export function ProfileOrgTab({
  currentUser,
  leader,
  uplineChain,
  teamPeers,
  downlineMembers,
}: {
  currentUser: OrgMember;
  leader: OrgMember | null;
  uplineChain: OrgMember[];
  teamPeers: OrgMember[];
  downlineMembers: OrgMember[];
}) {
  const isSupervisor = downlineMembers.length > 0;
  const directReports = downlineMembers.filter((m) => m.managerId === currentUser.id);

  return (
    <div className="space-y-6">
      {/* Privacy and Scoped Access Notice */}
      <div className="rounded-2xl border border-brand/30 bg-brand/5 p-4 text-xs text-ink">
        <div className="flex items-center gap-2 font-bold text-brand">
          <span>🛡️</span>
          <span>Enterprise Downline Privacy & Access Enforcement</span>
        </div>
        <p className="mt-1 text-muted">
          Your account is governed by strict organizational scoping: as a team member or leader, you have
          authorized access strictly to yourself and employees in your direct reporting downline. Viewing DTR,
          schedules, or records of personnel outside your chain of command is restricted.
        </p>
      </div>

      {/* SECTION 1: MY LEADER & UPLINE CHAIN */}
      <Card className="space-y-4">
        <div className="flex items-center justify-between border-b border-line pb-3">
          <div className="flex items-center gap-2">
            <span className="text-lg">👑</span>
            <h3 className="text-base font-bold text-ink">My Direct Leader & Upline Chain</h3>
          </div>
          <Badge tone="brand">Reporting Line</Badge>
        </div>

        {leader ? (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-bg/50 p-4">
            <div className="flex items-center gap-3">
              {leader.photoKey ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`/employees/${leader.id}/photo?v=${leader.photoKey.slice(-8)}`}
                  alt={leader.firstName}
                  className="h-12 w-12 rounded-full object-cover shadow-xs"
                />
              ) : (
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand/10 font-bold text-brand text-sm shadow-xs">
                  {leader.firstName[0]}
                  {leader.lastName[0]}
                </div>
              )}
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="font-bold text-ink">
                    {leader.firstName} {leader.lastName}
                  </h4>
                  <span className="font-mono text-xs text-muted">{leader.employeeNo}</span>
                  <Badge tone="brand">Direct Supervisor</Badge>
                </div>
                <p className="text-xs text-muted">
                  {[leader.position?.title, leader.department?.name].filter(Boolean).join(" · ")}
                </p>
              </div>
            </div>

            <Link
              href={`/employees/${leader.id}`}
              className="rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-muted hover:border-brand hover:text-brand transition"
            >
              View Leader Profile
            </Link>
          </div>
        ) : (
          <div className="rounded-xl border border-purple-500/30 bg-purple-500/5 p-4 text-center">
            <p className="text-sm font-bold text-purple-700 dark:text-purple-300">
              👑 Executive Leadership
            </p>
            <p className="mt-1 text-xs text-muted">
              You are at the top of the corporate reporting chain with no supervisor upline.
            </p>
          </div>
        )}

        {/* Full Upline Chain */}
        {uplineChain.length > 0 && (
          <div className="space-y-2 pt-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-muted">Complete Upline Hierarchy</h4>
            <div className="space-y-1.5 rounded-xl border border-line bg-surface p-3">
              {uplineChain.map((up, idx) => (
                <div key={up.id} className="flex items-center gap-2 text-xs">
                  <span className="font-mono text-muted">{idx === 0 ? "Top:" : "↳"}</span>
                  <Link href={`/employees/${up.id}`} className="font-semibold text-ink hover:underline">
                    {up.firstName} {up.lastName}
                  </Link>
                  <span className="text-muted">({up.position?.title ?? "Leader"})</span>
                  {idx === uplineChain.length - 1 && (
                    <span className="rounded-full bg-brand/10 px-2 py-0.2 text-[10px] font-bold text-brand">
                      Direct Manager
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </Card>

      {/* SECTION 2: MY TEAM (COLLEAGUES IN SAME TEAM) */}
      <Card className="space-y-4">
        <div className="flex items-center justify-between border-b border-line pb-3">
          <div className="flex items-center gap-2">
            <span className="text-lg">👥</span>
            <h3 className="text-base font-bold text-ink">My Team (Peers Under Same Supervisor)</h3>
          </div>
          <span className="text-xs text-muted">
            {teamPeers.length} {teamPeers.length === 1 ? "colleague" : "colleagues"}
          </span>
        </div>

        {teamPeers.length === 0 ? (
          <p className="text-xs text-muted italic">You are the only member assigned under this supervisor.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {teamPeers.map((peer) => {
              const initials = `${peer.firstName[0] ?? ""}${peer.lastName[0] ?? ""}`.toUpperCase();
              return (
                <div
                  key={peer.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface p-3 transition hover:bg-bg/60"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {peer.photoKey ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={`/employees/${peer.id}/photo?v=${peer.photoKey.slice(-8)}`}
                        alt={peer.firstName}
                        className="h-10 w-10 shrink-0 rounded-full object-cover shadow-xs"
                      />
                    ) : (
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-line font-bold text-ink text-xs shadow-xs">
                        {initials}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <Link
                          href={`/employees/${peer.id}`}
                          className="font-semibold text-ink hover:text-brand truncate text-sm"
                        >
                          {peer.firstName} {peer.lastName}
                        </Link>
                      </div>
                      <p className="text-xs text-muted truncate">
                        {peer.position?.title ?? "Team Member"}
                      </p>
                    </div>
                  </div>

                  <span className="font-mono text-[11px] text-muted shrink-0">
                    {peer.employeeNo}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* SECTION 3: MY DOWNLINE HIERARCHY (FOR SUPERVISORS / MANAGERS) */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
          <div className="flex items-center gap-2">
            <span className="text-lg">🌿</span>
            <h3 className="text-base font-bold text-ink">My Downline Hierarchy</h3>
          </div>
          {isSupervisor ? (
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-brand/10 border border-brand/20 px-2.5 py-0.5 text-xs font-bold text-brand">
                {directReports.length} direct
              </span>
              <span className="rounded-full bg-surface border border-line px-2.5 py-0.5 text-xs font-bold text-ink">
                {downlineMembers.length} total downline
              </span>
            </div>
          ) : (
            <Badge tone="neutral">Individual Contributor</Badge>
          )}
        </div>

        {!isSupervisor ? (
          <div className="rounded-xl border border-line bg-bg/50 p-6 text-center">
            <p className="text-sm font-semibold text-ink">No Downline Personnel</p>
            <p className="mt-1 text-xs text-muted">
              You are currently an individual contributor with no direct or indirect reports.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-xs text-muted">
              As a supervisor, you have full authorized access to view attendance DTR, work shifts, and personnel
              records for everyone in your downline hierarchy below:
            </p>

            <div className="divide-y divide-line rounded-xl border border-line bg-surface overflow-hidden">
              {downlineMembers.map((member) => {
                const isDirect = member.managerId === currentUser.id;
                const levelKey = member.position?.level ?? "ENTRY";
                const levelLabel = (LEVEL_LABEL as Record<string, string>)[levelKey] ?? levelKey;
                const initials = `${member.firstName[0] ?? ""}${member.lastName[0] ?? ""}`.toUpperCase();

                return (
                  <div
                    key={member.id}
                    className="flex flex-wrap items-center justify-between gap-3 p-3.5 transition hover:bg-bg/60"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      {member.photoKey ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={`/employees/${member.id}/photo?v=${member.photoKey.slice(-8)}`}
                          alt={member.firstName}
                          className="h-10 w-10 shrink-0 rounded-full object-cover shadow-xs"
                        />
                      ) : (
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-line font-bold text-ink text-xs shadow-xs">
                          {initials}
                        </div>
                      )}

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/employees/${member.id}`}
                            className="font-bold text-ink hover:text-brand hover:underline"
                          >
                            {member.firstName} {member.lastName}
                          </Link>
                          <span className="font-mono text-xs text-muted">{member.employeeNo}</span>
                          {isDirect ? (
                            <Badge tone="brand">Direct Report</Badge>
                          ) : (
                            <span className="text-[11px] text-muted italic">Indirect Downline</span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                          <span className="font-medium text-ink">
                            {member.position?.title ?? "Position"}
                          </span>
                          <span>·</span>
                          <span>{member.department?.name ?? "Department"}</span>
                          <span className="rounded-full bg-line/60 px-1.5 py-0.2 text-[10px] font-semibold">
                            {levelLabel}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Authorized Downline Actions */}
                    <div className="flex items-center gap-2 shrink-0">
                      <Link
                        href={`/dtr?employee=${member.id}`}
                        className="rounded-lg border border-line bg-surface px-2.5 py-1 text-xs font-semibold text-muted hover:border-brand hover:text-brand transition"
                        title="View employee's verified attendance and punch logs"
                      >
                        ⏱️ DTR
                      </Link>
                      <Link
                        href={`/schedule?employee=${member.id}`}
                        className="rounded-lg border border-line bg-surface px-2.5 py-1 text-xs font-semibold text-muted hover:border-brand hover:text-brand transition"
                        title="View employee's shift schedule"
                      >
                        📅 Schedule
                      </Link>
                      <Link
                        href={`/employees/${member.id}`}
                        className="rounded-lg border border-line bg-surface px-2.5 py-1 text-xs font-semibold text-muted hover:border-brand hover:text-brand transition"
                        title="View employee profile"
                      >
                        👤 Profile
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
