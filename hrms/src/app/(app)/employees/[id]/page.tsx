import { can } from "@/lib/permissions";
import { Icon, ICON_INLINE, type IconName } from "@/components/Icon";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { getMyEmployee } from "@/lib/employees";
import { canViewEmployee, descendantIds } from "@/lib/scope";
import { dbDate, formatDay, keyOfDbDate } from "@/lib/time";
import { getOrgSettings } from "@/lib/settings";
import { LEVEL_LABEL } from "@/lib/defaults";
import { Badge, Card, PageHeader, buttonClass } from "@/components/ui";
import { AssignmentForm, DeleteEmployeeForm, EditDetailsForm } from "../EmployeeForms";
import { ChecklistCard } from "../ChecklistCard";
import { OWNER_LABEL } from "@/lib/checklists";
import { AssignComponentForm, CompensationForm, RemoveComponentButton } from "../PayForms";
import { formatMoney, formatPercent } from "@/lib/money";
import { payBreakdown } from "@/lib/pay-breakdown";
import { PayBreakdown } from "@/components/PayBreakdown";
import { items201, load201 } from "@/lib/documents";
import { File201 } from "@/app/(app)/documents/File201";
import { setFlexible } from "../actions";
import { RegularScheduleForm } from "@/app/(app)/schedule/ScheduleForm";
import { describeDays } from "@/lib/schedule";
import { ROLES } from "@/lib/roles";
import { dayKey } from "@/lib/time";
import { STATUS_LABEL, STATUS_TONE } from "@/lib/labels";
import { WAGE_BASIS_LABEL, suggestBasis } from "@/lib/ph/calc";
import { PreviousEmploymentForm, RemovePreviousButton, TaxProfileForm } from "../TaxForms";
import { commitmentRecord } from "@/lib/exam-results";
import { commitmentBand } from "@/lib/commitment-result";
import { asLang, type Answers } from "@/lib/exams";
import { birthdayInfo } from "@/lib/birthday";
import { BirthdayGreeting } from "@/components/BirthdayGreeting";
import { decodeDecisionEnvelope, decodeMemoEnvelope, decodeRecipientResponse, MEMO_TYPE_META } from "@/lib/disciplinary-envelope";
import { ojtPct, ojtProductiveMinutes } from "@/lib/ojt";
import { DISCIPLINARY_STATUS_LABEL, getDisciplinaryStage } from "@/lib/disciplinary-types";

const CHANGE_LABEL = { HIRED: "Hired", ASSIGNMENT: "Assignment changed", STATUS: "Status changed" } as const;
const fmt = (d: Date) => formatDay(keyOfDbDate(d), { year: "numeric", month: "short", day: "numeric" });

