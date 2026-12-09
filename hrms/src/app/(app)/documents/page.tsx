import { can } from "@/lib/permissions";
import { Icon, ICON_INLINE } from "@/components/Icon";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { DOC_CATEGORIES, items201, load201 } from "@/lib/documents";
import { FILE_201_CATEGORY } from "@/lib/file201";
import { getMyEmployee } from "@/lib/employees";
import { getOrgSettings } from "@/lib/settings";
import { addDays, dayKey, formatDay, keyOfDbDate } from "@/lib/time";
import { formatMoney } from "@/lib/money";
import { Badge, Card, EmptyState, PageHeader, inputClass, buttonClass, Stat } from "@/components/ui";
import { ArchiveDocButton, UploadForm } from "./DocumentForms";
import { File201 } from "./File201";
import { DocumentTranslateButton } from "@/components/DocumentTranslateButton";
import { ensureHandbook } from "@/lib/handbook";
import { ensurePolicies, POLICY_KIND_LABEL } from "@/lib/policies";
import { CONTRACT_STATUS_BADGE as STATUS_BADGE } from "@/lib/labels";
import type { ContractStatus } from "@/generated/prisma/client";
import { HandbookBookView } from "../handbook/HandbookBookView";
import { AcknowledgeHandbookForm, AddHandbookSectionForm, InstallItHandbookButton } from "../handbook/HandbookForms";
import { GenerateContractForm, type EmployeeOption } from "../contracts/ContractForms";
import { ArchivePolicyButton, PublishPolicyForm, RestorePolicyButton } from "../policies/PolicyForms";
import { DualPartySignoffCertificate } from "@/components/DualPartySignoff";

const SOON_DAYS = 60;
const size = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);

