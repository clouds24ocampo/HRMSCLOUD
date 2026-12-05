// In-memory, per-process rate limiter with bounded map size so IP-rotation floods cannot exhaust RAM.
// Move to DB/Redis if the app ever runs on more than one server.
const MAX_ENTRIES = 10_000;
const hits = new Map<string, { n: number; reset: number }>();

function pruneIfNeeded(now: number) {
  if (hits.size < MAX_ENTRIES) return;
  for (const [k, v] of hits) {
    if (v.reset < now) hits.delete(k);
  }
  // If still full under active distributed flood, evict oldest entries to cap memory strictly.
  if (hits.size >= MAX_ENTRIES) {
    const excess = hits.size - Math.floor(MAX_ENTRIES * 0.8);
    let removed = 0;
    for (const k of hits.keys()) {
      hits.delete(k);
      removed += 1;
      if (removed >= excess) break;
    }
  }
}

export function tooManyAttempts(key: string, max = 5, windowMs = 15 * 60_000) {
  const now = Date.now();
  const h = hits.get(key);
  if (!h || h.reset < now) {
    pruneIfNeeded(now);
    hits.set(key, { n: 1, reset: now + windowMs });
    return false;
  }
  h.n += 1;
  return h.n > max;
}

// Read-only check, plus a separate recorder: lets a caller count only successes.
export function isLimited(key: string, max: number) {
  const h = hits.get(key);
  return !!h && h.reset >= Date.now() && h.n >= max;
}

export function recordHit(key: string, windowMs = 15 * 60_000) {
  const now = Date.now();
  const h = hits.get(key);
  if (!h || h.reset < now) {
    pruneIfNeeded(now);
    hits.set(key, { n: 1, reset: now + windowMs });
  } else {
    h.n += 1;
  }
}

// Password checks: 3 wrong tries lock that account for 6 minutes, counted from the last wrong try.
export const LOGIN_MAX_TRIES = 3;
export const LOGIN_LOCK_MS = 6 * 60_000;
export const LOGIN_LOCKED = "Too many wrong passwords. Try again in 6 minutes.";

export function recordLoginFailure(key: string) {
  recordHit(key, LOGIN_LOCK_MS);
  const h = hits.get(key);
  if (h) h.reset = Date.now() + LOGIN_LOCK_MS;
}

export function clearAttempts(key: string) {
  hits.delete(key);
}
