import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import { PrismaClient } from "@/generated/prisma/client";
import { config } from "@/lib/config";
import { currentOrg, orgContext, runOnDb } from "@/lib/tenant";

// Reuse one client across dev hot-reloads, but refresh if new models were generated.
const g = globalThis as unknown as { prismaBase?: PrismaClient; prismaRev?: number };
const REV = 4;

if (g.prismaBase && g.prismaRev !== REV) g.prismaBase = undefined;

function tenantPool(connectionString: string) {
  const pool = new pg.Pool({ connectionString });
  const origConnect = pool.connect.bind(pool) as (...args: unknown[]) => unknown;
  const armed = new WeakSet<pg.PoolClient>();

  const arm = async (client: pg.PoolClient) => {
    const orgId = currentOrg();
    if (!orgId) return;
    await client.query("SELECT set_config('app.organization_id', $1, false)", [orgId]);
    await client.query("SET ROLE hrms_app");
    armed.add(client);
  };

  const wrapDone = (client: pg.PoolClient, done: (err?: Error) => void) => {
    if (!armed.has(client)) return done;
    const raw = client.query.bind(client);
    let busy = false;
    return (err?: Error) => {
      if (busy) return;
      busy = true;
      armed.delete(client);
      raw("RESET ROLE")
        .then(() => raw("SELECT set_config('app.organization_id', '', false)"))
        .catch(() => undefined)
        .finally(() => done(err));
    };
  };

  pool.connect = ((cb?: (err: Error | undefined, client: pg.PoolClient, done: (err?: Error) => void) => void) => {
    if (typeof cb === "function") {
      return origConnect((err: Error | undefined, client: pg.PoolClient, done: (err?: Error) => void) => {
        if (err || !client) return cb(err, client, done);
        arm(client).then(() => cb(undefined, client, wrapDone(client, done))).catch((e: Error) => cb(e, client, done));
      });
    }
    return (origConnect() as Promise<pg.PoolClient>).then(async (client) => {
      await arm(client);
      const origRelease = client.release.bind(client);
      client.release = wrapDone(client, origRelease) as typeof client.release;
      return client;
    });
  }) as typeof pool.connect;

  return pool;
}

const base =
  g.prismaBase ??
  new PrismaClient({
    adapter: new PrismaPg(tenantPool(config.databaseUrl)),
  });

const gated = {
  async $allOperations({ args, query }: { args: unknown; query: (args: unknown) => Promise<unknown> }) {
    return runOnDb(orgContext.getStore(), () => query(args));
  },
};

// The extension is runtime-only. Call sites keep the generated PrismaClient type.
const extended = base.$extends({
  client: {
    $transaction(fn: never, options?: never) {
      return runOnDb(orgContext.getStore(), () => base.$transaction(fn, options));
    },
  },
  query: {
    $allModels: gated,
    // Top-level raw queries take a plain function; only $allModels takes { $allOperations }.
    $queryRaw: gated.$allOperations,
    $queryRawUnsafe: gated.$allOperations,
    $executeRaw: gated.$allOperations,
    $executeRawUnsafe: gated.$allOperations,
  },
  // Prisma's extension callback types disagree with a shared gate; the cast keeps TransactionClient assignable.
} as never);

export const prisma = extended as unknown as PrismaClient;

if (!config.isProduction) {
  g.prismaBase = base;
  g.prismaRev = REV;
}
