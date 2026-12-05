import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearAttempts, isLimited, LOGIN_LOCK_MS, LOGIN_MAX_TRIES, recordLoginFailure } from "@/lib/rate-limit";

describe("password lockout: 3 wrong tries, then 6 minutes", () => {
  const key = "test:login-lock";
  beforeEach(() => {
    vi.useFakeTimers();
    clearAttempts(key);
  });
  afterEach(() => {
    clearAttempts(key);
    vi.useRealTimers();
  });

  it("allows two wrong tries and locks on the third", () => {
    recordLoginFailure(key);
    recordLoginFailure(key);
    expect(isLimited(key, LOGIN_MAX_TRIES)).toBe(false);
    recordLoginFailure(key);
    expect(isLimited(key, LOGIN_MAX_TRIES)).toBe(true);
  });

  it("stays locked for the full 6 minutes after the last wrong try, then opens", () => {
    recordLoginFailure(key);
    vi.advanceTimersByTime(60_000);
    recordLoginFailure(key);
    vi.advanceTimersByTime(60_000);
    recordLoginFailure(key); // locked from here
    vi.advanceTimersByTime(LOGIN_LOCK_MS - 1000);
    expect(isLimited(key, LOGIN_MAX_TRIES)).toBe(true);
    vi.advanceTimersByTime(2000);
    expect(isLimited(key, LOGIN_MAX_TRIES)).toBe(false);
  });

  it("a right password clears the count", () => {
    recordLoginFailure(key);
    recordLoginFailure(key);
    clearAttempts(key);
    recordLoginFailure(key);
    expect(isLimited(key, LOGIN_MAX_TRIES)).toBe(false);
  });
});

import { afterWrongPassword, lockMessage, LOCKED_BY_ADMIN, type LockFields } from "@/lib/account-lock";

describe("account lock policy: 3 tries, 6 minutes, 3 tries, 12 minutes, then 30 minutes each round", () => {
  const now = new Date("2026-12-05T10:00:00Z");
  const clean: LockFields = { failedLogins: 0, lockLevel: 0, lockedUntil: null, lockedAt: null };
  const wrong = (u: LockFields, times: number) => Array.from({ length: times }).reduce<LockFields>((acc) => afterWrongPassword(acc, now), u);

  it("two wrong tries do not lock", () => {
    expect(lockMessage(wrong(clean, 2), now)).toBeNull();
  });

  it("the third wrong try locks for 6 minutes", () => {
    const u = wrong(clean, 3);
    expect(u.lockedUntil).toEqual(new Date(now.getTime() + 6 * 60_000));
    expect(lockMessage(u, now)).toMatch(/6 minutes/);
    expect(lockMessage(u, new Date(now.getTime() + 6 * 60_000 + 1))).toBeNull(); // opens after the wait
  });

  it("three more wrong tries lock for 12 minutes", () => {
    const afterWait = wrong(clean, 3);
    const u = wrong({ ...afterWait, lockedUntil: null }, 3);
    expect(u.lockLevel).toBe(2);
    expect(u.lockedUntil).toEqual(new Date(now.getTime() + 12 * 60_000));
    expect(u.lockedAt).toBeNull();
  });

  it("three more after that lock for 30 minutes, and every round after that is 30 minutes too", () => {
    const u = wrong({ ...wrong(clean, 6), lockedUntil: null }, 3);
    expect(u.lockedUntil).toEqual(new Date(now.getTime() + 30 * 60_000));
    expect(u.lockedAt).toBeNull();
    const later = wrong({ ...u, lockedUntil: null }, 3);
    expect(later.lockLevel).toBe(4);
    expect(later.lockedUntil).toEqual(new Date(now.getTime() + 30 * 60_000));
    expect(lockMessage(u, new Date(now.getTime() + 30 * 60_000 + 1))).toBeNull(); // it always opens by itself
  });

  it("an account an administrator locked by hand stays locked until unlocked", () => {
    expect(lockMessage({ lockedUntil: null, lockedAt: now }, new Date(now.getTime() + 365 * 86_400_000))).toBe(LOCKED_BY_ADMIN);
  });
});
