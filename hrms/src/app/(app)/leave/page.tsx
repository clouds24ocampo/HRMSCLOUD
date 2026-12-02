import { can } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { getMyEmployee } from "@/lib/employees";
import { getOrgSettings } from "@/lib/settings";
import Link from "next/link";
import { notFound } from "next/navigation";
import { canViewEmployee, visibleEmployeeIds } from "@/lib/scope";
import { LEAVE_STATUS } from "@/lib/leave";
import { ROLES } from "@/lib/roles";
import { dayKey, formatDay, keyOfDbDate } from "@/lib/time";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";
import {
ApplyCreditForm,
CancelButton,
ConfigurePolicyForm,
DecideCreditGrantForm,
DecideForm,
DoleLegalGuide,
RequestLeaveForm,
SeedDoleLeavesButton,
} from "./LeaveForms";
import {
calculateTenure,
getEmployeeLeaveCards,
} from "@/lib/leave-engine";

const range = (a: Date, b: Date) => {
  const f = (d: Date) => formatDay(keyOfDbDate(d), { month: "short", day: "numeric" });
  return a.getTime() === b.getTime() ? f(a) : `${f(a)} – ${f(b)}`;
};

export default async function LeavePage({
  searchParams,
}: {
  searchParams: Promise<{ employee?: string }>;
}) {
  const me = await requireUser("/leave");
  const sp = await searchParams;
  const settings = await getOrgSettings(me.organizationId);
  const emp = await getMyEmployee(me, settings.timezone);
  const today = dayKey(new Date(), settings.timezone);
  const yearStr = today.slice(0, 4);
  const year = parseInt(yearStr, 10);

  // Opened from someone's profile
  if (sp.employee && sp.employee !== emp.id)
    return <PersonLeave me={me} meId={emp.id} employeeId={sp.employee} year={yearStr} />;

  const approver = can(me, "team.manage") || can(me, "leave.approve_all");
  const hrUser = can(me, "leave.manage_policy");

  // Load employee contract, tenure, leave cards, requests and approver queues
  const [empRecord, leaveCards, mine, queue, creditGrantQueue, rawTypes] =
    await Promise.all([
      prisma.employee.findUnique({
        where: { id: emp.id },
        include: { contracts: { take: 1, orderBy: { createdAt: "desc" } } },
      }),
      getEmployeeLeaveCards(me.organizationId, emp.id, year),
      prisma.leaveRequest.findMany({
        where: { employeeId: emp.id, organizationId: me.organizationId },
        include: { leaveType: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
      approver ? loadQueue(me, emp.id) : Promise.resolve([]),
      approver ? loadCreditQueue(me, emp.id) : Promise.resolve([]),
      prisma.leaveType.findMany({
        where: { organizationId: me.organizationId, archivedAt: null },
        orderBy: { name: "asc" },
      }),
    ]);

  const contractType = empRecord?.contracts[0]?.templateKey ?? "REGULAR";
  const tenure = calculateTenure(emp.hireDate, today);

  const formTypes = leaveCards.map((c) => ({
    id: c.leaveTypeId,
    code: c.code,
    name: c.name,
    label: `${c.name} (${c.availableDays}d available)`,
    paid: c.paid,
    availableDays: c.availableDays,
    entitledDays: c.entitledDays,
    isZero: c.isZero,
    creditMode: c.evaluation.creditMode,
    pendingCreditApproval: c.pendingCreditApproval,
    status: c.evaluation.status,
    reason: c.evaluation.reason,
    unlockDate: c.evaluation.unlockDate,
    legalBasis: c.evaluation.legalBasis,
    governingLaw: c.evaluation.governingLaw,
    documentRequirements: c.evaluation.documentRequirements,
    processToAcquire: c.evaluation.processToAcquire,
    requiresRegular: c.evaluation.requiresRegular,
  }));

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageHeader
          title="Leave & Statutory Entitlements"
          subtitle={`Employee: ${emp.firstName} ${emp.lastName} · Hire date: ${formatDay(keyOfDbDate(emp.hireDate), { month: "short", day: "numeric", year: "numeric" })} · Tenure: ${tenure.years > 0 ? `${tenure.years} yr ` : ""}${tenure.months % 12} mo (${tenure.days} days) · Contract: ${contractType}`}
        />
        {hrUser && (
          <div className="flex items-center gap-2">
            <SeedDoleLeavesButton />
          </div>
        )}
      </div>

      {/* DOLE & NLRC Statutory Guide (Collapsible) */}
      <DoleLegalGuide />

      {/* Approver Queues */}
      {approver && (
        <div className="space-y-4">
          {/* Queue 1: Pending Leave Date Requests */}
          <Card>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-ink">
                Pending Leave Requests Waiting for Approval{" "}
                {queue.length > 0 && <Badge tone="warning">{queue.length}</Badge>}
              </h2>
            </div>
            {queue.length === 0 ? (
              <p className="mt-2 text-sm text-muted">
                No leave requests waiting for your decision. New requests from your team appear here.
              </p>
            ) : (
              <ul className="mt-3 space-y-3">
                {queue.map((r) => (
                  <li key={r.id} className="rounded-xl border border-line p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold text-ink">
                        {r.employee.firstName} {r.employee.lastName}{" "}
                        <span className="text-sm font-normal text-muted">
                          · {r.leaveType.name}
                        </span>
                      </p>
                      <Badge tone="warning">Pending Supervisor Review</Badge>
                    </div>
                    <p className="mt-1 text-sm text-muted">
                      {range(r.startDate, r.endDate)} · {r.days} day{r.days === 1 ? "" : "s"}
                      {r.statutoryBasis && (
                        <span className="ml-2 font-medium text-ink">
                          · Statutory Basis: {r.statutoryBasis}
                        </span>
                      )}
                    </p>
                    <p className="mt-1.5 text-sm">“{r.reason}”</p>
                    {r.documentUrl && (
                      <p className="mt-1 text-xs text-muted">
                        📎 Attached Document: {r.documentUrl}
                      </p>
                    )}
                    <DecideForm id={r.id} />
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {/* Queue 2: Pending Leave Credit Approvals (Option: For Approval) */}
          <Card>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-ink">
                Pending Leave Credit Entitlement Applications (For Approval Mode){" "}
                {creditGrantQueue.length > 0 && (
                  <Badge tone="brand">{creditGrantQueue.length}</Badge>
                )}
              </h2>
            </div>
            {creditGrantQueue.length === 0 ? (
              <p className="mt-2 text-sm text-muted">
                No leave credit applications waiting for HR verification. Employees requesting credit for documentary leaves appear here.
              </p>
            ) : (
              <ul className="mt-3 space-y-3">
                {creditGrantQueue.map((g) => (
                  <li key={g.id} className="rounded-xl border border-line p-4 bg-surface">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold text-ink">
                        {g.employee.firstName} {g.employee.lastName}{" "}
                        <span className="text-sm font-normal text-muted">
                          · Applying for {g.days} days of {g.leaveType.name}
                        </span>
                      </p>
                      <Badge tone="brand">Awaiting HR Document Validation</Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      Qualification: {g.qualification ?? "Standard tenure evaluation"} · Basis: {g.legalBasis ?? "Philippine Labor Law"}
                    </p>
                    {g.notes && (
                      <p className="mt-1.5 rounded-lg bg-bg p-2 text-xs text-ink font-mono">
                        Employee Submission: “{g.notes}”
                      </p>
                    )}
                    <DecideCreditGrantForm grantId={g.id} />
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      {/* Main Grid: Balances + Request Form */}
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-6">
          {/* Statutory Leave Balances Grid (Starts at ZERO until Entitled) */}
          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <h2 className="text-base font-semibold text-ink">
                My Statutory & Company Leave Balances ({year})
              </h2>
              <span className="text-xs text-muted">
                Rules: Starts at 0 · Unlocks upon legal tenure or approval
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {leaveCards.map((c) => (
                <div
                  key={c.leaveTypeId}
                  className={`rounded-2xl border p-4 shadow-sm transition flex flex-col justify-between ${
                    c.isZero
                      ? "border-warning/30 bg-warning/5"
                      : "border-line bg-surface"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <p className="text-sm font-semibold text-ink truncate">
                        {c.name}
                      </p>
                      <Badge
                        tone={c.evaluation.creditMode === "AUTOMATIC" ? "brand" : "neutral"}
                      >
                        {c.evaluation.creditMode === "AUTOMATIC" ? "Auto" : "Approval"}
                      </Badge>
                    </div>

                    {/* Prominent Available Balance */}
                    <div className="mt-2 flex items-baseline gap-1.5">
                      <span
                        className={`text-3xl font-extrabold tabular-nums ${
                          c.isZero ? "text-warning" : "text-ink"
                        }`}
                      >
                        {c.availableDays}
                      </span>
                      <span className="text-xs font-medium text-muted">
                        of {c.entitledDays} days entitled
                      </span>
                    </div>

                    {/* Status & Tenure Explanation */}
                    <p className="mt-2 text-xs text-muted leading-tight">
                      {c.evaluation.reason}
                    </p>
                  </div>

                  {/* Footer Info / Apply Action */}
                  <div className="mt-3 border-t border-line/60 pt-2 text-[11px] text-muted">
                    {c.isZero ? (
                      <div>
                        {c.evaluation.unlockDate && (
                          <span className="font-semibold text-warning">
                            ⏳ Unlocks: {c.evaluation.unlockDate}
                          </span>
                        )}
                        {c.evaluation.creditMode === "FOR_APPROVAL" && (
                          <div className="mt-1">
                            {c.pendingCreditApproval ? (
                              <span className="font-semibold text-brand">
                                ⏳ Credit application pending HR review
                              </span>
                            ) : (
                              <details className="mt-1 cursor-pointer">
                                <summary className="font-semibold text-brand hover:underline">
                                  + Apply for Leave Credit Proof
                                </summary>
                                <div className="mt-2">
                                  <ApplyCreditForm
                                    leaveTypeId={c.leaveTypeId}
                                    name={c.name}
                                    documentReq={c.evaluation.documentRequirements}
                                  />
                                </div>
                              </details>
                            )}
                          </div>
                        )}
                      </div>
                    ) : (
                      <span className="text-success font-medium">
                        ✓ {c.usedDays} days used · {c.pendingRequestDays} pending
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* My Requests History */}
          <Card className="p-0">
            <h2 className="px-5 pt-5 text-base font-semibold text-ink">
              My Leave Request History
            </h2>
            {mine.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  title="No leave requests filed"
                  hint="File a request using the form on the right once you have available leave balance."
                />
              </div>
            ) : (
              <ul className="mt-3 divide-y divide-line">
                {mine.map((r) => {
                  const s = LEAVE_STATUS[r.status];
                  return (
                    <li
                      key={r.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-ink">
                          {r.leaveType.name}{" "}
                          <span className="text-xs font-normal text-muted">
                            · {range(r.startDate, r.endDate)} · {r.days} day{r.days === 1 ? "" : "s"}
                          </span>
                        </p>
                        <p className="truncate text-xs text-muted">
                          “{r.reason}”
                          {r.decisionNote ? ` — Note: ${r.decisionNote}` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge tone={s.tone}>{s.label}</Badge>
                        {r.status === "PENDING" && <CancelButton id={r.id} />}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          {/* HR Administration Card for Policy Controls */}
          {hrUser && (
            <Card className="space-y-4">
              <div>
                <h3 className="text-base font-semibold text-ink">
                  ⚙️ HR Leave Policy & Credit Mode Configuration
                </h3>
                <p className="text-xs text-muted">
                  Configure whether leave credits are unlocked automatically by the engine upon tenure milestone, or require HR document verification and credit approval.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {rawTypes.map((t) => (
                  <ConfigurePolicyForm
                    key={t.id}
                    leaveTypeId={t.id}
                    name={t.name}
                    creditMode={
                      (t.creditMode as "AUTOMATIC" | "FOR_APPROVAL") ?? "AUTOMATIC"
                    }
                    requiresRegular={t.requiresRegular}
                    minMonthsTenure={t.minMonthsTenure}
                  />
                ))}
              </div>
            </Card>
          )}
        </div>

        {/* Right Pane: Leave Request Form */}
        <Card className="h-fit space-y-3">
          <div>
            <h2 className="text-base font-semibold text-ink">Request Leave</h2>
            <p className="text-xs text-muted">
              Select an entitled leave type with active balance.
            </p>
          </div>
          {formTypes.length === 0 ? (
            <p className="text-sm text-muted">HR has not set up leave types yet.</p>
          ) : (
            <RequestLeaveForm today={today} types={formTypes} />
          )}
        </Card>
      </div>
    </div>
  );
}

async function loadQueue(
  me: Awaited<ReturnType<typeof requireUser>>,
  myEmployeeId: string,
) {
  const ids = await visibleEmployeeIds(me, myEmployeeId);
  return prisma.leaveRequest.findMany({
    where: {
      organizationId: me.organizationId,
      status: "PENDING",
      ...(ids ? { employeeId: { in: ids } } : {}),
      ...(me.role.key === ROLES.SUPER_ADMIN
        ? {}
        : {
            employeeId: {
              ...(ids
                ? { in: ids.filter((i) => i !== myEmployeeId) }
                : { not: myEmployeeId }),
            },
          }),
    },
    include: {
      employee: { select: { firstName: true, lastName: true } },
      leaveType: { select: { name: true } },
    },
    orderBy: { startDate: "asc" },
    take: 100,
  });
}

async function loadCreditQueue(
  me: Awaited<ReturnType<typeof requireUser>>,
  myEmployeeId: string,
) {
  const ids = await visibleEmployeeIds(me, myEmployeeId);
  return prisma.leaveCreditGrant.findMany({
    where: {
      organizationId: me.organizationId,
      status: "PENDING_APPROVAL",
      ...(ids ? { employeeId: { in: ids } } : {}),
    },
    include: {
      employee: { select: { firstName: true, lastName: true } },
      leaveType: { select: { name: true } },
    },
    orderBy: { createdAt: "asc" },
    take: 100,
  });
}

async function PersonLeave({
  me,
  meId,
  employeeId,
  year,
}: {
  me: Awaited<ReturnType<typeof requireUser>>;
  meId: string;
  employeeId: string;
  year: string;
}) {
  if (!(await canViewEmployee(me, meId, employeeId))) notFound();
  const [person, leaveCards, requests] = await Promise.all([
    prisma.employee.findFirst({
      where: { id: employeeId, organizationId: me.organizationId },
      select: { id: true, firstName: true, lastName: true, hireDate: true },
    }),
    getEmployeeLeaveCards(me.organizationId, employeeId, parseInt(year, 10)),
    prisma.leaveRequest.findMany({
      where: { employeeId, organizationId: me.organizationId },
      include: { leaveType: { select: { name: true } } },
      orderBy: { startDate: "desc" },
      take: 100,
    }),
  ]);
  if (!person) notFound();

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link
        href={`/employees/${person.id}`}
        className="text-sm font-medium text-muted hover:text-ink"
      >
        ← {person.firstName} {person.lastName}
      </Link>
      <PageHeader
        title={`Leave of ${person.firstName} ${person.lastName}`}
        subtitle={`Balances for ${year} and full request history under DOLE & company rules.`}
      />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {leaveCards.map((c) => (
          <Card key={c.leaveTypeId}>
            <p className="text-xs text-muted">{c.name}</p>
            <p className="mt-1 text-2xl font-bold">
              {c.availableDays}{" "}
              <span className="text-xs font-normal text-muted">
                of {c.entitledDays} entitled
              </span>
            </p>
            <p className="mt-1 text-[11px] text-muted">{c.evaluation.reason}</p>
          </Card>
        ))}
      </div>
      <Card className="p-0">
        {requests.length === 0 ? (
          <div className="p-5">
            <EmptyState title="No leave requests" />
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {requests.map((r) => (
              <li
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm"
              >
                <div className="min-w-0">
                  <p className="font-medium">
                    {r.leaveType.name}{" "}
                    <span className="text-xs font-normal text-muted">
                      · {range(r.startDate, r.endDate)} · {r.days} day{r.days === 1 ? "" : "s"}
                    </span>
                  </p>
                  <p className="truncate text-xs text-muted">
                    {r.reason}
                    {r.decisionNote ? ` — ${r.decisionNote}` : ""}
                  </p>
                </div>
                <Badge tone={LEAVE_STATUS[r.status].tone}>
                  {LEAVE_STATUS[r.status].label}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