export default async function DocumentsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; employee?: string; status?: string; view?: string }>;
}) {
  const me = await requireUser("/documents");
  const sp = await searchParams;
  const settings = await getOrgSettings(me.organizationId);
  const mine = await getMyEmployee(me, settings.timezone);
  const hrDocs = can(me, "documents.manage");
  const hrContracts = can(me, "contracts.manage");
  const hrPolicies = can(me, "policies.manage");
  const hrHandbook = can(me, "handbook.manage");
  // This page is open to everyone, so the handbook tab has to apply the handbook permission itself.
  const canReadHandbook = hrHandbook || can(me, "handbook.read");
  const asked = sp.tab || "handbook";
  const tab = asked === "handbook" && !canReadHandbook ? "contracts" : asked;

  // Only HR can look at someone else's file. Everyone else sees their own.
  const employeeId = hrDocs && sp.employee ? sp.employee : mine.id;
  const today = dayKey(new Date(), settings.timezone);
  const soon = addDays(today, SOON_DAYS);
  const fmt = (d: Date) => formatDay(keyOfDbDate(d), { month: "short", day: "numeric", year: "numeric" });

  // Pre-seed handbook and policies if needed
  await Promise.all([
    ensureHandbook(me.organizationId, me.organization.name, me.organization.categoryKey),
    ensurePolicies(me.organizationId, me.organization.name),
  ]);

  // Tab 1: Handbook Data
  const [sections, myAck, allAcks, totalEmployees, myPosition] = await Promise.all([
    canReadHandbook
      ? prisma.handbookSection.findMany({
          where: { organizationId: me.organizationId },
          orderBy: { sortOrder: "asc" },
        })
      : [],
    prisma.handbookAcknowledgment.findUnique({
      where: { employeeId_version: { employeeId: mine.id, version: 1 } },
    }),
    hrHandbook
      ? prisma.handbookAcknowledgment.findMany({
          where: { organizationId: me.organizationId, version: 1 },
          include: { employee: { select: { firstName: true, lastName: true, employeeNo: true } } },
          orderBy: { signedAt: "desc" },
        })
      : [],
    hrHandbook
      ? prisma.employee.count({
          where: { organizationId: me.organizationId, status: { in: ["ACTIVE", "ON_LEAVE"] } },
        })
      : 0,
    mine.positionId
      ? prisma.position.findUnique({
          where: { id: mine.positionId },
          select: { title: true },
        })
      : null,
  ]);

  let handbookSignatureImage: string | null = null;
  if (myAck?.note) {
    try {
      const parsed = JSON.parse(myAck.note);
      if (parsed && typeof parsed === "object" && parsed.signatureImage) {
        handbookSignatureImage = parsed.signatureImage;
      }
    } catch {
      // plain text note
    }
  }

  // Tab 2: Contracts Data
  const statusFilter = sp.status ? (sp.status.toUpperCase() as ContractStatus) : undefined;
  const [contracts, allEmployees] = await Promise.all([
    prisma.contract.findMany({
      where: {
        organizationId: me.organizationId,
        ...(hrContracts ? (sp.employee ? { employeeId: sp.employee } : {}) : { employeeId: mine.id }),
        ...(statusFilter ? { status: statusFilter } : {}),
      },
      include: {
        employee: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            employeeNo: true,
            address: true,
            position: { select: { title: true } },
            department: { select: { name: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    hrContracts
      ? prisma.employee.findMany({
          where: { organizationId: me.organizationId, status: { not: "SEPARATED" } },
          include: {
            position: { select: { title: true } },
            department: { select: { name: true } },
            compensations: {
              where: { effectiveFrom: { lte: new Date() } },
              orderBy: [{ effectiveFrom: "desc" }, { createdAt: "desc" }],
              take: 1,
            },
          },
          orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
        })
      : [],
  ]);

  const employeeOptions: EmployeeOption[] = allEmployees.map((e) => {
    const comp = e.compensations[0];
    return {
      id: e.id,
      name: `${e.firstName} ${e.lastName}`,
      employeeNo: e.employeeNo,
      position: e.position?.title ?? "Staff",
      department: e.department?.name ?? "General",
      address: e.address ?? "",
      salary: comp ? `${formatMoney(comp.rateCents)} (${comp.payType.toLowerCase()})` : "",
      startDate: formatDay(keyOfDbDate(e.hireDate), { month: "long", day: "numeric", year: "numeric" }),
    };
  });

  const signedContractsCount = contracts.filter((c) => c.status === "SIGNED").length;
  const issuedContractsCount = contracts.filter((c) => c.status === "ISSUED").length;
  const draftContractsCount = contracts.filter((c) => c.status === "DRAFT").length;

  // Tab 3: Policies Data
  const archivedPolicies = hrPolicies && sp.view === "archived";
  const [policies, policiesHeadcount] = await Promise.all([
    prisma.policyDocument.findMany({
      where: { organizationId: me.organizationId, archivedAt: archivedPolicies ? { not: null } : null },
      include: { signatures: { where: { employeeId: mine.id }, select: { id: true, createdAt: true } }, _count: { select: { signatures: true } } },
      orderBy: archivedPolicies ? [{ archivedAt: "desc" }] : [{ kind: "asc" }, { title: "asc" }],
    }),
    hrPolicies ? prisma.employee.count({ where: { organizationId: me.organizationId, status: { in: ["ACTIVE", "ON_LEAVE"] } } }) : 0,
  ]);
  const unsignedPoliciesCount = policies.filter((p) => p.requiresSignature && p.signatures.length === 0).length;

  // Tab 4: 201 Files Data
  const person = await prisma.employee.findFirst({
    where: { id: employeeId, organizationId: me.organizationId },
    select: { id: true, firstName: true, lastName: true, employeeNo: true },
  });
  const [docs, peopleForFiles, expiring] = await Promise.all([
    prisma.employeeDocument.findMany({
      where: { employeeId, organizationId: me.organizationId },
      orderBy: [{ title: "asc" }, { version: "desc" }],
    }),
    hrDocs
      ? prisma.employee.findMany({
          where: { organizationId: me.organizationId },
          select: { id: true, firstName: true, lastName: true, employeeNo: true },
          orderBy: { lastName: "asc" },
          take: 300,
        })
      : [],
    hrDocs
      ? prisma.employeeDocument.findMany({
          where: { organizationId: me.organizationId, archivedAt: null, expiresOn: { not: null, lte: new Date(`${soon}T00:00:00Z`) } },
          include: { employee: { select: { firstName: true, lastName: true } } },
          orderBy: { expiresOn: "asc" },
          take: 50,
        })
      : [],
  ]);
  const currentDocs = docs.filter((d) => !d.archivedAt && d.category !== FILE_201_CATEGORY);
  const f201 = items201((await load201(me.organizationId, [employeeId])).get(employeeId));
  const olderDocs = docs.filter((d) => d.archivedAt);
  const docState = (d: { expiresOn: Date | null }) =>
    d.expiresOn ? (keyOfDbDate(d.expiresOn) < today ? "expired" : keyOfDbDate(d.expiresOn) <= soon ? "soon" : "ok") : null;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Header */}
      <PageHeader
        title="Documents Command Center"
        subtitle="Unified repository for Company Handbook, Employment Contracts, Corporate Policies, and 201 Personnel Records."
        action={
          <div className="flex items-center gap-2">
            {!canReadHandbook ? null : myAck ? (
              <Badge tone="success">
                <Icon name="ok" className={ICON_INLINE} /> Handbook Signed
              </Badge>
            ) : (
              <Badge tone="warning">Handbook Acknowledgment Pending</Badge>
            )}
          </div>
        }
      />

      {/* Unified 4-Tab Navigation */}
      <div className="flex flex-wrap items-center gap-2 border-b border-line pb-3">
        {canReadHandbook && (
          <Link
            href="/documents?tab=handbook"
            className={`rounded-xl px-4 py-2 text-sm font-bold transition flex items-center gap-2 ${
              tab === "handbook"
                ? "bg-[#8275f5] text-white shadow-xs"
                : "border border-line bg-surface text-muted hover:text-ink hover:border-brand"
            }`}
          >
            <span>📖</span> Company Handbook
            {myAck ? (
              <span className="rounded bg-white/20 px-1.5 py-0.2 text-[10px]">Signed</span>
            ) : (
              <span className="rounded bg-amber-500/20 text-amber-900 dark:text-amber-200 px-1.5 py-0.2 text-[10px]">Pending</span>
            )}
          </Link>
        )}

        <Link
          href="/documents?tab=contracts"
          className={`rounded-xl px-4 py-2 text-sm font-bold transition flex items-center gap-2 ${
            tab === "contracts"
              ? "bg-[#8275f5] text-white shadow-xs"
              : "border border-line bg-surface text-muted hover:text-ink hover:border-brand"
          }`}
        >
          <span>📄</span> Employment Contracts
          <span className="rounded bg-black/10 dark:bg-white/10 px-1.5 py-0.2 text-[10px]">
            {contracts.length}
          </span>
        </Link>

        <Link
          href="/documents?tab=policies"
          className={`rounded-xl px-4 py-2 text-sm font-bold transition flex items-center gap-2 ${
            tab === "policies"
              ? "bg-[#8275f5] text-white shadow-xs"
              : "border border-line bg-surface text-muted hover:text-ink hover:border-brand"
          }`}
        >
          <span>📜</span> Corporate Policies
          {unsignedPoliciesCount > 0 ? (
            <span className="rounded bg-rose-500/20 text-rose-800 dark:text-rose-200 px-1.5 py-0.2 text-[10px]">
              {unsignedPoliciesCount} to sign
            </span>
          ) : (
            <span className="rounded bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 px-1.5 py-0.2 text-[10px]">
              All signed
            </span>
          )}
        </Link>

        <Link
          href="/documents?tab=files"
          className={`rounded-xl px-4 py-2 text-sm font-bold transition flex items-center gap-2 ${
            tab === "files"
              ? "bg-[#8275f5] text-white shadow-xs"
              : "border border-line bg-surface text-muted hover:text-ink hover:border-brand"
          }`}
        >
          <span>🗂️</span> 201 Files & Records
          {expiring.length > 0 && (
            <span className="rounded bg-amber-500/20 text-amber-900 dark:text-amber-200 px-1.5 py-0.2 text-[10px]">
              {expiring.length} Expiring
            </span>
          )}
        </Link>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: COMPANY HANDBOOK                                                   */}
      {/* ========================================================================= */}
      {tab === "handbook" && (
        <div className="space-y-6">
          {/* HR Oversight: Acknowledgment Tracking */}
          {hrHandbook && (
            <Card className="print:hidden bg-linear-to-r from-brand/5 to-surface space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2">
                <div>
                  <h2 className="font-bold text-ink">Employee Acknowledgment Tracking</h2>
                  <p className="text-xs text-muted">
                    {allAcks.length} of {totalEmployees} active personnel have officially acknowledged the handbook
                  </p>
                </div>
                <div className="text-right font-black text-lg text-brand">
                  {totalEmployees > 0 ? `${Math.round((allAcks.length / totalEmployees) * 100)}%` : "100%"}
                </div>
              </div>
              {allAcks.length > 0 && (
                <div className="max-h-36 overflow-y-auto divide-y divide-line text-xs">
                  {allAcks.map((a) => (
                    <div key={a.id} className="py-1.5 flex items-center justify-between text-muted">
                      <span className="font-medium text-ink">
                        {a.employee.firstName} {a.employee.lastName} ({a.employee.employeeNo})
                      </span>
                      <span>Acknowledged {formatDay(keyOfDbDate(a.signedAt))}</span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}

          {/* Interactive Paginated Book Reader with Random 1m-6m Reading Intervals per page */}
          <HandbookBookView
            organizationName={me.organization.name}
            sections={sections}
            myAck={myAck}
            employeeName={`${mine.firstName} ${mine.lastName}`}
            employeeNo={mine.employeeNo}
            employeeTitle={myPosition?.title ?? null}
          />

          {/* Official Sign-off Section: Shows Dual-Party Certificate if signed, or prominent Signing Pad if unsigned */}
          {myAck ? (
            <DualPartySignoffCertificate
              organizationName={me.organization.name}
              companyRepresentativeName={`${me.organization.name} HR Operations`}
              companyRepresentativeTitle="Corporate Compliance & Human Resources"
              employeeName={`${mine.firstName} ${mine.lastName}`}
              employeeTitle={myPosition?.title ?? "Employee"}
              employeeNo={mine.employeeNo}
              signatureImageUrl={handbookSignatureImage}
              signedAt={myAck.signedAt}
              timezone={settings.timezone}
            />
          ) : (
            <div id="sign-handbook-section" className="space-y-3">
              <AcknowledgeHandbookForm defaultName={`${mine.firstName} ${mine.lastName}`} />
            </div>
          )}

          {/* HR Add Chapter */}
          {hrHandbook && (
            <div className="print:hidden pt-6">
              <div className="mb-4">
                <InstallItHandbookButton installed={sections.some((s) => s.slug === "welcome-and-purpose")} />
              </div>
              <AddHandbookSectionForm />
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: EMPLOYMENT CONTRACTS                                              */}
      {/* ========================================================================= */}
      {tab === "contracts" && (
        <div className="space-y-6">
          {/* Contracts Overview Metrics */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Stat label="Total Contracts" value={contracts.length} />
            <Stat label="Signed & Authenticated" value={signedContractsCount} tone="success" />
            <Stat label="Issued & Pending Sign" value={issuedContractsCount} tone="warning" />
            <Stat label="Drafts" value={draftCountContractsCount(draftContractsCount)} />
          </div>

          {/* Contracts List */}
          <Card className="space-y-3 p-0">
            <div className="flex flex-wrap items-center justify-between gap-3 p-5 border-b border-line">
              <div>
                <h3 className="font-bold text-lg text-ink">Employment Agreements</h3>
                <p className="text-xs text-muted">
                  {hrContracts
                    ? "All generated and signed corporate agreements with dual-party authentication."
                    : "Your active and historical employment agreements."}
                </p>
              </div>
            </div>

            {contracts.length === 0 ? (
              <div className="p-8">
                <EmptyState
                  title="No employment contracts on file"
                  hint={hrContracts ? "Generate an agreement using the form below." : "Your HR office has not issued an agreement yet."}
                />
              </div>
            ) : (
              <ul className="divide-y divide-line">
                {contracts.map((c) => {
                  const badge = STATUS_BADGE[c.status] ?? STATUS_BADGE.DRAFT;
                  return (
                    <li key={c.id} className="flex flex-wrap items-center justify-between gap-4 p-5 transition hover:bg-bg/40">
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                          <Link href={`/contracts/${c.id}`} className="font-bold text-base text-ink hover:text-brand transition">
                            {c.title}
                          </Link>
                          <Badge tone={badge.tone}>{badge.label}</Badge>
                        </div>
                        <p className="text-xs text-muted">
                          Signatory: <strong className="text-ink">{c.employee.firstName} {c.employee.lastName}</strong> ({c.employee.employeeNo}) · {c.employee.position?.title ?? "Staff"} · Created {formatDay(keyOfDbDate(c.createdAt))}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <DocumentTranslateButton target={{ kind: "contract", id: c.id, title: c.title }} compact />
                        <Link
                          href={`/contracts/${c.id}`}
                          className="rounded-xl border border-line bg-surface px-4 py-2 text-xs font-semibold text-ink shadow-xs hover:border-brand hover:text-brand transition"
                        >
                          {c.status === "ISSUED" && c.employee.id === mine.id ? "✍️ Review & Sign" : "View Contract"}
                        </Link>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          {/* HR Contract Generator Form */}
          {hrContracts && (
            <Card className="space-y-4">
              <div>
                <h3 className="font-bold text-lg text-ink">Generate New Employment Contract</h3>
                <p className="text-xs text-muted">
                  Auto-injects employee names, residential addresses, job positions, and compensation. You can also upload any custom draft (.txt, .md).
                </p>
              </div>
              <GenerateContractForm
                employees={employeeOptions}
                companyName={me.organization.name}
              />
            </Card>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: CORPORATE POLICIES                                                */}
      {/* ========================================================================= */}
      {tab === "policies" && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold text-ink">Official Policies & Guidelines</h3>
              <p className="text-xs text-muted">
                User agreement, security regulations, code of conduct, and corporate privacy.
              </p>
            </div>
            {hrPolicies && (
              <nav aria-label="Policy list" className="flex gap-2 text-sm">
                {[{ label: "Current", view: "" }, { label: "Archived", view: "archived" }].map((t) => (
                  <Link
                    key={t.label}
                    href={`/documents?tab=policies${t.view ? `&view=${t.view}` : ""}`}
                    className={`rounded-lg px-3 py-1.5 font-medium ${
                      (t.view === "archived") === archivedPolicies ? "bg-brand text-brand-ink" : "border border-line text-muted hover:bg-bg"
                    }`}
                  >
                    {t.label}
                  </Link>
                ))}
              </nav>
            )}
          </div>

          <Card className="p-0">
            {policies.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  title={archivedPolicies ? "No archived policies" : "No policies yet"}
                  hint={archivedPolicies ? "Archived policies stay on record." : undefined}
                />
              </div>
            ) : (
              <ul className="divide-y divide-line">
                {policies.map((p) => (
                  <li key={p.id} className={`flex flex-wrap items-center justify-between gap-3 px-5 py-4 ${archivedPolicies ? "bg-bg/60 text-muted" : ""}`}>
                    <div className="min-w-0 space-y-0.5">
                      <Link href={`/policies/${p.id}`} className="font-semibold text-base hover:underline text-ink">
                        {p.title}
                      </Link>
                      <p className="text-xs text-muted">
                        {POLICY_KIND_LABEL[p.kind]} · version {p.version}{p.fileName ? " · PDF" : ""}{hrPolicies ? ` · signed by ${p._count.signatures} of ${policiesHeadcount}` : ""}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {archivedPolicies ? (
                        <Badge>Archived {p.archivedAt?.toISOString().slice(0, 10)}</Badge>
                      ) : !p.requiresSignature ? (
                        <Badge>For reading</Badge>
                      ) : p.signatures.length ? (
                        <Badge tone="success">Signed {p.signatures[0].createdAt.toISOString().slice(0, 10)}</Badge>
                      ) : (
                        <Badge tone="danger">Not signed</Badge>
                      )}
                      <DocumentTranslateButton target={{ kind: "policy", id: p.id, title: p.title }} compact />
                      <Link href={`/policies/${p.id}`} className="rounded-lg border border-line px-3 py-1 text-xs font-semibold hover:border-brand hover:text-brand transition">
                        Open
                      </Link>
                      {hrPolicies && (archivedPolicies ? <RestorePolicyButton id={p.id} /> : <ArchivePolicyButton id={p.id} />)}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {/* HR Publish Policy */}
          {hrPolicies && (
            <Card>
              <h2 className="mb-3 text-lg font-semibold">Publish a policy</h2>
              <PublishPolicyForm kinds={Object.entries(POLICY_KIND_LABEL).map(([value, label]) => ({ value, label }))} />
            </Card>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 4: 201 FILES & PERSONNEL RECORDS                                     */}
      {/* ========================================================================= */}
      {tab === "files" && (
        <div className="space-y-6">
          {hrDocs && (
            <form className="flex flex-wrap items-end gap-2" role="search">
              <label className="block min-w-0 flex-1 basis-56 text-sm font-medium">
                Whose 201 file
                <select name="employee" defaultValue={employeeId} className={inputClass}>
                  {peopleForFiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.lastName}, {p.firstName} · {p.employeeNo}{p.id === mine.id ? " (me)" : ""}
                    </option>
                  ))}
                </select>
              </label>
              <button className={buttonClass}>Open</button>
            </form>
          )}

          {hrDocs && expiring.length > 0 && (
            <Card className="space-y-2">
              <h2 className="text-lg font-semibold">
                Expiring within {SOON_DAYS} days <Badge tone="danger">{expiring.length}</Badge>
              </h2>
              <ul className="divide-y divide-line rounded-xl border border-line text-sm">
                {expiring.map((d) => (
                  <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
                    <span>
                      <span className="font-medium">{d.employee.firstName} {d.employee.lastName}</span> · {d.title}
                    </span>
                    <span className="flex items-center gap-2 text-muted">
                      {fmt(d.expiresOn!)} {docState(d) === "expired" ? <Badge tone="danger">Expired</Badge> : <Badge tone="warning">Soon</Badge>}
                      <Link href={`/documents?tab=files&employee=${d.employeeId}`} className="font-medium text-brand hover:underline">
                        Open file
                      </Link>
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {/* 201 File Checklist */}
          <Card className="scroll-mt-6 space-y-3">
            <span id="file201" aria-hidden />
            <div>
              <h2 className="text-lg font-semibold">201 file ({person?.firstName} {person?.lastName})</h2>
              <p className="text-sm text-muted">
                The personnel record every employee keeps with HR: IDs, clearances and government numbers.
              </p>
            </div>
            <File201 employeeId={employeeId} items={f201} mandatory={employeeId === mine.id && !hrDocs} />
          </Card>

          {/* Other Documents */}
          <Card className="space-y-3">
            <h2 className="text-lg font-semibold">Other uploaded documents</h2>
            {currentDocs.length === 0 ? (
              <EmptyState title="No documents yet" hint="Upload one below." />
            ) : (
              <ul className="divide-y divide-line rounded-xl border border-line">
                {currentDocs.map((d) => {
                  const s = docState(d);
                  const versions = olderDocs.filter((o) => o.title === d.title);
                  return (
                    <li key={d.id} className="px-3 py-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-medium">
                            {d.title} {d.version > 1 && <span className="text-xs font-normal text-muted">version {d.version}</span>}
                          </p>
                          <p className="text-sm text-muted">
                            {d.category} · {d.fileName} · {size(d.sizeBytes)}{d.expiresOn ? ` · expires ${fmt(d.expiresOn)}` : ""}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {s === "expired" && <Badge tone="danger">Expired</Badge>}
                          {s === "soon" && <Badge tone="warning">Expires soon</Badge>}
                          <DocumentTranslateButton target={{ kind: "employeeDocument", id: d.id, title: d.title }} compact />
                          <a
                            href={`/documents/${d.id}/file`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rounded-lg border border-line px-3 py-1.5 text-sm font-medium transition hover:bg-bg"
                          >
                            Open
                          </a>
                          {hrDocs && <ArchiveDocButton id={d.id} title={d.title} />}
                        </div>
                      </div>
                      {versions.length > 0 && (
                        <details className="mt-2 text-sm">
                          <summary className="cursor-pointer text-muted">Older versions ({versions.length})</summary>
                          <ul className="mt-1 space-y-1">
                            {versions.map((o) => (
                              <li key={o.id} className="flex flex-wrap items-center gap-2">
                                <span>Version {o.version} · {o.fileName} ·</span>
                                <a href={`/documents/${o.id}/file`} target="_blank" rel="noopener noreferrer" className="font-medium text-brand hover:underline">
                                  Open
                                </a>
                                <DocumentTranslateButton target={{ kind: "employeeDocument", id: o.id, title: `${d.title} (v${o.version})` }} compact />
                              </li>
                            ))}
                          </ul>
                        </details>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          {/* Upload Form */}
          <Card>
            <h2 className="mb-3 text-lg font-semibold">Upload a document</h2>
            <UploadForm employeeId={employeeId} categories={DOC_CATEGORIES.filter((c) => c !== FILE_201_CATEGORY)} />
          </Card>
        </div>
      )}
    </div>
  );
}

function draftCountContractsCount(n: number) {
  return n;
}
