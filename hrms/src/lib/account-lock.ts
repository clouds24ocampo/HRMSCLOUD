import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";

// Wrong-password policy, kept on the account so it survives restarts and holds on every server:
//   3 wrong tries  -> locked 6 minutes
//   3 more         -> locked 12 minutes
//   3 more         -> locked 30 minutes, and every further 3 wrong tries lock another 30 minutes
// Never locked for good: a stranger who only knows an email must not be able to lock the real owner out until someone intervenes.
export const TRIES_PER_ROUND = 3;
export const LOCK_MINUTES = [6, 12, 30] as const;
export const LOCKED_BY_ADMIN = "This account is locked after too many wrong passwords. Ask your administrator to unlock it.";

// What a stranger at a sign-in form sees. Same words for a real account at any lock level and for a name that does not exist,
// so the form cannot be used to find out who has an account.
export const ANON_LOCKED = "Too many wrong passwords. Try again later, or ask your administrator.";

export type LockFields = { failedLogins: number; lockLevel: number; lockedUntil: Date | null; lockedAt: Date | null };

/** The message to show while the account is locked, or null when a password may be tried. */
export function lockMessage(u: Pick<LockFields, "lockedUntil" | "lockedAt">, now = new Date()): string | null {
  if (u.lockedAt) return LOCKED_BY_ADMIN;
  if (u.lockedUntil && u.lockedUntil > now) {
    const mins = Math.max(1, Math.ceil((u.lockedUntil.getTime() - now.getTime()) / 60_000));
    return `Too many wrong passwords. Try again in ${mins} minute${mins === 1 ? "" : "s"}.`;
  }
  return null;
}

/** For anonymous sign-in forms: the generic lock message, or null when a password may be tried. */
export const anonLockMessage = (u: Pick<LockFields, "lockedUntil" | "lockedAt">, now = new Date()): string | null => (lockMessage(u, now) ? ANON_LOCKED : null);

/** What the account looks like after one more wrong password. Pure, so it can be tested without a database. */
export function afterWrongPassword(u: LockFields, now = new Date()): LockFields {
  const failedLogins = u.failedLogins + 1;
  if (failedLogins < TRIES_PER_ROUND) return { ...u, failedLogins };
  const lockLevel = u.lockLevel + 1;
  const minutes = LOCK_MINUTES[Math.min(lockLevel, LOCK_MINUTES.length) - 1];
  return { failedLogins: 0, lockLevel, lockedUntil: new Date(now.getTime() + minutes * 60_000), lockedAt: null };
}

const LOCK_SELECT = { failedLogins: true, lockLevel: true, lockedUntil: true, lockedAt: true } as const;

// revokeSessions: only for guesses made while signed in (a stolen session guessing the password). A stranger at a sign-in form must not be able to sign the owner out.
export async function recordWrongPassword(userId: string, revokeSessions = false) {
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${"account-lock:" + userId}))`; // two guesses at once count as two
    const u = await tx.user.findUnique({ where: { id: userId }, select: LOCK_SELECT });
    if (!u) return;
    const next = afterWrongPassword(u);
    await tx.user.update({ where: { id: userId }, data: next });
    if (revokeSessions && next.lockLevel > u.lockLevel) await tx.session.deleteMany({ where: { userId } }); // locked while signed in: signed out everywhere
  });
}

/** A right password: the account is clean again. */
export async function clearWrongPasswords(userId: string) {
  await prisma.user.updateMany({
    where: { id: userId, OR: [{ failedLogins: { gt: 0 } }, { lockLevel: { gt: 0 } }, { lockedUntil: { not: null } }] },
    data: { failedLogins: 0, lockLevel: 0, lockedUntil: null },
  });
}

/** An administrator (or the unlock script) opens the account again. */
export function unlockAccount(userId: string) {
  return prisma.user.update({ where: { id: userId }, data: { failedLogins: 0, lockLevel: 0, lockedUntil: null, lockedAt: null } });
}

/** Password check for someone already signed in (time clock, signing, change password): same lock, same counting. */
export async function checkPassword(userId: string, passwordHash: string, password: string): Promise<{ ok: true } | { error: string }> {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: LOCK_SELECT });
  const locked = u && lockMessage(u);
  if (locked) return { error: locked };
  if (!(await bcrypt.compare(password, passwordHash))) {
    await recordWrongPassword(userId, true);
    return { error: "Wrong password." };
  }
  await clearWrongPasswords(userId);
  return { ok: true };
}
