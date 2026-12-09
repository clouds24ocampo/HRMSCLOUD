import { can } from "@/lib/permissions";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CONTRACT_STATUS_BADGE as STATUS_BADGE } from "@/lib/labels";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { getMyEmployee } from "@/lib/employees";
import { formatDay, keyOfDbDate } from "@/lib/time";
import { Badge } from "@/components/ui";
import { IssueContractButton, PrintButton, RestoreContractButton, SignContractForm, VoidContractButton } from "../ContractForms";
import { ContractBookView } from "./ContractBookView";
import { DualPartySignoffCertificate } from "@/components/DualPartySignoff";

export default async function ContractDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ lang?: string }>;
}) {
  const me = await requireUser("/contracts");
  const { id } = await params;
  const sp = await searchParams;
  const mine = await getMyEmployee(me);
  const hr = can(me, "contracts.manage");

  const contract = await prisma.contract.findFirst({
    where: {
      id,
      organizationId: me.organizationId,
      ...(hr ? {} : { employeeId: mine.id }),
    },
    include: {
      employee: {
        include: {
          position: true,
          department: true,
          user: true,
        },
      },
      organization: true,
    },
  });

  if (!contract) return notFound();

  const isSigner = contract.employee.userId === me.id;
  const canSign = isSigner && contract.status === "ISSUED";
  const badge = STATUS_BADGE[contract.status] ?? STATUS_BADGE.DRAFT;

  let employeeSignatureImage: string | null = null;
  if (contract.signatureNote) {
    try {
      const parsed = JSON.parse(contract.signatureNote);
      if (parsed && typeof parsed === "object" && parsed.signatureImage) {
        employeeSignatureImage = parsed.signatureImage;
      }
    } catch {
      // plain text note
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Navigation & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href="/contracts"
          className="text-sm font-semibold text-muted hover:text-brand transition flex items-center gap-1"
        >
          ← Back to Contracts
        </Link>
        <div className="flex items-center gap-2">
          <PrintButton />
          {hr && contract.status === "DRAFT" && (
            <IssueContractButton contractId={contract.id} />
          )}
          {hr && contract.status !== "VOID" && (
            <VoidContractButton contractId={contract.id} />
          )}
          {hr && contract.status === "VOID" && (
            <RestoreContractButton contractId={contract.id} />
          )}
        </div>
      </div>

      {/* Contract Metadata Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <h1 className="text-2xl font-bold text-ink">{contract.title}</h1>
          <p className="text-xs text-muted mt-1">
            Created {formatDay(keyOfDbDate(contract.createdAt))} · Employee: {contract.employee.firstName} {contract.employee.lastName} ({contract.employee.employeeNo})
          </p>
        </div>
        <Badge tone={badge.tone}>{badge.label}</Badge>
      </div>

      {/* Interactive Paginated Contract Book Reader with Dual-Party Running Footers */}
      <ContractBookView
        contractId={contract.id}
        title={contract.title}
        body={contract.body}
        organizationName={contract.organization.name}
        status={contract.status}
        signedAt={contract.signedAt}
        signatureNote={contract.signatureNote}
        employeeName={`${contract.employee.firstName} ${contract.employee.lastName}`}
        employeeNo={contract.employee.employeeNo}
        employeeTitle={contract.employee.position?.title ?? null}
        canSign={canSign}
        initialLang={sp.lang === "tl" ? "tl" : "en"}
      />

      {/* Status Notice for HR / Admin when viewing unsigned employee contracts */}
      {!canSign && contract.status === "DRAFT" && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs font-medium text-amber-900 dark:text-amber-200">
          ℹ️ This contract is currently in <strong>DRAFT</strong> status. Click the <strong>Issue Contract</strong> button above to release it to <strong>{contract.employee.firstName} {contract.employee.lastName}</strong> for electronic signing.
        </div>
      )}
      {!canSign && contract.status === "ISSUED" && (
        <div className="rounded-xl border border-blue-500/30 bg-blue-500/10 p-4 text-xs font-medium text-blue-900 dark:text-blue-200">
          ℹ️ This contract is <strong>ISSUED</strong> and currently awaiting electronic signature & password authentication from <strong>{contract.employee.firstName} {contract.employee.lastName}</strong>.
        </div>
      )}

      {/* Official Sign-off Section: Shows Dual-Party Certificate if signed, or prominent Signing Pad if unsigned */}
      {contract.status === "SIGNED" ? (
        <DualPartySignoffCertificate
          organizationName={contract.organization.name}
          companyRepresentativeName={`${contract.organization.name} Authorized Officer`}
          companyRepresentativeTitle="Human Resources & Legal Counsel"
          employeeName={`${contract.employee.firstName} ${contract.employee.lastName}`}
          employeeTitle={contract.employee.position?.title ?? "Employee"}
          employeeNo={contract.employee.employeeNo}
          signatureImageUrl={employeeSignatureImage}
          signedAt={contract.signedAt}
        />
      ) : canSign ? (
        <div id="sign-contract-section" className="space-y-3">
          <SignContractForm
            contractId={contract.id}
            title={contract.title}
            defaultName={`${contract.employee.firstName} ${contract.employee.lastName}`}
          />
        </div>
      ) : null}
    </div>
  );
}
