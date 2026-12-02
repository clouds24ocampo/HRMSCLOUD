import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { isBuiltInRole, rolePerms, ROLE_DEFAULTS } from "@/lib/permissions";
import { type RoleKey } from "@/lib/roles";
import { PageHeader } from "@/components/ui";
import { RoleEditor } from "../RoleForms";

export default async function RolePage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireUser("/admin/roles");
  const { id } = await params;
  const role = await prisma.role.findFirst({
    where: { id, key: { not: "APPLICANT" }, OR: [{ organizationId: null }, { organizationId: me.organizationId }] },
    include: { _count: { select: { users: { where: { organizationId: me.organizationId } } } } },
  });
  if (!role) notFound();

  const isBuiltIn = isBuiltInRole(role.key);
  const isSuperAdmin = role.key === "SUPER_ADMIN";
  const defaultPerms = isBuiltIn ? (ROLE_DEFAULTS[role.key as RoleKey] ?? []) : [];

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link href="/admin/roles" className="text-sm font-medium text-brand hover:underline">← Roles</Link>
      <PageHeader
        title={role.name}
        subtitle={
          isSuperAdmin
            ? "Built-in Super Administrator (Full Platform Access)"
            : isBuiltIn
            ? "Corporate Role · Permissions Fully Customizable as You Please"
            : "Custom Company Role"
        }
      />
      <RoleEditor
        id={role.id}
        name={role.name}
        description={role.description ?? ""}
        perms={rolePerms(role)}
        defaultPerms={defaultPerms}
        isBuiltIn={isBuiltIn}
        editable={!isSuperAdmin}
        people={role._count.users}
      />
    </div>
  );
}
