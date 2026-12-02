import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { config } from "@/lib/config";

// Reuse one client across dev hot-reloads, but refresh if new models were generated.
const g = globalThis as unknown as { prisma?: PrismaClient };

// Invalidate stale in-memory client if schema additions occurred during dev
if (
  g.prisma &&
  (!("incentive" in g.prisma) ||
    !("contract" in g.prisma) ||
    !("dtrApproval" in g.prisma) ||
    !("disciplinaryAction" in g.prisma) ||
    !("leaveCreditGrant" in g.prisma) ||
    !("emergencyContactName" in ((g.prisma as unknown as { employee?: { fields?: Record<string, unknown> } }).employee?.fields ?? {})))
) {
  g.prisma = undefined;
}

export const prisma =
  g.prisma ??
  new PrismaClient({
    adapter: new PrismaPg({ connectionString: config.databaseUrl }),
  });

if (!config.isProduction) g.prisma = prisma;
