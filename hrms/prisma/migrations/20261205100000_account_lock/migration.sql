-- Wrong-password lock kept per account: 3 wrong tries lock for 6 minutes, 3 more for 12 minutes, then until an administrator unlocks it.
ALTER TABLE "User" ADD COLUMN "failedLogins" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "User" ADD COLUMN "lockLevel" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "User" ADD COLUMN "lockedUntil" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN "lockedAt" TIMESTAMP(3);
