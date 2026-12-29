import { AsyncLocalStorage } from "node:async_hooks";

// The company id for the rest of this request. Database policies read it and hide every other company's rows.
export const orgContext = new AsyncLocalStorage<string>();