export default async function EmployeePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ via?: string }> }) {
  const { id } = await params;
  const { via } = await searchParams;
  const me = await requireUser("/dashboard"); // own record for employees; canViewEmployee scopes everyone else
  const settings = await getOrgSettings(me.organizationId);
  const mine = await getMyEmployee(me, settings.timezone);
  if (!(await canViewEmployee(me, mine.id, id))) notFound();

  const e = await prisma.employee.findFirst({
    where: { id, organizationId: me.organizationId },
    include: {
      department: { select: { name: true } },
      position: { select: { title: true, level: true } },
      manager: { select: { id: true, firstName: true, lastName: true } },
      user: { select: { email: true, username: true, role: { select: { name: true } } } },
      history: { orderBy: { createdAt: "desc" }, take: 50 },
    },
  });
  if (!e) notFound();
  // What this person may see and do on someone else's file, itemized (see src/lib/permissions.ts).
  const hr = can(me, "employees.view_all");
  const canEditEmployee = can(me, "employees.edit");
  const canPay = can(me, "payroll.view");
  const canDocs = can(me, "documents.view_all");
  const canContract = can(me, "contracts.manage");
  const canRemove = can(me, "employees.deactivate") || can(me, "employees.delete");
  const canSchedule = can(me, "team.manage") || can(me, "schedule.plan_all");
  const today = dayKey(new Date(), settings.timezone);
  const regulars = await prisma.regularSchedule.findMany({
    where: { employeeId: e.id, organizationId: me.organizationId },
    include: { shift: { select: { id: true, name: true, startTime: true, endTime: true } } },
    orderBy: { effectiveFrom: "desc" },
  });
  const currentReg = regulars.find((r) => keyOfDbDate(r.effectiveFrom) <= today);
  // Pay is visible to HR only (the employee sees it on their payslips).
  const [comps, assignedComps, allComps] = canPay
    ? await Promise.all([
        prisma.compensation.findMany({ where: { employeeId: e.id, organizationId: me.organizationId }, orderBy: [{ effectiveFrom: "desc" }, { createdAt: "desc" }] }),
        prisma.employeeComponent.findMany({ where: { employeeId: e.id, organizationId: me.organizationId, active: true }, include: { component: true } }),
        prisma.payComponent.findMany({ where: { organizationId: me.organizationId, archivedAt: null }, orderBy: { name: "asc" } }),
      ])
    : [[], [], []];
  // Philippine tax profile and this year's totals: HR only.
  const year = Number(today.slice(0, 4));
  const [profiles, previous, ytd] = canPay
    ? await Promise.all([
        prisma.employeeTaxProfile.findMany({ where: { employeeId: e.id, organizationId: me.organizationId }, orderBy: [{ effectiveFrom: "desc" }, { createdAt: "desc" }] }),
        prisma.previousEmployment.findMany({ where: { employeeId: e.id, organizationId: me.organizationId }, orderBy: { year: "desc" } }),
        prisma.payslip.aggregate({
          where: { employeeId: e.id, organizationId: me.organizationId, period: { status: "FINALIZED", payDate: { gte: dbDate(`${year}-01-01`), lte: dbDate(`${year}-12-31`) } } },
          _sum: { grossCents: true, taxableCents: true, taxWithheldCents: true, benefitsExemptCents: true, mandatoryEeCents: true },
        }),
      ])
    : [[], [], null];
  const taxNow = profiles.find((p) => keyOfDbDate(p.effectiveFrom) <= today) ?? null;
  const basisHint = suggestBasis(currentReg?.workDays.length ?? 5);
  const checklist = await prisma.checklistItem.findMany({ where: { employeeId: e.id, organizationId: me.organizationId }, orderBy: [{ kind: "asc" }, { sortOrder: "asc" }] });
  const tick = (owner: string) => can(me, "checklists.manage") || (owner === "EMPLOYEE" && e.id === mine.id) || (owner === "MANAGER" && can(me, "team.manage") && e.id !== mine.id);
  const listFor = (kind: "ONBOARDING" | "OFFBOARDING") =>
    checklist.filter((c) => c.kind === kind).map((c) => ({ id: c.id, title: c.title, owner: OWNER_LABEL[c.owner], done: !!c.doneAt, canTick: tick(c.owner) }));
  const onboarding = listFor("ONBOARDING");
  const offboarding = listFor("OFFBOARDING");
  const currentComp = comps.find((c) => keyOfDbDate(c.effectiveFrom) <= today);
  const PAY_TYPE = { MONTHLY: "per month", DAILY: "per day", HOURLY: "per hour" } as const;
  const own = e.id === mine.id;
  // Pay is personal: HR and the person themselves only.
  const breakdown = canPay || own ? await payBreakdown(me, mine.id, e.id, today, settings) : null;
  // OJT trainee: productive hours since the hire date against the goal HR set at recruitment.
  const ojt = await prisma.applicant.findFirst({ where: { employeeId: e.id, organizationId: me.organizationId, ojt: true, ojtGoalHours: { not: null } }, select: { ojtGoalHours: true } });
  const ojtMinutes = ojt ? await ojtProductiveMinutes(me, mine.id, e.id, keyOfDbDate(e.hireDate), today, settings.timezone, settings.graceMinutes) : 0;
  const f201 = canDocs ? items201((await load201(me.organizationId, [e.id])).get(e.id)) : null;

  const pledge = e.userId
    ? await prisma.examAttempt.findFirst({
        where: {
          submittedAt: { not: null },
          exam: { kind: "COMMITMENT" },
          applicant: { organizationId: me.organizationId, profile: { userId: e.userId } },
        },
        orderBy: { submittedAt: "desc" },
        select: {
          lang: true,
          oathAt: true,
          submittedAt: true,
          answers: true,
          score: true,
          maxScore: true,
          exam: {
            select: {
              title: true,
              questions: {
                select: { id: true, text: true, textTl: true, trait: true, options: true, sort: true },
              },
            },
          },
        },
      })
    : null;
  const pledgeLang = asLang(pledge?.lang);
  const pledgeRows = pledge
    ? commitmentRecord(pledge.exam.questions, (pledge.answers ?? {}) as Answers, pledgeLang)
    : [];
  const pledgePct =
    pledge && pledge.maxScore != null && pledge.score != null && pledge.maxScore > 0
      ? Math.round((pledge.score / pledge.maxScore) * 100)
      : null;
  const pledgeBand = pledgePct !== null ? commitmentBand(pledgePct) : null;
  type Tab = { href: string; label: string; icon: IconName };
  const tabs = ([
    (can(me, "payslips.view_all") || own) && { href: own ? "/payslips" : `/payslips?employee=${e.id}`, label: "Payslips", icon: "payslip" },
    { href: `/schedule?employee=${e.id}`, label: "Schedule", icon: "schedule" },
    { href: `/dtr?employee=${e.id}`, label: "DTR", icon: "dtr" },
    (can(me, "cashadvance.decide") || own) && { href: own ? "/cash-advance" : `/cash-advance?employee=${e.id}`, label: "Cash advance", icon: "cashAdvance" },
    { href: own ? "/daily-report" : `/daily-report?employee=${e.id}`, label: "Daily report", icon: "dailyReport" },
    (hr || own) && { href: own ? "/policies" : `/policies?employee=${e.id}`, label: "Policies", icon: "policies" },
  ] as (Tab | false)[]).filter((t): t is Tab => !!t);
  const shifts = canSchedule ? await prisma.shiftTemplate.findMany({ where: { organizationId: me.organizationId, archivedAt: null }, orderBy: { startTime: "asc" } }) : [];

  const [departments, positions, managers] = canEditEmployee
    ? await Promise.all([
        prisma.department.findMany({ where: { organizationId: me.organizationId, archivedAt: null }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
        prisma.position.findMany({ where: { organizationId: me.organizationId, archivedAt: null }, select: { id: true, title: true, level: true }, orderBy: { title: "asc" } }),
        prisma.employee.findMany({ where: { organizationId: me.organizationId, status: { not: "SEPARATED" }, id: { not: e.id } }, select: { id: true, firstName: true, lastName: true, employeeNo: true }, orderBy: { lastName: "asc" } }),
      ])
    : [[], [], []];

  const [allEmployees, directReports, empMemos] = await Promise.all([
    prisma.employee.findMany({
      where: { organizationId: me.organizationId, status: { not: "SEPARATED" } },
      select: { id: true, firstName: true, lastName: true, managerId: true, position: { select: { title: true } } },
    }),
    prisma.employee.findMany({
      where: { managerId: e.id, organizationId: me.organizationId, status: { not: "SEPARATED" } },
      select: {
        id: true,
        employeeNo: true,
        firstName: true,
        lastName: true,
        position: { select: { title: true } },
        department: { select: { name: true } },
      },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    }),
    prisma.disciplinaryAction.findMany({
      where: { organizationId: me.organizationId, employeeId: e.id },
      include: { issuer: { select: { firstName: true, lastName: true } } },
      orderBy: { createdAt: "desc" },
      take: 12,
    }),
  ]);

  const totalDownlineCount = Math.max(0, descendantIds(allEmployees, e.id).length - 1);

  // Upline management chain
  const uplineChain: { id: string; name: string; title: string | null }[] = [];
  const empMap = new Map(allEmployees.map((x) => [x.id, x]));
  let currMgrId = e.managerId;
  while (currMgrId && empMap.has(currMgrId)) {
    const mgr = empMap.get(currMgrId)!;
    uplineChain.unshift({ id: mgr.id, name: `${mgr.firstName} ${mgr.lastName}`, title: mgr.position?.title ?? null });
    currMgrId = mgr.managerId;
  }

  const bday = birthdayInfo(e.birthDate ? keyOfDbDate(e.birthDate) : null, today);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {me.role.key === ROLES.EMPLOYEE || me.role.key === ROLES.SUBCONTRACTOR ? <Link href="/dashboard" className="text-sm font-medium text-muted hover:text-ink">← Home</Link> : <Link href="/employees" className="text-sm font-medium text-muted hover:text-ink">← All employees</Link>}
      {bday?.isBirthdayToday && (
        <BirthdayGreeting
          firstName={e.firstName}
          organizationName={me.organization.name}
          info={bday}
          variant="card"
          isSelf={own}
        />
      )}
      {via === "id" && (
        <p role="status" className="rounded-xl border border-success/30 bg-success/10 px-4 py-3 text-sm font-medium text-success">
          <Icon name="id" className={ICON_INLINE} /> Opened from the QR code on {e.firstName}&apos;s digital ID. Status: {STATUS_LABEL[e.status]}.
        </p>
      )}
      <div className="flex items-center gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element -- private picture behind a signed-in route */}
        {e.photoKey ? <img src={`/employees/${e.id}/photo?v=${e.photoKey.slice(-8)}`} alt={`Photo of ${e.firstName}`} className="h-20 w-20 shrink-0 rounded-2xl object-cover" /> : <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-line/60 text-muted"><Icon name="employee" className="h-9 w-9" /></span>}
        <div className="min-w-0 flex-1">
      <PageHeader
        title={`${e.firstName} ${e.lastName}`}
        subtitle={`${e.employeeNo} · hired ${fmt(e.hireDate)}`}
        action={<Badge tone={STATUS_TONE[e.status]}>{STATUS_LABEL[e.status]}</Badge>}
      />
        </div>
      </div>

      <nav aria-label={`${e.firstName}'s records`} className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {tabs.map((t) => (
          <Link key={t.label} href={t.href} className="flex shrink-0 items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 py-2 text-sm font-semibold shadow-sm transition hover:border-brand hover:text-brand">
            <Icon name={t.icon} className="h-4 w-4" />{t.label}
          </Link>
        ))}
      </nav>

      {ojt && (
        <Card>
          <h2 className="mb-1 font-semibold">OJT hours <Badge>OJT</Badge></h2>
          <p className="text-sm text-muted">Productive hours from the DTR since {fmt(e.hireDate)}.</p>
          <p className="mt-2 text-sm"><span className="text-2xl font-bold">{(ojtMinutes / 60).toFixed(1)}</span> of {ojt.ojtGoalHours} hours · {Math.max(0, ojt.ojtGoalHours! - ojtMinutes / 60).toFixed(1)} h left</p>
          <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={ojtPct(ojtMinutes, ojt.ojtGoalHours!)} aria-label="OJT hours completed" className="mt-2 h-2.5 overflow-hidden rounded-full bg-line">
            <div className="h-full rounded-full bg-brand" style={{ width: `${ojtPct(ojtMinutes, ojt.ojtGoalHours!)}%` }} />
          </div>
        </Card>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <h2 className="mb-3 font-semibold">Details</h2>
          <dl className="space-y-2 text-sm">
            {[
              ["Position", e.position ? `${e.position.title} (${LEVEL_LABEL[e.position.level]})` : "Not set"],
              ["Department", e.department?.name ?? "Not set"],
              ["Supervisor", e.manager ? `${e.manager.firstName} ${e.manager.lastName}` : "None"],
              ["Residential Address", e.address ?? "Not set"],
              ["Birthday", bday ? `🎂 ${bday.formattedBirthday} (${bday.age} yrs)${bday.isBirthdayToday ? " · Today!" : ""}` : "Not set"],
              ["Zodiac Sign", bday ? `${bday.zodiac.symbol} ${bday.zodiac.name} (${bday.zodiac.element})` : "Not set"],
              ["Year of", bday ? `${bday.chineseZodiac.emoji} ${bday.chineseZodiac.label} (${bday.chineseZodiac.fullTitle})` : "Not set"],
              ["Email", e.email ?? "Not set"],
              ["Phone", e.phone ?? "Not set"],
              ["Sign-in", e.user ? `${e.user.username ? `${e.user.username} · ` : ""}${e.user.email} · ${e.user.role.name}` : "No sign-in"],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4">
                <dt className="text-muted">{k}</dt>
                <dd className="text-right font-medium">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link href={`/dtr?employee=${e.id}`} className={buttonClass}>View DTR</Link>
            <Link href={`/schedule?employee=${e.id}`} className="rounded-lg border border-line px-4 py-2.5 font-semibold transition hover:bg-bg">View schedule</Link>
            {can(me, "location.track") && (
              <Link href={`/location?employee=${e.id}`} className="rounded-lg border border-line px-4 py-2.5 font-semibold transition hover:border-brand hover:text-brand">
                <Icon name="location" className={ICON_INLINE} /> Live GPS
              </Link>
            )}
            {canContract && <Link href={`/contracts?employee=${e.id}`} className="rounded-lg border border-line px-4 py-2.5 font-semibold transition hover:border-brand hover:text-brand"><Icon name="contract" className={ICON_INLINE} /> Contract</Link>}
          </div>
        </Card>

        <Card>
          <h2 className="mb-3 font-semibold">Employment history</h2>
          <ol className="space-y-3 border-l border-line pl-4">
            {e.history.map((h) => (
              <li key={h.id} className="relative text-sm">
                <span className="absolute left-[-1.4rem] top-1.5 h-2.5 w-2.5 rounded-full bg-brand" aria-hidden />
                <p className="font-medium">{CHANGE_LABEL[h.change]} <span className="font-normal text-muted">· {fmt(h.effectiveFrom)}</span></p>
                <p className="text-muted">
                  {h.change === "STATUS"
                    ? STATUS_LABEL[h.status ?? "ACTIVE"]
                    : [h.positionTitle, h.departmentName, h.managerName && `reports to ${h.managerName}`].filter(Boolean).join(" · ") || "No assignment"}
                </p>
                {h.note && <p className="text-muted">“{h.note}”</p>}
              </li>
            ))}
          </ol>
          <p className="mt-3 text-xs text-muted">History is never overwritten.</p>
        </Card>
      </div>

      {/* Memos, Coaching & Progressive Disciplinary History */}
      {(() => {
        const activeDisciplineCount = empMemos.filter((m) => {
          const env = decodeMemoEnvelope(m.description, m.title, m.proposedSanction);
          return m.status !== "REJECTED_BY_UPLINE" && (env.docType === "NTE_SHOW_CAUSE" || env.docType === "NOTICE_OF_DECISION");
        }).length;
        const empStanding = getDisciplinaryStage(activeDisciplineCount);
        return (
          <Card className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
              <div>
                <h2 className="font-semibold text-ink">Memos, Coaching &amp; Disciplinary Record</h2>
                <p className="text-xs text-muted">
                  Coaching memos, Notices to Explain (NTE), Notices of Decision, and R.A. 8792 signed acknowledgments.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={empStanding.tone}>{empStanding.label}</Badge>
                <Link href="/profile?tab=memos" className="rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-brand hover:text-brand">
                  Manage / Issue Memo →
                </Link>
              </div>
            </div>
            {empMemos.length === 0 ? (
              <p className="text-xs text-muted">Clean record — no memos, coaching logs, or disciplinary actions filed.</p>
            ) : (
              <ul className="divide-y divide-line/60 text-xs">
                {empMemos.map((m) => {
                  const env = decodeMemoEnvelope(m.description, m.title, m.proposedSanction);
                  const resp = decodeRecipientResponse(m.employeeExplanation);
                  const dec = decodeDecisionEnvelope(m.uplineNotes);
                  const tMeta = MEMO_TYPE_META[env.docType];
                  const sMeta = DISCIPLINARY_STATUS_LABEL[m.status];
                  return (
                    <li key={m.id} className="py-2.5 flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge tone={tMeta.badgeTone}>{tMeta.shortLabel}</Badge>
                          <Badge tone={sMeta.tone}>{sMeta.label}</Badge>
                          {resp?.recipientSignature && <Badge tone="success">✓ Legally Signed</Badge>}
                          <span className="font-mono text-[10px] text-muted">{env.referenceNo}</span>
                        </div>
                        <p className="font-semibold text-ink">{m.title}</p>
                        <p className="text-muted">
                          {m.incidentDate} · Issued by {m.issuer.firstName} {m.issuer.lastName} · {dec?.finalSanctionLabel || m.proposedSanction}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        );
      })()}

      {/* Reporting Chain & Downline Structure */}
      <Card className="space-y-4">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold text-ink flex items-center gap-2">
              <span className="text-lg" aria-hidden>👥</span> Reporting Chain & Downline Hierarchy
            </h2>
            <div className="flex items-center gap-2">
              <Badge tone={directReports.length > 0 ? "brand" : "neutral"}>
                {directReports.length} Direct Report{directReports.length === 1 ? "" : "s"}
              </Badge>
              {totalDownlineCount > 0 && (
                <Badge tone="success">
                  {totalDownlineCount} Total in Downline
                </Badge>
              )}
            </div>
          </div>
          <p className="text-xs text-muted mt-1">
            Upline managers have visibility into employee records, attendance, and activity throughout the reporting tree.
          </p>
        </div>

        {/* Upline Chain */}
        <div className="rounded-xl border border-line bg-surface/50 p-3 text-xs">
          <p className="font-semibold text-muted uppercase tracking-wider text-[10px] mb-1.5">
            ⬆️ Management Chain (Upline Supervisors)
          </p>
          {uplineChain.length === 0 ? (
            <p className="text-muted italic">Top of organizational hierarchy (No upline supervisor).</p>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5 font-medium">
              {uplineChain.map((mgr) => (
                <span key={mgr.id} className="flex items-center gap-1.5">
                  <Link href={`/employees/${mgr.id}`} className="text-brand hover:underline">
                    {mgr.name}
                  </Link>
                  {mgr.title && <span className="text-muted text-[11px]">({mgr.title})</span>}
                  <span className="text-muted">→</span>
                </span>
              ))}
              <span className="font-bold text-ink">{e.firstName} {e.lastName} (Current)</span>
            </div>
          )}
        </div>

        {/* Downline Subordinates */}
        <div className="space-y-2">
          <p className="font-semibold text-muted uppercase tracking-wider text-[10px]">
            ⬇️ Direct Reports & Downline Subordinates
          </p>
          {directReports.length === 0 ? (
            <p className="text-xs text-muted italic py-1">No direct reports. (Individual contributor)</p>
          ) : (
            <ul className="divide-y divide-line rounded-xl border border-line">
              {directReports.map((r) => {
                const subDownline = Math.max(0, descendantIds(allEmployees, r.id).length - 1);
                return (
                  <li key={r.id} className="flex items-center justify-between p-3 text-sm hover:bg-bg/50 transition">
                    <div>
                      <Link href={`/employees/${r.id}`} className="font-medium text-ink hover:text-brand hover:underline">
                        {r.firstName} {r.lastName}
                      </Link>
                      <span className="ml-2 text-xs font-mono text-muted">{r.employeeNo}</span>
                      <p className="text-xs text-muted">
                        {r.position?.title ?? "No position"}{r.department ? ` · ${r.department.name}` : ""}
                        {subDownline > 0 && <span className="ml-2 font-semibold text-brand">({subDownline} downlines below)</span>}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Link href={`/dtr?employee=${r.id}`} className="rounded-lg border border-line bg-surface px-2.5 py-1 text-xs font-medium text-muted hover:border-brand hover:text-brand">
                        View DTR
                      </Link>
                      <Link href={`/employees/${r.id}`} className="rounded-lg border border-line bg-surface px-2.5 py-1 text-xs font-medium text-muted hover:border-brand hover:text-brand">
                        Profile
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </Card>

      <Card>
        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Work schedule {e.flexible && <Badge tone="brand">Flexible</Badge>}</h2>
          {canEditEmployee && (
            <form action={setFlexible.bind(null, e.id, !e.flexible)}>
              <button className="rounded-lg border border-line px-3 py-1.5 text-sm font-medium transition hover:bg-bg active:scale-95">{e.flexible ? "Switch to fixed shift" : "Make flexible"}</button>
            </form>
          )}
        </div>
        {e.flexible ? (
          <p className="text-sm">Own start time and days off. At least <span className="font-semibold">8 hours</span> on each working day (less is undertime) and at least <span className="font-semibold">1 day off a week</span> (a 7th day in a row is flagged on the DTR).</p>
        ) : currentReg ? (
          <p className="text-sm">
            <span className="font-medium">{currentReg.shift.name}</span> ({currentReg.shift.startTime}–{currentReg.shift.endTime}) · {describeDays(currentReg.workDays)}
          </p>
        ) : (
          <p className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-sm text-warning">
            No regular schedule yet. Late, undertime and overtime cannot be measured until one is set.
          </p>
        )}
        {regulars.length > 1 && (
          <ul className="mt-3 space-y-1 text-sm text-muted">
            {regulars.map((r) => (
              <li key={r.id}>From {fmt(r.effectiveFrom)}: {r.shift.name} · {describeDays(r.workDays)}</li>
            ))}
          </ul>
        )}
        {canSchedule && !e.flexible && (
          <details className="mt-4">
            <summary className="cursor-pointer text-sm font-semibold text-brand">{currentReg ? "Change regular schedule" : "Set regular schedule"}</summary>
            <div className="mt-3">
              <RegularScheduleForm
                people={[]}
                fixedPerson={e.id}
                from={today}
                shifts={shifts.map((s) => ({ id: s.id, label: `${s.name} (${s.startTime}–${s.endTime})` }))}
                defaultShift={currentReg?.shift.id}
                defaultDays={currentReg?.workDays}
              />
            </div>
          </details>
        )}
      </Card>

      {f201 && (
        <Card className="space-y-3">
          <h2 className="font-semibold">201 file</h2>
          <File201 employeeId={e.id} items={f201} mandatory={own && !canDocs} />
        </Card>
      )}

      {pledge && (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
            <div className="flex items-center gap-2">
              <span className="text-xl" aria-hidden>🏛️</span>
              <div>
                <h2 className="text-base font-bold text-ink">Recorded Corporate Commitment & Binding Covenant</h2>
                <p className="text-xs text-muted">
                  Official employee covenant sworn under oath upon application and permanently bound to their personnel record.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {pledgeBand && <Badge tone={pledgeBand.tone}>{pledgeBand.label}</Badge>}
              <Badge tone="brand">
                {pledge.oathAt
                  ? `Sworn ${formatDay(dayKey(pledge.oathAt, settings.timezone), { month: "short", day: "numeric", year: "numeric" })}`
                  : "Recorded Under Oath"}
              </Badge>
            </div>
          </div>
          <p className="text-xs text-muted leading-relaxed">
            These answers are NOT just historical test results—they constitute this employee&apos;s sworn commitments to the corporation throughout their employment. Supervisors and HR consult this record to evaluate alignment with stated pledges regarding loyalty, honesty when unobserved, confidentiality, emotional restraint, and enterprise protection.
          </p>
          <details className="rounded-xl border border-line p-3" open={!own}>
            <summary className="cursor-pointer text-xs font-semibold text-ink">
              Review {pledgeRows.length} Recorded Operational Commitments
            </summary>
            <ol className="mt-3 divide-y divide-line/60 text-xs">
              {pledgeRows.map((r) => (
                <li key={r.n} className="py-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-medium text-ink">
                      {r.n}. {r.question}
                    </p>
                    {r.trait && <Badge tone="neutral">{r.trait}</Badge>}
                  </div>
                  <div className="mt-1.5 rounded-lg bg-surface/70 border border-line/50 p-2.5">
                    <p className="text-[11px] font-semibold text-brand uppercase tracking-wider">Sworn Employee Commitment:</p>
                    <p className="mt-0.5 text-xs font-medium text-ink">{r.chosen ?? "Not answered"}</p>
                  </div>
                </li>
              ))}
            </ol>
          </details>
        </Card>
      )}

      {!canPay && own && breakdown && (
        <Card className="space-y-3">
          <h2 className="font-semibold">My pay</h2>
          <PayBreakdown b={breakdown} daysPerYear={settings.daysPerYear} hoursPerDay={settings.hoursPerDay} isAdmin={false} today={today} />
        </Card>
      )}

      {onboarding.length > 0 && <ChecklistCard title="Onboarding checklist" items={onboarding} />}
      {offboarding.length > 0 && <ChecklistCard title="Offboarding checklist" items={offboarding} />}

      {canPay && (
        <Card className="space-y-4">
          <div>
            <h2 className="font-semibold">Pay</h2>
            <p className="text-xs text-muted">Visible to HR and the employee only. Rates are never overwritten: a change starts on its date and the old one stays.</p>
          </div>
          {currentComp ? (
            <div className="space-y-4 text-sm">
              <p><span className="text-lg font-bold">{formatMoney(currentComp.rateCents)}</span> {PAY_TYPE[currentComp.payType]}</p>
              {breakdown && <PayBreakdown b={breakdown} daysPerYear={settings.daysPerYear} hoursPerDay={settings.hoursPerDay} isAdmin={true} today={today} />}
            </div>
          ) : (
            <p className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-sm text-warning">No pay rate yet. This person is skipped when payroll is calculated.</p>
          )}
          {comps.length > 1 && (
            <ul className="space-y-1 text-sm text-muted">
              {comps.map((c) => <li key={c.id}>From {fmt(c.effectiveFrom)}: {formatMoney(c.rateCents)} {PAY_TYPE[c.payType]}{c.note ? ` (${c.note})` : ""}</li>)}
            </ul>
          )}
          <details>
            <summary className="cursor-pointer text-sm font-semibold text-brand">{currentComp ? "Change pay rate" : "Set pay rate"}</summary>
            <div className="mt-3"><CompensationForm employeeId={e.id} today={today} /></div>
          </details>
          <div className="border-t border-line pt-4">
            <h3 className="mb-2 text-sm font-semibold">Allowances and deductions</h3>
            {assignedComps.length === 0 ? <p className="text-sm text-muted">None assigned.</p> : (
              <ul className="mb-3 divide-y divide-line rounded-xl border border-line">
                {assignedComps.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                    <span><span className="font-medium">{a.component.name}</span> · {a.component.kind === "EARNING" ? "adds" : "takes"} {a.component.calc === "FIXED" ? formatMoney(a.valueOverride ?? a.component.value) : `${formatPercent(a.valueOverride ?? a.component.value)} of basic`}</span>
                    <RemoveComponentButton employeeId={e.id} componentId={a.componentId} name={a.component.name} />
                  </li>
                ))}
              </ul>
            )}
            {allComps.length > 0 ? (
              <AssignComponentForm employeeId={e.id} items={allComps.map((c) => ({ id: c.id, label: `${c.name} (${c.kind === "EARNING" ? "adds" : "takes"})` }))} />
            ) : (
              <p className="text-sm text-muted">Create pay items first in Payroll → Pay setup.</p>
            )}
          </div>
        </Card>
      )}

      {canPay && (
        <Card className="space-y-4">
          <div>
            <h2 className="font-semibold">Tax and contributions</h2>
            <p className="text-xs text-muted">Visible to HR only. Used when payroll runs on the Philippine rules.</p>
          </div>
          {taxNow ? (
            <p className="text-sm">
              {taxNow.sector === "GOVERNMENT" ? "Government employee (GSIS)" : "Private employee (SSS)"} · {WAGE_BASIS_LABEL[taxNow.wageBasis]}
              {taxNow.mwe ? " · minimum wage earner" : ""}{taxNow.withholdingApplies ? "" : " · no withholding tax"}
              {!taxNow.socialCovered || !taxNow.philhealthCovered || !taxNow.pagibigCovered ? ` · not covered by ${[!taxNow.socialCovered && (taxNow.sector === "GOVERNMENT" ? "GSIS" : "SSS"), !taxNow.philhealthCovered && "PhilHealth", !taxNow.pagibigCovered && "Pag-IBIG"].filter(Boolean).join(", ")}` : ""}
            </p>
          ) : (
            <p className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-sm text-warning">No tax profile yet. Payroll treats this person as a private employee, not a minimum wage earner, with every contribution applying.</p>
          )}
          {profiles.length > 1 && (
            <ul className="space-y-1 text-sm text-muted">
              {profiles.map((p) => <li key={p.id}>From {fmt(p.effectiveFrom)}: {p.sector === "GOVERNMENT" ? "Government" : "Private"}, {p.wageBasis.replace("_", " ").toLowerCase()}{p.mwe ? ", minimum wage earner" : ""}</li>)}
            </ul>
          )}
          {ytd && (ytd._sum.grossCents ?? 0) > 0 && (
            <p className="text-sm text-muted">This year, finalized payrolls: gross {formatMoney(ytd._sum.grossCents ?? 0)} · taxable {formatMoney(ytd._sum.taxableCents ?? 0)} · tax withheld {formatMoney(ytd._sum.taxWithheldCents ?? 0)} · 13th month and benefits kept exempt {formatMoney(ytd._sum.benefitsExemptCents ?? 0)} of the yearly limit.</p>
          )}
          <details>
            <summary className="cursor-pointer text-sm font-semibold text-brand">{taxNow ? "Change tax profile" : "Set tax profile"}</summary>
            <div className="mt-3">
              <TaxProfileForm
                employeeId={e.id}
                today={today}
                hint={basisHint}
                current={{
                  sector: taxNow?.sector ?? "PRIVATE", mwe: taxNow?.mwe ?? false, wageBasis: taxNow?.wageBasis ?? basisHint, customFactor: taxNow?.customFactor ?? null, wageRegion: taxNow?.wageRegion ?? "",
                  socialCovered: taxNow?.socialCovered ?? true, philhealthCovered: taxNow?.philhealthCovered ?? true, pagibigCovered: taxNow?.pagibigCovered ?? true, withholdingApplies: taxNow?.withholdingApplies ?? true,
                  tin: taxNow?.tin ?? "", sssNo: taxNow?.sssNo ?? "", philhealthNo: taxNow?.philhealthNo ?? "", pagibigNo: taxNow?.pagibigNo ?? "", gsisNo: taxNow?.gsisNo ?? "",
                }}
              />
            </div>
          </details>
          <div className="border-t border-line pt-4">
            <h3 className="mb-2 text-sm font-semibold">Earlier employer this year</h3>
            {previous.length === 0 ? <p className="mb-2 text-sm text-muted">None. Add one if this person worked elsewhere earlier in the year, so the year-end tax adjustment counts it.</p> : (
              <ul className="mb-3 divide-y divide-line rounded-xl border border-line">
                {previous.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
                    <span><span className="font-medium">{p.employerName}</span> · {p.year} · taxable {formatMoney(p.taxableCents)} · tax withheld {formatMoney(p.taxWithheldCents)}</span>
                    <RemovePreviousButton employeeId={e.id} rowId={p.id} label={p.employerName} />
                  </li>
                ))}
              </ul>
            )}
            <details>
              <summary className="cursor-pointer text-sm font-semibold text-brand">Add earlier employment</summary>
              <div className="mt-3"><PreviousEmploymentForm employeeId={e.id} year={year} /></div>
            </details>
          </div>
        </Card>
      )}

      {can(me, "access.manage") && e.userId && e.userId !== me.id && (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold">Access</h2>
              <p className="text-sm text-muted">Role, and exactly what this account can open and do. Suggested role follows the position.</p>
            </div>
            <Link href={`/admin/users/${e.userId}/access`} className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white transition active:scale-95">Manage access</Link>
          </div>
        </Card>
      )}

      {canEditEmployee && (
        <Card>
          <h2 className="mb-4 font-semibold">Edit details and sign-in</h2>
          <EditDetailsForm
            employeeId={e.id}
            hasLogin={!!e.user}
            current={{ firstName: e.firstName, lastName: e.lastName, email: e.user?.email ?? e.email ?? "", phone: e.phone ?? "", address: e.address ?? "", birthDate: e.birthDate ? keyOfDbDate(e.birthDate) : "", hireDate: keyOfDbDate(e.hireDate), username: e.user?.username ?? "" }}
          />
        </Card>
      )}

      {canEditEmployee && (
        <Card>
          <h2 className="mb-4 font-semibold">Change assignment or status</h2>
          <AssignmentForm
            employeeId={e.id}
            departments={departments.map((d) => ({ id: d.id, label: d.name }))}
            positions={positions.map((p) => ({ id: p.id, label: `${p.title} (${LEVEL_LABEL[p.level]})` }))}
            managers={managers.map((m) => ({ id: m.id, label: `${m.firstName} ${m.lastName} · ${m.employeeNo}` }))}
            statuses={Object.entries(STATUS_LABEL).map(([id, label]) => ({ id, label }))}
            current={{ departmentId: e.departmentId ?? "", positionId: e.positionId ?? "", managerId: e.managerId ?? "", status: e.status }}
          />
        </Card>
      )}
      {canRemove && !own && (
        <Card className="border-danger/40">
          <h2 className="mb-3 font-semibold">Make inactive or delete</h2>
          <DeleteEmployeeForm employeeId={e.id} employeeNo={e.employeeNo} name={`${e.firstName} ${e.lastName}`} superAdmin={me.role.key === ROLES.SUPER_ADMIN} status={e.status} />
        </Card>
      )}
    </div>
  );
}
