import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { findSession } from "@/lib/session";
import { homeFor } from "@/lib/roles";
import { canAccessPath, type Perm } from "@/lib/permissions";
import { isDbDown } from "@/lib/db-health";
import { config } from "@/lib/config";
import { mfaPending } from "@/lib/mfa";
import { orgContext } from "@/lib/tenant";

// Named like a PHP session on purpose: wrong-stack decoy for scanners (see src/lib/decoy.ts).
export const SESSION_COOKIE = "PHPSESSID";

// In production, cookies are secure by default, but allowed over plain HTTP if COOKIE_SECURE=false or APP_URL is http://
export function isCookieSecure(): boolean {
  if (config.cookieSecure !== undefined) return config.cookieSecure;
  if (config.appUrl.startsWith("http://")) return false;
  return config.isProduction;
}

export const getUser = cache(async () => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const user = await findSession(token);
    if (user) orgContext.enterWith(user.organizationId);
    return user;
  } catch (e) {
    if (isDbDown(e)) redirect("/unavailable"); // a clear page, not a stack trace
    throw e;
  }
});

// Public pages (landing, login, register): send real signed-in users to the dashboard.
export async function redirectIfSignedIn() {
  const u = await getUser();
  if (!u) return;
  if (mfaPending(u)) redirect("/mfa");
  redirect(homeFor(u.role.key));
}

// Call at the top of every protected page/action. Server-side check; proxy.ts is only a shortcut.
export async function requireUser(path: string) {
  const user = await getUser();
  if (!user) redirect(path === "/apply" || path.startsWith("/apply/") ? "/careers/login" : "/login");
  // Temporary password: nothing else is reachable until the user picks their own.
  if (user.mustChangePassword && path !== "/change-password") redirect("/change-password");
  if (!user.mustChangePassword && mfaPending(user) && path !== "/mfa") redirect("/mfa");
  if (!canAccessPath(user.role.key, user.perms, path)) redirect(user.role.key === "APPLICANT" ? "/apply" : "/dashboard?denied=1"); // /apply must not bounce back to itself
  return user;
}

// For actions that change data: the page rule, plus the one specific permission the change needs (opening a page is not enough).
export async function requirePerm(path: string, perm: Perm) {
  const user = await requireUser(path);
  if (!user.perms.has(perm)) redirect("/dashboard?denied=1");
  return user;
}
