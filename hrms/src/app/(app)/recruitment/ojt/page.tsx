import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { Badge, Card, PageHeader } from "@/components/ui";
import { RecruitmentTabs } from "../RecruitmentTabs";
import { OpenAllOjtForm, OpenOjtForm } from "./OjtForms";

// Every position, with its OJT (trainee) version. OJT applicants walk the same road as everyone else; they are only tagged and given goal hours.
export default async function OjtPage() {
  const me = await requireUser("/recruitment");
  const [positions, jobs] = await Promise.all([
    prisma.position.findMany({ where: { organizationId: me.organizationId, archivedAt: null }, select: { id: true, title: true, department: { select: { name: true } } }, orderBy: { title: "asc" } }),
    prisma.jobPosting.findMany({ where: { organizationId: me.organizationId, ojt: true }, include: { applicants: { select: { stage: true } } } }),
  ]);
  const byPosition = new Map(jobs.filter((j) => j.positionId).map((j) => [j.positionId!, j]));
  const missing = positions.filter((p) => !byPosition.has(p.id)).length;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader title="Recruitment" subtitle="OJT trainees apply and are hired like everyone else. They are tagged OJT and have goal hours that the DTR fills in." />
      <RecruitmentTabs />
      {missing > 0 && (
        <Card>
          <h2 className="mb-3 font-semibold">Open OJT for every position</h2>
          <OpenAllOjtForm missing={missing} />
        </Card>
      )}
      {positions.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line p-4 text-sm text-muted">No positions yet. Add them on the Positions tab (starter positions) first.</p>
      ) : (
        <Card className="p-0">
          <ul className="divide-y divide-line">
            {positions.map((p) => {
              const j = byPosition.get(p.id);
              const active = j?.applicants.filter((a) => !["HIRED", "REJECTED"].includes(a.stage)).length ?? 0;
              const hired = j?.applicants.filter((a) => a.stage === "HIRED").length ?? 0;
              return (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                  <div className="min-w-0">
                    <p className="font-medium">{j ? <Link href={`/recruitment/${j.id}`} className="hover:text-brand hover:underline">OJT - {p.title}</Link> : `OJT - ${p.title}`}</p>
                    <p className="text-sm text-muted">{p.department?.name ?? "Any department"}{j && ` · ${j.ojtGoalHours} h goal · ${hired} hired`}</p>
                  </div>
                  {j ? (
                    <div className="flex items-center gap-2">
                      <Badge>{active} in progress</Badge>
                      <Badge tone={j.status === "OPEN" ? "success" : "neutral"}>{j.status === "OPEN" ? "Open" : "Closed"}</Badge>
                    </div>
                  ) : (
                    <OpenOjtForm positionId={p.id} />
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </div>
  );
}
