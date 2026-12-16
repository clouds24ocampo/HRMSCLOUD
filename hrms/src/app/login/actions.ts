"use server";

import bcrypt from "bcryptjs";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { createSoleSession, deleteSession } from "@/lib/session";
import { isCookieSecure, SESSION_COOKIE } from "@/lib/auth";
import { isLimited, LOGIN_MAX_TRIES, recordHit, recordLoginFailure } from "@/lib/rate-limit";
import { ANON_LOCKED, anonLockMessage, clearWrongPasswords, recordWrongPassword } from "@/lib/account-lock";
import { findLoginUser } from "@/lib/login-user";
import { homeFor } from "@/lib/roles";
import { needsMfa } from "@/lib/mfa";
import { orgContext } from "@/lib/tenant";
import { effectivePerms } from "@/lib/permissions";
import { DB_DOWN_MESSAGE, isDbDown } from "@/lib/db-health";

export type FormState = { error?: string; ok?: string } | undefined;

// The sign-in name is an email, a username, or an employee number.
const schema = z.object({
  email: z.union([
    z.string().email(),
    z.string().regex(/^[a-zA-Z0-9._-]{2,60}$/, "Enter a valid email, username, or employee ID."),
  ]),
  password: z.string().min(1, "Password is required."),
});

// Compared when the user is unknown so response time does not reveal which accounts exist.
const DUMMY_HASH = "$2b$12$.8/s7sFJBbRqj2ALc2LmZOUc5Gee/y.W2KgmsEwT0Uf259A/eA1FW";

export async function login(prev: FormState, form: FormData): Promise<FormState> {
  try {
    return await loginInner(prev, form);
  } catch (e) {
    if (isDbDown(e)) return { error: DB_DOWN_MESSAGE };
    throw e; // includes the redirect after a successful sign-in
  }
}

async function loginInner(_: FormState, form: FormData): Promise<FormState> {
  const parsed = schema.safeParse({
    email: String(form.get("email") ?? "").trim().toLowerCase(),
    password: form.get("password"),
  });
  if (!parsed.success) return { error: "Enter your email, username, or employee ID, and your password." };
  const { email, password } = parsed.data;

  // The client address is only a second limit: a proxy header can be forged, so the per-account limit is the one that protects.
  let clientIp = "unknown-ip";
  try {
    const h = await headers();
    clientIp = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown-ip";
  } catch {
    // headers unavailable in certain environments
  }
  const ipKey = clientIp === "unknown-ip" ? null : `ip:${clientIp}`;

  const user = await findLoginUser(email);
  // Counted per account, so switching between email, username and employee number does not give extra tries.
  const accountKey = `login:${user?.id ?? email}`;
  // A real account is locked in the database (3 tries, 6 minutes, 3 tries, 12 minutes, then until an administrator unlocks it).
  // A name that matches no account gets the same 3 tries, kept in memory.
  const locked = user ? anonLockMessage(user) : isLimited(accountKey, LOGIN_MAX_TRIES) ? ANON_LOCKED : null;
  if (locked) return { error: locked };
  if (ipKey && isLimited(ipKey, 25)) return { error: "Too many login attempts from this network. Try again in 15 minutes." };

  const valid = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !valid || !user.active) {
    // Only failures are counted, once each.
    if (user) await recordWrongPassword(user.id);
    else recordLoginFailure(accountKey);
    if (ipKey) recordHit(ipKey);
    await audit(user?.id ?? null, "login.failed", "User", user?.id, { identifier: email }, user?.organizationId);
    return { error: "Wrong email, username or password." };
  }

  // Applicants have their own sign-in on the careers page. Checked after the password, so this never reveals who has an account.
  if (user.role.key === "APPLICANT") {
    return { error: "This sign-in is for staff. Applicants sign in on the careers page." };
  }

  orgContext.enterWith(user.organizationId);
  await clearWrongPasswords(user.id); // the address counter stays: one good password must not reset guesses against other accounts

  const privileged = needsMfa(effectivePerms(user.role, user.grants, user.revokes), user.totpEnabled);
  const { token, expiresAt, revoked } = await createSoleSession(user.id, !privileged);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isCookieSecure(),
    path: "/",
    expires: expiresAt,
  });

  await audit(user.id, "login.success", "User", user.id, { identifier: email, otherSessionsRevoked: revoked }, user.organizationId);
  redirect(user.mustChangePassword ? "/change-password" : privileged ? "/mfa" : homeFor(user.role.key));
}

export async function logout() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await deleteSession(token);
  jar.delete(SESSION_COOKIE);
  redirect("/login");
}
