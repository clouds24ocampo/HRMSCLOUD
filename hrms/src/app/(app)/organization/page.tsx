import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { getMyEmployee } from "@/lib/employees";
import { getOrgSettings } from "@/lib/settings";
import { can } from "@/lib/permissions";
import { departmentSuggestionsFor, LEVEL_LABEL, positionSuggestionsFor } from "@/lib/defaults";
import { Card, PageHeader } from "@/components/ui";
import { CATEGORIES, SIZES } from "@/lib/industries";
import { InstallItOrgButton } from "./OrgForms";
import { missingItOrg } from "@/lib/it-org-data";
import { OrgTreeChart } from "./OrgTreeChart";
import { TeamsView } from "./TeamsView";
import { DepartmentsView } from "./DepartmentsView";
import { PositionsView } from "./PositionsView";
import { CompanyProfileView, type CompanyProfileData } from "./CompanyProfileView";

const TABS = [
  { key: "profile", label: "🏛️ Company Profile", desc: "Corporate identity, official logo, registration & contact" },
  { key: "chart", label: "🌳 Org Tree Chart", desc: "Hierarchy & reporting chain" },
  { key: "teams", label: "👥 Teams & Units", desc: "Who works together under each lead" },
  { key: "departments", label: "🏢 Departments", desc: "Divisions & business units" },
  { key: "positions", label: "💼 Positions & Roles", desc: "Job titles & seniority levels" },
] as const;

