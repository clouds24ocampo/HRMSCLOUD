import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getMyEmployee } from "@/lib/employees";
import { idCardFor } from "@/lib/id-card";
import { can } from "@/lib/permissions";
import { QuantumCloudIdStudio } from "./IdStudio";

// HR and Super Admin ID Studio. The Super Admin controls the annual color themes.
export default async function IdDesignPage() {
  const me = await requireUser("/id/design");
  const mine = await getMyEmployee(me);
  const isSuperAdmin = me.role.key === "SUPER_ADMIN";
  const canManageTemplate = isSuperAdmin || can(me, "id.manage");

  if (!canManageTemplate) notFound();

  const preview = await idCardFor(me.organizationId, mine.id, { revealNumbers: true });

  if (!preview) {
    return (
      <div className="mx-auto max-w-6xl p-6 text-center text-muted">
        Employee profile or organization ID card configuration could not be loaded.
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex items-center justify-between">
        <Link href="/id" className="text-sm font-medium text-muted hover:text-ink">
          ← Digital ID Card
        </Link>
        <span className="text-xs font-semibold uppercase tracking-wider text-muted">
          Quantum Cloud Holographic ID Studio
        </span>
      </div>

      <QuantumCloudIdStudio
        key={`${preview.employeeNo ?? mine.id}_${preview.photoUrl ?? "no-photo"}`}
        initialCard={preview}
        isSuperAdmin={isSuperAdmin}
        canManageTemplate={canManageTemplate}
      />
    </div>
  );
}

