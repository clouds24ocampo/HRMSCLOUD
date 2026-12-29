import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import { PrismaClient } from "@/generated/prisma/client";
import { config } from "@/lib/config";
import { orgContext } from "@/lib/tenant";

// Reuse one client across dev hot-reloads, but refresh if new models were generated.
const g = globalThis as unknown as { prismaBase?: PrismaClient; prismaRev?: number };
const REV = 5;

if (g.prismaBase && g.prismaRev !== REV) g.prismaBase = undefined;

function tenantPool(connectionString: string) {
  const pool = new pg.Pool({ connectionString });
  const origConnect = pool.connect.bind(pool) as (...args: unknown[]) => unknown;
  const armed = new WeakSet<pg.PoolClient>();

  // orgId is read when the connection is asked for: a pool callback can run inside another request's context.
  const arm = async (client: pg.PoolClient, orgId: string | undefined) => {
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
        .then(() => done(err), (e: Error) => done(e)); // could not be reset: throw the connection away, never reuse it
    };
  };

  pool.connect = ((cb?: (err: Error | undefined, client: pg.PoolClient, done: (err?: Error) => void) => void) => {
    const orgId = orgContext.getStore();
    if (typeof cb === "function") {
      return origConnect((err: Error | undefined, client: pg.PoolClient, done: (err?: Error) => void) => {
        if (err || !client) return cb(err, client, done);
        arm(client, orgId).then(() => {
          // pool.query() gives the connection back through client.release, not through done: both must reset it.
          client.release = wrapDone(client, done) as typeof client.release;
          cb(undefined, client, client.release);
        }, (e: Error) => { done(e); cb(e, client, () => {}); });
      });
    }
    return (origConnect() as Promise<pg.PoolClient>).then(async (client) => {
      await arm(client, orgId).catch((e: Error) => { client.release(e); throw e; });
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

// Prisma merges findUnique calls made in the same tick into one query, even when they come from different requests. That one query
// would run as the first request's company and hide the others' rows, so merging is off. Private API: fail loudly if it moves.
const loader = (base as unknown as { _requestHandler?: { dataloader?: { options?: { batchBy?: unknown } } } })._requestHandler?.dataloader?.options;
if (typeof loader?.batchBy !== "function") throw new Error("Prisma changed its query batching: check tenant isolation in src/lib/prisma.ts.");
loader.batchBy = () => undefined;

export const prisma = base;

if (!config.isProduction) {
  g.prismaBase = base;
  g.prismaRev = REV;
}
