"use server";

import { timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { audit } from "@/lib/audit";
import { getUser, SESSION_COOKIE } from "@/lib/auth";
import { needsMfa } from "@/lib/mfa";
import { prisma } from "@/lib/prisma";
import { tooManyAttempts } from "@/lib/rate-limit";
import { homeFor } from "@/lib/roles";
import { markMfaVerified } from "@/lib/session";
import { backupCodes, hashBackupCode, openSecret, sealSecret, totpStep } from "@/lib/totp";

export type MfaState = { error?: string; codes?: string[] } | undefined;

function backupHit(hashes: string[], code: string): boolean {
  const hashed = hashBackupCode(code);
  const given = Buffer.from(hashed);
  let hit = false;
  for (const h of hashes) {
    const saved = Buffer.from(h);
    if (saved.length === given.length && timingSafeEqual(saved, given)) hit = true;
  }
  return hit;
}

export async function confirmMfa(_: MfaState, form: FormData): Promise<MfaState> {
  const user = await getUser();
  if (!user) redirect("/login");
  if (!needsMfa(user.perms, user.totpEnabled)) redirect(homeFor(user.role.key));
  if (tooManyAttempts(`mfa:${user.id}`, 5, 15 * 60_000)) return { error: "Too many codes. Wait 15 minutes and try again." };
  if (!user.totpSecret) return { error: "Refresh the page and set up the authenticator again." };

  const code = String(form.get("code") ?? "");
  const usedBackup = backupHit(user.totpBackupHashes, code);
  const secret = openSecret(user.totpSecret);
  const step = totpStep(secret, code);
  // One conditional update decides, so the same code cannot pass twice, not even in two requests at once.
  const fresh = step !== null && (await prisma.user.updateMany({
    where: { id: user.id, OR: [{ totpLastStep: null }, { totpLastStep: { lt: step } }] },
    data: { totpLastStep: step },
  })).count === 1;
  if (step !== null && !fresh) return { error: "That code was already used. Wait for the next one." };
  if (!fresh && !usedBackup) {
    await audit(user.id, "mfa.failed", "User", user.id, undefined, user.organizationId);
    return { error: "That code is not right." };
  }

  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) redirect("/login");

  let codes: string[] | undefined;
  if (!user.totpEnabled) {
    codes = backupCodes();
    await prisma.user.update({
      where: { id: user.id },
      data: { totpEnabled: true, totpBackupHashes: codes.map(hashBackupCode) },
    });
  } else if (usedBackup) {
    const hashed = hashBackupCode(code);
    await prisma.user.update({
      where: { id: user.id },
      data: { totpBackupHashes: user.totpBackupHashes.filter((h) => h !== hashed) },
    });
  }
  // Always leave the secret sealed with the current TOTP_KEY.
  await prisma.user.update({ where: { id: user.id }, data: { totpSecret: sealSecret(secret) } });
  await markMfaVerified(token);
  await audit(user.id, user.totpEnabled ? "mfa.verified" : "mfa.enabled", "User", user.id, undefined, user.organizationId);
  if (codes) return { codes };
  redirect(homeFor(user.role.key));
}
