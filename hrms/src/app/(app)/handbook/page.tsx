import { can } from "@/lib/permissions";
import { Icon, ICON_INLINE } from "@/components/Icon";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { getMyEmployee } from "@/lib/employees";
import { getOrgSettings } from "@/lib/settings";
import { ensureHandbook } from "@/lib/handbook";
import { formatDay, keyOfDbDate } from "@/lib/time";
import { Badge, Card, PageHeader } from "@/components/ui";
import { PrintButton } from "@/components/PrintButton";
import { AddHandbookSectionForm, AcknowledgeHandbookForm, InstallItHandbookButton } from "./HandbookForms";
import { HandbookBookView } from "./HandbookBookView";
import { DualPartySignoffCertificate } from "@/components/DualPartySignoff";

export default async function HandbookPage() {
  const me = await requireUser("/handbook");
  const settings = await getOrgSettings(me.organizationId);
  const mine = await getMyEmployee(me, settings.timezone);
  const hr = can(me, "handbook.manage");

  // Automatically seed standard handbook chapters if not yet created
  await ensureHandbook(me.organizationId, me.organization.name, me.organization.categoryKey);

  // Fetch sections and acknowledgment status
  const [sections, myAck, allAcks, totalEmployees, myPosition] = await Promise.all([
    prisma.handbookSection.findMany({
      where: { organizationId: me.organizationId },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.handbookAcknowledgment.findUnique({
      where: { employeeId_version: { employeeId: mine.id, version: 1 } },
    }),
    hr
      ? prisma.handbookAcknowledgment.findMany({
          where: { organizationId: me.organizationId, version: 1 },
          include: { employee: { select: { firstName: true, lastName: true, employeeNo: true } } },
          orderBy: { signedAt: "desc" },
        })
      : [],
    hr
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

  let employeeSignatureImage: string | null = null;
  if (myAck?.note) {
    try {
      const parsed = JSON.parse(myAck.note);
      if (parsed && typeof parsed === "object" && parsed.signatureImage) {
        employeeSignatureImage = parsed.signatureImage;
      }
    } catch {
      // plain text note
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <PageHeader
          title="Company Employee Handbook"
          subtitle="Official policies, working hours, attendance standards, progressive discipline, leaves, and employee code of conduct."
          action={
            myAck ? (
              <Badge tone="success">
                <Icon name="ok" className={ICON_INLINE} /> Acknowledged on {formatDay(keyOfDbDate(myAck.signedAt))}
              </Badge>
            ) : (
              <Badge tone="warning">Acknowledgment Pending</Badge>
            )
          }
        />
        <div className="flex items-center gap-2">
          <Link
            href="/contracts"
            className="rounded-xl border border-line bg-surface px-4 py-2 text-sm font-semibold shadow-sm hover:border-brand hover:text-brand transition"
          >
            <Icon name="contract" className={ICON_INLINE} /> Employment Contracts
          </Link>
          <PrintButton />
        </div>
      </div>

      {/* HR Oversight: Acknowledgment Tracking */}
      {hr && (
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

      {/* Interactive Paginated Book Reader */}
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
          signatureImageUrl={employeeSignatureImage}
          signedAt={myAck.signedAt}
          timezone={settings.timezone}
        />
      ) : (
        <div id="sign-handbook-section" className="space-y-3">
          <AcknowledgeHandbookForm defaultName={`${mine.firstName} ${mine.lastName}`} />
        </div>
      )}

      {/* HR Add Chapter */}
      {hr && (
        <div className="print:hidden pt-6">
          <div className="mb-4">
            <InstallItHandbookButton installed={sections.some((s) => s.slug === "welcome-and-purpose")} />
          </div>
          <AddHandbookSectionForm />
        </div>
      )}
    </div>
  );
}