export default async function OrganizationPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab = "profile" } = await searchParams;
  const activeTab = ["profile", "chart", "teams", "departments", "positions"].includes(tab) ? tab : "profile";

  const me = await requireUser("/organization");
  const org = me.organization;
  const settings = await getOrgSettings(org.id);
  const mine = await getMyEmployee(me, settings.timezone);

  const [depts, positions, heads, treeEmployees, idCard] = await Promise.all([
    prisma.department.findMany({
      where: { organizationId: org.id },
      select: {
        id: true,
        name: true,
        parentId: true,
        archivedAt: true,
        _count: { select: { employees: true } },
      },
      orderBy: { name: "asc" },
    }),
    prisma.position.findMany({
      where: { organizationId: org.id },
      select: {
        id: true,
        title: true,
        level: true,
        archivedAt: true,
        department: { select: { name: true } },
        _count: { select: { employees: true } },
      },
      orderBy: [{ archivedAt: "asc" }, { title: "asc" }],
    }),
    prisma.employee.findMany({
      where: { organizationId: org.id, status: { not: "SEPARATED" }, position: { level: "DEPT_HEAD" } },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        department: { select: { name: true } },
        position: { select: { title: true } },
        _count: { select: { reports: true } },
      },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    }),
    prisma.employee.findMany({
      where: { organizationId: org.id, status: { not: "SEPARATED" } },
      select: {
        id: true,
        employeeNo: true,
        firstName: true,
        lastName: true,
        managerId: true,
        photoKey: true,
        department: { select: { name: true } },
        position: { select: { title: true, level: true } },
        user: { select: { role: { select: { key: true } } } },
      },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    }),
    prisma.idCardSettings.findUnique({
      where: { organizationId: org.id },
    }),
  ]);

  const active = depts.filter((d) => !d.archivedAt);
  const suggestedDepts = departmentSuggestionsFor(org.categoryKey, org.industryKey).filter(
    (n) => !depts.some((d) => d.name === n)
  );
  const posSuggest = positionSuggestionsFor(org.categoryKey, org.industryKey).filter(
    (s) => !positions.some((p) => p.title === s.title)
  );
  const levels = Object.entries(LEVEL_LABEL).map(([value, label]) => ({ value, label }));

  const formattedTree = treeEmployees.map((e) => ({
    id: e.id,
    employeeNo: e.employeeNo,
    firstName: e.firstName,
    lastName: e.lastName,
    managerId: e.managerId,
    photoKey: e.photoKey,
    department: e.department,
    position: e.position,
    userRole: e.user?.role?.key ?? null,
  }));

  let extraProfile: Record<string, string> = {};
  if (idCard?.footer) {
    try {
      extraProfile = JSON.parse(idCard.footer);
    } catch {
      extraProfile = { badgeFooter: idCard.footer };
    }
  }

  const isSuperAdmin = me.role.key === "SUPER_ADMIN";
  const canEditProfile = isSuperAdmin || can(me, "organization.manage") || can(me, "id.manage");

  const companyProfileData: CompanyProfileData = {
    id: org.id,
    name: org.name,
    categoryKey: org.categoryKey,
    industryKey: org.industryKey,
    sizeKey: org.sizeKey,
    companyType: idCard?.companyType ?? "Corporation",
    address: idCard?.address ?? "",
    tagline: extraProfile.tagline ?? "",
    phone: extraProfile.phone ?? "",
    email: extraProfile.email ?? "",
    website: extraProfile.website ?? "",
    secRegNo: extraProfile.secRegNo ?? "",
    tin: extraProfile.tin ?? "",
    sssEmployerNo: extraProfile.sssEmployerNo ?? "",
    philhealthEmployerNo: extraProfile.philhealthEmployerNo ?? "",
    pagibigEmployerNo: extraProfile.pagibigEmployerNo ?? "",
    yearEstablished: extraProfile.yearEstablished ?? "",
    signatoryName: idCard?.signatoryName ?? "",
    signatoryTitle: idCard?.signatoryTitle ?? "President & Chief Executive Officer",
    returnPolicy:
      idCard?.returnPolicy ??
      `If found, please return to ${org.name} ${idCard?.companyType ?? "Corporation"} at the address on the front. This ID is company property and is not transferable. Report loss to HR right away.`,
    terms:
      idCard?.terms ??
      "1. Carry this credential while on company premises.\n2. Do not lend or duplicate this credential.\n3. Return upon cessation of employment.",
    logoUrl: idCard?.logoKey ? `/api/company-logo?v=${idCard.logoKey.slice(-8)}` : "/api/company-logo",
    hasCustomLogo: !!idCard?.logoKey,
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        title="Organization"
        subtitle="Manage company reporting structure, functional teams, departments, and job positions."
      />

      {/* Modern Tab Bar */}
      <nav className="flex flex-wrap items-center gap-2 border-b border-line pb-3">
        {TABS.map((t) => {
          const isActive = activeTab === t.key;
          return (
            <Link
              key={t.key}
              href={`/organization?tab=${t.key}`}
              className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                isActive
                  ? "bg-brand text-brand-ink shadow-sm"
                  : "border border-line bg-surface text-muted hover:border-brand/40 hover:text-ink hover:bg-bg"
              }`}
            >
              <span>{t.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Tab 0: Company Profile */}
      {activeTab === "profile" && (
        <CompanyProfileView
          initial={companyProfileData}
          categories={CATEGORIES}
          sizes={SIZES}
          canEdit={canEditProfile}
        />
      )}

      {/* IT corporation structure quick-installer if relevant */}
      {org.industryKey === "it-software" && (activeTab === "departments" || activeTab === "positions") && (() => {
        const m = missingItOrg(
          depts.map((d) => d.name),
          positions.map((p) => p.title)
        );
        if (m.departments === 0 && m.positions === 0) return null;
        return (
          <Card className="space-y-2 border-brand/20 bg-brand/5">
            <h2 className="text-base font-semibold text-ink">IT Corporate Structure Quick Setup</h2>
            <p className="text-xs text-muted">
              Pre-load standard IT departments (Cloud, Network, CyberSec, QA, DevOps) and positions with complete level hierarchy.
            </p>
            <InstallItOrgButton missingDepartments={m.departments} missingPositions={m.positions} />
          </Card>
        );
      })()}

      {/* Tab 1: Org Tree Chart */}
      {activeTab === "chart" && (
        <OrgTreeChart people={formattedTree} myEmployeeId={mine.id} />
      )}

      {/* Tab 2: Teams & Units */}
      {activeTab === "teams" && (
        <TeamsView people={formattedTree} myEmployeeId={mine.id} />
      )}

      {/* Tab 3: Departments */}
      {activeTab === "departments" && (
        <DepartmentsView
          departments={depts}
          suggestedDepts={suggestedDepts}
          heads={heads}
        />
      )}

      {/* Tab 4: Positions & Roles */}
      {activeTab === "positions" && (
        <PositionsView
          positions={positions}
          suggestedPositions={posSuggest}
          departments={active.map((d) => ({ id: d.id, name: d.name }))}
          levels={levels}
        />
      )}
    </div>
  );
}
