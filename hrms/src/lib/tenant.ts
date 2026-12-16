import { AsyncLocalStorage } from "node:async_hooks";

// The company id for the rest of this request. Database policies read it and hide every other company's rows.
export const orgContext = new AsyncLocalStorage<string>();

// Prisma's query engine calls back into the driver outside the async context, so the company id is kept here
// and queries take turns. One query at a time keeps two companies from sharing that slot.
let activeOrg: string | undefined;
let depth = 0;
let tail: Promise<void> = Promise.resolve();

export function currentOrg(): string | undefined {
  return activeOrg;
}

export function runOnDb<T>(orgId: string | undefined, fn: () => Promise<T>): Promise<T> {
  if (depth > 0) return fn();
  const prev = tail;
  let release: () => void = () => {};
  tail = new Promise<void>((resolve) => {
    release = resolve;
  });
  return prev.then(async () => {
    activeOrg = orgId;
    depth += 1;
    try {
      return await fn();
    } finally {
      depth -= 1;
      activeOrg = undefined;
      release();
    }
  });
}
