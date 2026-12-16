import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { config } from "@/lib/config";
import { effectivePerms } from "@/lib/permissions";

const hash = (token: string) => createHash("sha256").update(token).digest("hex");
const ttlMs = () => config.sessionTtlHours * 3600_000;

export async function createSession(userId: string, mfaVerified = true) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + ttlMs());
  await prisma.session.create({
    data: { tokenHash: hash(token), userId, expiresAt, mfaVerified },
  });
  return { token, expiresAt };
}

// Sign-in keeps only this device. A stolen older cookie stops working the moment the real user signs in again.
export async function createSoleSession(userId: string, mfaVerified = true) {
  const created = await createSession(userId, mfaVerified);
  const revoked = await prisma.session.deleteMany({
    where: { userId, tokenHash: { not: hash(created.token) } },
  });
  return { ...created, revoked: revoked.count };
}

// Returns the active user + role, or null if token unknown/expired/disabled.
export async function findSession(token: string) {
  const s = await prisma.session.findUnique({
    where: { tokenHash: hash(token) },
    include: { user: { include: { role: true, organization: true } } },
  });
  if (!s || s.expiresAt < new Date() || !s.user.active) return null;
  // Itemized access: what the role gives, plus what was added for this account, minus what was taken away.
  return {
    ...s.user,
    mfaVerified: s.mfaVerified,
    perms: effectivePerms(s.user.role, s.user.grants, s.user.revokes) as ReadonlySet<string>,
  };
}

export async function markMfaVerified(token: string) {
  await prisma.session.updateMany({ where: { tokenHash: hash(token) }, data: { mfaVerified: true } });
}

// The password check before a time stamp. The unlock lives on the session, lasts a short window and is used once.
export async function setPunchUnlock(token: string, until: Date | null) {
  await prisma.session.updateMany({ where: { tokenHash: hash(token) }, data: { punchUnlockedUntil: until } });
}

export async function getPunchUnlock(token: string): Promise<Date | null> {
  const s = await prisma.session.findUnique({ where: { tokenHash: hash(token) }, select: { punchUnlockedUntil: true } });
  return s?.punchUnlockedUntil ?? null;
}

// After a password change: sign out every other device, keep this one.
export async function deleteOtherSessions(userId: string, keepToken: string) {
  await prisma.session.deleteMany({ where: { userId, tokenHash: { not: hash(keepToken) } } });
}

export async function deleteSession(token: string) {
  await prisma.session.deleteMany({ where: { tokenHash: hash(token) } });
}
