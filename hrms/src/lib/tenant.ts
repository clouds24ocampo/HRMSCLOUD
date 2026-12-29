import { AsyncLocalStorage } from "node:async_hooks";
import { workAsyncStorage } from "next/dist/server/app-render/work-async-storage.external";

// The company id for the rest of this request. Database policies read it and hide every other company's rows.
export const orgContext = new AsyncLocalStorage<string>();

// enterWith() inside an awaited function (getUser) is lost when that function returns, so the page or action that called it would run
// without a company. Next.js keeps one work store per request, the same object everywhere in it: the company is remembered against that.
// Internal Next.js module: tenant-rls.test.ts and the build fail if it moves.
const byRequest = new WeakMap<object, string>();

export function enterOrg(organizationId: string) {
  const request = workAsyncStorage.getStore();
  if (request) byRequest.set(request, organizationId);
  else orgContext.enterWith(organizationId);
}

export function currentOrg(): string | undefined {
  const request = workAsyncStorage.getStore();
  return orgContext.getStore() ?? (request && byRequest.get(request));
}
