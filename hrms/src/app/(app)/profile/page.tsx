import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { getMyEmployee } from "@/lib/employees";
import { getOrgSettings } from "@/lib/settings";
import { addDays, dayKey, daysBetween, formatDay, keyOfDbDate, weekStart } from "@/lib/time";
import { Badge, Card, PageHeader, buttonClass, ghostClass } from "@/components/ui";
import { commitmentRecord } from "@/lib/exam-results";
import { OATH, asLang, type Answers } from "@/lib/exams";
import { canAccess } from "@/lib/roles";
import { can } from "@/lib/permissions";
import { ContactForm, LegalSignatureProfileCard, MyPhotoForm, NumbersForm } from "./ProfileForms";
import { ProfileScheduleTab, type RangeKey } from "./ProfileScheduleTab";
import { ProfileDtrTab, type DtrRangeKey, type DtrRowItem } from "./ProfileDtrTab";
import { ProfileIdTab } from "./ProfileIdTab";
import { ProfileOrgTab, type OrgMember } from "./ProfileOrgTab";
import { ProfileMemosTab, type ManageableRecipient } from "./ProfileMemosTab";
import { loadSchedules, resolvePerson } from "@/lib/schedule-data";
import { loadDtr } from "@/lib/dtr-data";
import { idCardFor } from "@/lib/id-card";
import { descendantIds } from "@/lib/scope";
import { birthdayInfo } from "@/lib/birthday";
import { BirthdayGreeting } from "@/components/BirthdayGreeting";
import { LiveGpsShareCard } from "@/components/LiveGpsShareCard";
import { CameraShareCard } from "@/components/CameraShareCard";
import { loadDisciplinaryActions } from "@/lib/disciplinary";
import type { DisciplinaryRecord } from "@/lib/disciplinary-types";
import { formatExactDateTime } from "@/components/DualPartySignoff";

const PROFILE_TABS = [
  { key: "info", label: "👤 My Profile", desc: "Personal info, legal signature & numbers" },
  { key: "memos", label: "📋 Memos & Discipline", desc: "Coaching memos, NTEs, sanctions & sign-offs" },
  { key: "schedule", label: "📅 Self Schedule", desc: "Work shifts & off days" },
  { key: "dtr", label: "⏱️ Daily DTR", desc: "Attendance logs, hours & punches" },
  { key: "id", label: "🪪 Digital ID", desc: "Official company credential" },
  { key: "organization", label: "🌳 Team & Hierarchy", desc: "Leaders, peers & downline" },
] as const;

