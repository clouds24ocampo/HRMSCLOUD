import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { mfaPending } from "@/lib/mfa";
import { can } from "@/lib/permissions";
import { getOrgSettings } from "@/lib/settings";
import { loadEmployeeLocations } from "@/lib/location-tracker";
import { tooManyAttempts } from "@/lib/rate-limit";

/**
 * Live JSON feed of all employees' GPS locations, active trips, field work contexts, and daily trails.
 * Strictly restricted to Super Admin and accounts explicitly granted `location.track`.
 */
export async function GET(request: Request) {
  const me = await getUser();
  if (!me || mfaPending(me)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!can(me, "location.track")) {
    return NextResponse.json(
      { error: "Access Denied: You do not have permission to track employee GPS locations." },
      { status: 403 }
    );
  }
  if (tooManyAttempts(`loc-feed:user:${me.id}`, 90, 60_000)) {
    return NextResponse.json(
      { error: "Too many refresh requests. Please wait a moment." },
      { status: 429, headers: { "Retry-After": "60", "Cache-Control": "no-store" } }
    );
  }

  const url = new URL(request.url);
  const dayParam = url.searchParams.get("day") ?? undefined;
  const settings = await getOrgSettings(me.organizationId);
  const data = await loadEmployeeLocations(me.organizationId, settings.timezone, dayParam);

  return NextResponse.json(data, {
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}
