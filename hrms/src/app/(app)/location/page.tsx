import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { getOrgSettings } from "@/lib/settings";
import { dayKey } from "@/lib/time";
import { loadEmployeeLocations } from "@/lib/location-tracker";
import { PageHeader, ghostClass } from "@/components/ui";
import { LiveLocationTracker } from "./LiveLocationTracker";

export default async function EmployeeLocationPage({
  searchParams,
}: {
  searchParams: Promise<{ employee?: string; day?: string }>;
}) {
  const me = await requireUser("/location");
  if (!can(me, "location.track")) {
    redirect("/dashboard?denied=1");
  }

  const sp = await searchParams;
  const settings = await getOrgSettings(me.organizationId);
  const tz = settings.timezone;
  const today = dayKey(new Date(), tz);
  const initial = await loadEmployeeLocations(me.organizationId, tz, sp.day);
  const isSuperAdmin = me.role.key === "SUPER_ADMIN";

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        title="Live Employee GPS & Field Location"
        subtitle="Track live GPS coordinates, active official trips, field / client-site work, and daily movement trails in real time."
        action={
          <div className="flex flex-wrap gap-2">
            <Link href="/location/rooms" className={ghostClass}>
              🏠 Team Camera Rooms
            </Link>
            {isSuperAdmin && (
              <>
                <Link href="/admin/users" className={ghostClass}>
                  🔑 Grant Access to Users
                </Link>
                <Link href="/admin/roles" className={ghostClass}>
                  Manage Roles
                </Link>
              </>
            )}
          </div>
        }
      />

      <LiveLocationTracker
        initialDay={initial.day}
        todayKey={today}
        timezone={tz}
        initialGeneratedAt={initial.generatedAt}
        initialEmployees={initial.employees}
        initialSelectedEmployeeId={sp.employee}
      />
    </div>
  );
}
