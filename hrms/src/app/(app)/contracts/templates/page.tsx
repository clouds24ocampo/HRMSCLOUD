import { requireUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { redirect } from "next/navigation";
import { TemplateStudio } from "./TemplateStudio";

export const metadata = {
  title: "Contract Template Studio & Inspector | Quantum Cloud H.R.M.S.",
};

export default async function ContractTemplatesPage() {
  const me = await requireUser("/contracts");
  if (!can(me, "contracts.manage")) {
    redirect("/contracts");
  }

  const isSuperAdmin = me.role.key === "SUPER_ADMIN";

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <TemplateStudio isSuperAdmin={isSuperAdmin} />
    </div>
  );
}