function resolveRangeDates(range: RangeKey, todayStr: string) {
  const [yearStr, monthStr, dayStr] = todayStr.split("-");
  const year = parseInt(yearStr, 10);
  const month = parseInt(monthStr, 10);
  const day = parseInt(dayStr, 10);

  if (range === "today") {
    return {
      from: todayStr,
      to: todayStr,
      label: `Today (${formatDay(todayStr, { month: "short", day: "numeric", year: "numeric" })})`,
    };
  }

  if (range === "week") {
    const from = weekStart(todayStr);
    const to = addDays(from, 6);
    return {
      from,
      to,
      label: `This Week (${formatDay(from, { month: "short", day: "numeric" })} – ${formatDay(to, { month: "short", day: "numeric" })})`,
    };
  }

  if (range === "cutoff") {
    if (day <= 15) {
      const from = `${yearStr}-${monthStr}-01`;
      const to = `${yearStr}-${monthStr}-15`;
      return {
        from,
        to,
        label: `Current Cut-Off (${monthStr}/01 – ${monthStr}/15, ${yearStr})`,
      };
    } else {
      const lastDay = new Date(year, month, 0).getDate();
      const from = `${yearStr}-${monthStr}-16`;
      const to = `${yearStr}-${monthStr}-${String(lastDay).padStart(2, "0")}`;
      return {
        from,
        to,
        label: `Current Cut-Off (${monthStr}/16 – ${monthStr}/${lastDay}, ${yearStr})`,
      };
    }
  }

  // month
  const lastDay = new Date(year, month, 0).getDate();
  const from = `${yearStr}-${monthStr}-01`;
  const to = `${yearStr}-${monthStr}-${String(lastDay).padStart(2, "0")}`;
  return {
    from,
    to,
    label: `This Month (${formatDay(from, { month: "long", year: "numeric" })})`,
  };
}

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; range?: string; dtrRange?: string }>;
}) {
  const me = await requireUser("/profile");
  const sp = await searchParams;
  const settings = await getOrgSettings(me.organizationId);
  const tz = settings.timezone;
  const mine = await getMyEmployee(me, tz);
  const today = dayKey(new Date(), tz);

  const activeTab = ["info", "memos", "schedule", "dtr", "id", "organization"].includes(sp.tab ?? "")
    ? (sp.tab as "info" | "memos" | "schedule" | "dtr" | "id" | "organization")
    : "info";

  // Base profile info query
  const e = await prisma.employee.findUniqueOrThrow({
    where: { id: mine.id },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      employeeNo: true,
      phone: true,
      address: true,
      birthDate: true,
      hireDate: true,
      photoKey: true,
      employeeSignatureKey: true,
      flexible: true,
      sssNo: true,
      philhealthNo: true,
      tinNo: true,
      pagibigNo: true,
      position: { select: { title: true, level: true } },
      department: { select: { id: true, name: true } },
      managerId: true,
      manager: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          employeeNo: true,
          managerId: true,
          photoKey: true,
          department: { select: { name: true } },
          position: { select: { title: true, level: true } },
        },
      },
    },
  });

  // DATA FETCHING BASED ON ACTIVE TAB

  // 1. SCHEDULE DATA
  let scheduleDays: string[] = [];
  const scheduleRangeKey: RangeKey = (["today", "week", "cutoff", "month"].includes(sp.range ?? "")
    ? sp.range
    : "today") as RangeKey;
  let scheduleRangeLabel = "";
  let resolvedSchedule = new Map();

  if (activeTab === "schedule") {
    const dates = resolveRangeDates(scheduleRangeKey, today);
    scheduleDays = daysBetween(dates.from, dates.to);
    scheduleRangeLabel = dates.label;
    const schedMap = await loadSchedules(me.organizationId, [mine.id], dates.from, dates.to);
    resolvedSchedule = resolvePerson(schedMap.get(mine.id), scheduleDays);
  }

  // 2. DTR DATA
  let dtrRows: DtrRowItem[] = [];
  const dtrRangeKey: DtrRangeKey = (["today", "week", "cutoff", "month"].includes(sp.dtrRange ?? "")
    ? sp.dtrRange
    : "today") as DtrRangeKey;
  let dtrRangeLabel = "";

  if (activeTab === "dtr") {
    const dates = resolveRangeDates(dtrRangeKey, today);
    dtrRangeLabel = dates.label;
    const dtrData = await loadDtr(me, mine.id, mine.id, dates.from, dates.to, tz, settings.graceMinutes);
    dtrRows = (dtrData?.rows ?? []).map((r) => ({
      ...r,
      punches: dtrData?.punchesByDay.get(r.day) ?? [],
    }));
  }

  // 3. DIGITAL ID DATA
  let idCardData = null;
  if (activeTab === "id") {
    idCardData = await idCardFor(me.organizationId, mine.id, { revealNumbers: true });
  }

  // 4. ORGANIZATION / TEAM / DOWNLINE DATA
  const uplineChain: OrgMember[] = [];
  let teamPeers: OrgMember[] = [];
  let downlineMembers: OrgMember[] = [];

  if (activeTab === "organization") {
    const allOrgEmployees = await prisma.employee.findMany({
      where: { organizationId: me.organizationId, status: { not: "SEPARATED" } },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        employeeNo: true,
        managerId: true,
        photoKey: true,
        department: { select: { name: true } },
        position: { select: { title: true, level: true } },
      },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    });

    const empMap = new Map(allOrgEmployees.map((p) => [p.id, p]));

    // Upline chain
    let curr = e.managerId ? empMap.get(e.managerId) : null;
    const seen = new Set<string>();
    while (curr && !seen.has(curr.id)) {
      seen.add(curr.id);
      uplineChain.unshift(curr); // top executive first
      curr = curr.managerId ? empMap.get(curr.managerId) : null;
    }

    // Team peers (sharing same manager)
    if (e.managerId) {
      teamPeers = allOrgEmployees.filter(
        (p) => p.managerId === e.managerId && p.id !== mine.id
      );
    }

    // Downline hierarchy for supervisor/manager
    const downlineIds = new Set(descendantIds(allOrgEmployees, mine.id));
    downlineIds.delete(mine.id);
    downlineMembers = allOrgEmployees.filter((p) => downlineIds.has(p.id));
  }

  const isHrDiscipline = me.role.key === "SUPER_ADMIN" || can(me, "discipline.manage");

  // Pending memos/NTEs badge count across tabs
  const pendingMemoBadgeCount = await prisma.disciplinaryAction.count({
    where: {
      organizationId: me.organizationId,
      OR: [
        { employeeId: e.id, status: { in: ["SERVED", "APPROVED_BY_UPLINE"] } },
        { uplineApproverId: e.id, status: "PENDING_UPLINE_APPROVAL" },
      ],
    },
  });

  // 5. INFO TAB DATA
  let pledge = null;
  let pledgeLang = asLang(null);
  let pledgeRows: { n: number; trait: string | null; question: string; chosen: string | null }[] = [];
  let myPds = null;
  let sigAuditRegisteredAt: string | null = null;
  let sigAuditConsentVersion: string | null = null;
  const missing = [
    !e.sssNo && "SSS",
    !e.philhealthNo && "PhilHealth",
    !e.tinNo && "TIN",
    !e.pagibigNo && "Pag-IBIG",
  ].filter(Boolean) as string[];

  if (activeTab === "info") {
    const [pledgeRow, pdsRow, sigAudit] = await Promise.all([
      prisma.examAttempt.findFirst({
        where: {
          submittedAt: { not: null },
          exam: { kind: "COMMITMENT" },
          applicant: { organizationId: me.organizationId, profile: { userId: me.id } },
        },
        orderBy: { submittedAt: "desc" },
        select: {
          lang: true,
          oathAt: true,
          submittedAt: true,
          answers: true,
          exam: {
            select: {
              title: true,
              questions: {
                select: { id: true, text: true, textTl: true, trait: true, options: true, sort: true },
              },
            },
          },
        },
      }),
      prisma.personalDataSheet.findFirst({
        where: { employeeId: e.id, organizationId: me.organizationId },
        select: { id: true },
      }),
      prisma.auditLog.findFirst({
        where: {
          organizationId: me.organizationId,
          entityId: e.id,
          action: "employee.legal_signature_registered",
        },
        orderBy: { createdAt: "desc" },
        select: { createdAt: true, detail: true },
      }),
    ]);
    pledge = pledgeRow;
    pledgeLang = asLang(pledge?.lang);
    pledgeRows = pledge
      ? commitmentRecord(pledge.exam.questions, (pledge.answers ?? {}) as Answers, pledgeLang)
      : [];
    myPds = pdsRow;
    if (sigAudit) {
      sigAuditRegisteredAt = formatExactDateTime(sigAudit.createdAt, tz);
      const det = sigAudit.detail as Record<string, unknown> | null;
      sigAuditConsentVersion = typeof det?.consentVersion === "string" ? det.consentVersion : null;
    }
  }

  // 6. MEMOS & DISCIPLINARY TAB DATA
  let memoRecords: DisciplinaryRecord[] = [];
  let manageableRecipients: ManageableRecipient[] = [];
  if (activeTab === "memos") {
    const orgPeople = await prisma.employee.findMany({
      where: { organizationId: me.organizationId, status: { not: "SEPARATED" } },
      select: {
        id: true,
        employeeNo: true,
        firstName: true,
        lastName: true,
        managerId: true,
        department: { select: { name: true } },
        position: { select: { title: true, level: true } },
      },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    });
    const downIds = new Set(descendantIds(orgPeople, e.id));
    downIds.delete(e.id);
    const subIdList = Array.from(downIds);

    memoRecords = await loadDisciplinaryActions({
      organizationId: me.organizationId,
      actorEmployeeId: e.id,
      subordinateIds: subIdList,
      isHr: isHrDiscipline,
    });

    const eligibleTargets = isHrDiscipline
      ? orgPeople.filter((p) => p.id !== e.id)
      : orgPeople.filter((p) => downIds.has(p.id));

    manageableRecipients = eligibleTargets.map((p) => ({
      id: p.id,
      employeeNo: p.employeeNo,
      name: `${p.firstName} ${p.lastName}`,
      positionTitle: p.position?.title ?? null,
      positionLevel: p.position?.level ?? null,
      departmentName: p.department?.name ?? null,
      isManager:
        p.position?.level === "TEAM_LEAD" ||
        p.position?.level === "MANAGER" ||
        p.position?.level === "ASSISTANT_HEAD" ||
        p.position?.level === "DEPT_HEAD" ||
        p.position?.level === "EXECUTIVE",
    }));
  }

  const bday = birthdayInfo(e.birthDate ? keyOfDbDate(e.birthDate) : null, today);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title="My Profile & Self-Service"
        subtitle="Manage your personal account, view your work schedule, inspect daily DTR logs, and view your digital ID & team hierarchy."
        action={
          <div className="flex flex-wrap gap-2">
            {canAccess(me.role.key, "/id") && (
              <Link href="/id" className={buttonClass}>
                Print digital ID
              </Link>
            )}
            <Link href="/change-password" className={ghostClass}>
              Change password
            </Link>
          </div>
        }
      />

      {/* Automatic Happy Birthday Greeting when today is the account holder's birthday */}
      {bday?.isBirthdayToday && (
        <BirthdayGreeting
          firstName={e.firstName}
          organizationName={me.organization.name}
          info={bday}
          variant="card"
          isSelf={true}
        />
      )}

      {/* Top Profile Summary Card */}
      <Card>
        <div className="flex flex-wrap items-center gap-5">
          <span className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-bg ring-1 ring-line">
            {e.photoKey ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={`/employees/${e.id}/photo?v=${e.photoKey.slice(-8)}`}
                alt="Your profile picture"
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="flex h-full items-center justify-center px-2 text-center text-xs text-muted">
                No picture yet
              </span>
            )}
          </span>
          <div className="min-w-0">
            <p className="text-xl font-bold text-ink">
              {e.firstName} {e.lastName}
            </p>
            <p className="text-muted text-sm">
              {[e.position?.title, e.department?.name].filter(Boolean).join(" · ") || "No position yet"}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
              <Badge>{me.role.name}</Badge>
              <Badge tone="brand">ID {e.employeeNo}</Badge>
              {bday && (
                <>
                  <Badge tone={bday.isBirthdayToday ? "warning" : "neutral"}>
                    {bday.isBirthdayToday ? `🎂 Happy Birthday! (${bday.monthDayLabel})` : `🎂 ${bday.monthDayLabel}`}
                  </Badge>
                  <Badge tone="neutral">
                    {bday.zodiac.symbol} {bday.zodiac.name}
                  </Badge>
                  <Badge tone="neutral">
                    {bday.chineseZodiac.emoji} {bday.chineseZodiac.label}
                  </Badge>
                </>
              )}
              {e.manager && (
                <span className="text-muted self-center">
                  ↳ Reports to {e.manager.firstName} {e.manager.lastName}
                </span>
              )}
            </div>
          </div>
        </div>
      </Card>

      {/* Self-service Live GPS location sharing: on/off only, never automatic */}
      <LiveGpsShareCard />

      {/* Self-service live camera & mic share to direct manager: on/off only, never automatic */}
      <CameraShareCard />

      {/* Profile Primary Navigation Tabs */}
      <nav className="flex flex-wrap items-center gap-2 rounded-2xl border border-line/60 bg-surface/70 p-1.5 backdrop-blur-xl shadow-xs">
        {PROFILE_TABS.map((t) => {
          const isActive = activeTab === t.key;
          return (
            <Link
              key={t.key}
              href={`/profile?tab=${t.key}`}
              className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition-all duration-200 ${
                isActive
                  ? "border border-brand/30 bg-gradient-to-r from-brand to-indigo-600 text-white shadow-xs scale-[1.02]"
                  : "border border-transparent bg-surface/50 text-muted hover:border-line/80 hover:bg-surface hover:text-ink"
              }`}
            >
              <span>{t.label}</span>
              {t.key === "memos" && pendingMemoBadgeCount > 0 && (
                <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-white">
                  {pendingMemoBadgeCount}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* TAB: MEMOS, COACHING & DISCIPLINARY ACTIONS */}
      {activeTab === "memos" && (
        <ProfileMemosTab
          currentEmployeeId={e.id}
          currentUserName={`${e.firstName} ${e.lastName}`}
          isHr={isHrDiscipline}
          todayKey={today}
          timezone={tz}
          records={memoRecords}
          manageableRecipients={manageableRecipients}
        />
      )}

      {/* TAB 1: SELF SCHEDULE */}
      {activeTab === "schedule" && (
        <ProfileScheduleTab
          days={scheduleDays}
          rangeKey={scheduleRangeKey}
          rangeLabel={scheduleRangeLabel}
          resolvedSchedule={resolvedSchedule}
          todayKey={today}
          flexible={e.flexible}
        />
      )}

      {/* TAB 2: DAILY DTR */}
      {activeTab === "dtr" && (
        <ProfileDtrTab
          rows={dtrRows}
          rangeKey={dtrRangeKey}
          rangeLabel={dtrRangeLabel}
          todayKey={today}
          timezone={tz}
        />
      )}

      {/* TAB 3: DIGITAL ID */}
      {activeTab === "id" && <ProfileIdTab card={idCardData} hasPhoto={!!e.photoKey} />}

      {/* TAB 4: ORGANIZATION & TEAM */}
      {activeTab === "organization" && (
        <ProfileOrgTab
          currentUser={{
            id: e.id,
            firstName: e.firstName,
            lastName: e.lastName,
            employeeNo: e.employeeNo,
            managerId: e.managerId,
            photoKey: e.photoKey,
            department: e.department,
            position: e.position,
          }}
          leader={e.manager}
          uplineChain={uplineChain}
          teamPeers={teamPeers}
          downlineMembers={downlineMembers}
        />
      )}

      {/* TAB 5: MY PROFILE / INFO (DEFAULT) */}
      {activeTab === "info" && (
        <div className="space-y-6">
          <Card>
            <h3 className="text-base font-bold text-ink border-b border-line pb-3">Employment Information</h3>
            <dl className="grid gap-4 pt-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <dt className="text-muted text-xs">Email (Sign-in)</dt>
                <dd className="font-medium text-ink [overflow-wrap:anywhere]">{me.email}</dd>
              </div>
              <div>
                <dt className="text-muted text-xs">Date Hired</dt>
                <dd className="font-medium text-ink">
                  {formatDay(keyOfDbDate(e.hireDate), { month: "long", day: "numeric", year: "numeric" })}
                </dd>
              </div>
              <div>
                <dt className="text-muted text-xs">Direct Supervisor</dt>
                <dd className="font-medium text-ink">
                  {e.manager ? `${e.manager.firstName} ${e.manager.lastName}` : "Executive / Top"}
                </dd>
              </div>
              <div>
                <dt className="text-muted text-xs">Organization</dt>
                <dd className="font-medium text-ink">{me.organization.name}</dd>
              </div>
            </dl>
          </Card>

          <Card>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
              <h3 className="text-base font-bold text-ink">Birthday, Zodiac &amp; Chinese Year</h3>
              {bday ? (
                <Badge tone={bday.isBirthdayToday ? "warning" : "brand"}>
                  {bday.isBirthdayToday
                    ? "🎉 Happy Birthday Today!"
                    : bday.daysUntilBirthday === 1
                    ? "🎂 Birthday tomorrow"
                    : `🎂 In ${bday.daysUntilBirthday} days`}
                </Badge>
              ) : (
                <Badge tone="neutral">Not set yet</Badge>
              )}
            </div>
            {bday ? (
              <dl className="grid gap-4 pt-4 text-sm sm:grid-cols-3">
                <div className="rounded-xl border border-line/70 bg-bg/50 p-3.5">
                  <dt className="text-xs font-medium text-muted">Birthday</dt>
                  <dd className="mt-1 text-base font-bold text-ink">🎂 {bday.formattedBirthday}</dd>
                  <dd className="mt-0.5 text-xs text-muted">
                    {bday.age} years old
                    {bday.isBirthdayToday ? " · Celebrating today!" : ""}
                  </dd>
                </div>
                <div className="rounded-xl border border-line/70 bg-bg/50 p-3.5">
                  <dt className="text-xs font-medium text-muted">Zodiac Sign</dt>
                  <dd className="mt-1 text-base font-bold text-ink">
                    {bday.zodiac.symbol} {bday.zodiac.name}
                  </dd>
                  <dd className="mt-0.5 text-xs text-muted">
                    {bday.zodiac.element} sign · {bday.zodiac.dateRange}
                  </dd>
                </div>
                <div className="rounded-xl border border-line/70 bg-bg/50 p-3.5">
                  <dt className="text-xs font-medium text-muted">Year of</dt>
                  <dd className="mt-1 text-base font-bold text-ink">
                    {bday.chineseZodiac.emoji} {bday.chineseZodiac.label}
                  </dd>
                  <dd className="mt-0.5 text-xs text-muted">
                    {bday.chineseZodiac.fullTitle} · Lunar Year {bday.chineseZodiac.lunarYear}
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="pt-3 text-sm text-muted">
                Add your birthday in <strong>Personal &amp; Contact Details</strong> below to display your Zodiac sign, Year of the Animal, and automatic birthday greetings.
              </p>
            )}
          </Card>

          {myPds && (
            <Card className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-ink">My Personal Data Sheet (PDS)</h2>
                <p className="text-xs text-muted">Review the personal and educational history you provided upon application.</p>
              </div>
              <Link href="/profile/pds" className={buttonClass}>
                Open PDS
              </Link>
            </Card>
          )}

          <div className="grid gap-6 md:grid-cols-2">
            <Card className="h-fit space-y-3">
              <h2 className="text-base font-bold text-ink">
                {me.role.key === "SUPER_ADMIN"
                  ? "Company Logo & Super Admin Picture"
                  : e.photoKey
                  ? "Update Profile Picture"
                  : "Add Profile Picture"}
              </h2>
              <p className="text-xs text-muted">
                {me.role.key === "SUPER_ADMIN"
                  ? "Uploading a picture here automatically sets the official Company Logo on all employee ID cards and company portals."
                  : "A clear front-facing portrait. This picture is printed on your ID automatically."}
              </p>
              <MyPhotoForm isSuperAdmin={me.role.key === "SUPER_ADMIN"} />
            </Card>

            <Card className="h-fit space-y-3">
              <h2 className="text-base font-bold text-ink">Personal & Contact Details</h2>
              <ContactForm
                v={{
                  phone: e.phone ?? "",
                  address: e.address ?? "",
                  birthDate: e.birthDate ? keyOfDbDate(e.birthDate) : "",
                }}
              />
            </Card>
          </div>

          <Card className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
              <div>
                <h2 className="text-base font-bold text-ink">Official Legal E-Signature &amp; Consent (R.A. 8792)</h2>
                <p className="text-xs text-muted">
                  Your password-authenticated electronic signature with legal consent under the Philippine Electronic Commerce Act of 2000.
                </p>
              </div>
              <Badge tone={e.employeeSignatureKey ? "success" : "warning"}>
                {e.employeeSignatureKey ? "✓ Legal Signature Verified" : "Not Registered Yet"}
              </Badge>
            </div>
            <LegalSignatureProfileCard
              employeeId={e.id}
              defaultName={`${e.firstName} ${e.lastName}`}
              signatureKey={e.employeeSignatureKey}
              registeredAt={sigAuditRegisteredAt}
              consentVersion={sigAuditConsentVersion}
            />
          </Card>

          <Card className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
              <h2 className="text-base font-bold text-ink">Government Mandated Numbers</h2>
              {missing.length > 0 && (
                <Badge tone="warning">Still needed: {missing.join(", ")}</Badge>
              )}
            </div>
            <NumbersForm
              v={{
                sss: e.sssNo ?? "",
                philhealth: e.philhealthNo ?? "",
                tin: e.tinNo ?? "",
                pagibig: e.pagibigNo ?? ""
              }}
            />
          </Card>

          {pledge && (
            <Card className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
                <div className="flex items-center gap-2">
                  <span className="text-xl" aria-hidden>🏛️</span>
                  <div>
                    <h2 className="text-base font-bold text-ink">My Official Corporate Commitment Covenant</h2>
                    <p className="text-xs text-muted">
                      Permanent, verified covenant sworn upon application and preserved in your corporate record.
                    </p>
                  </div>
                </div>
                <Badge tone="brand">
                  {pledge.oathAt
                    ? `Covenant sworn ${formatDay(dayKey(pledge.oathAt, tz), { month: "long", day: "numeric", year: "numeric" })}`
                    : "Recorded under oath"}
                </Badge>
              </div>
              <p className="text-xs text-muted leading-relaxed">
                Your answers below are NOT merely past exam responses—they constitute your formal, permanent commitment to the corporation. The organization references these verified pledges as your binding personal standard for integrity, loyalty, confidentiality, and institutional protection.
              </p>
              <blockquote className="rounded-xl border-l-4 border-brand bg-brand/5 p-4 text-xs leading-relaxed">
                <p className="font-semibold text-brand">{OATH[pledgeLang].title}</p>
                <p className="mt-1 text-ink">{OATH[pledgeLang].text}</p>
              </blockquote>
              <details className="rounded-xl border border-line p-3" open>
                <summary className="cursor-pointer text-xs font-semibold text-ink">
                  Inspect My {pledgeRows.length} Sworn Commitments to the Corporation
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
                        <p className="text-[11px] font-semibold text-brand uppercase tracking-wider">My Sworn Commitment:</p>
                        <p className="mt-0.5 text-xs font-medium text-ink">{r.chosen ?? "Not answered"}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </details>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
