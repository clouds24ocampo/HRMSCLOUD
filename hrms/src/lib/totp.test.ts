import { afterEach, describe, expect, it, vi } from "vitest";
import { openSecret, sealSecret, totpCode, totpStep } from "./totp";

// RFC 6238 SHA-1 test vector. Secret is the ASCII string "12345678901234567890".
const RFC_SECRET = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";

afterEach(() => vi.unstubAllEnvs());

describe("totp", () => {
  it("matches the RFC vector for 59 seconds", () => {
    expect(totpCode(RFC_SECRET, 59_000)).toBe("287082");
  });
  it("accepts the current code and the next step, and rejects a wrong one", () => {
    const now = 1_700_000_000_000;
    const step = Math.floor(now / 30_000);
    expect(totpStep(RFC_SECRET, totpCode(RFC_SECRET, now), now)).toBe(step);
    expect(totpStep(RFC_SECRET, totpCode(RFC_SECRET, now + 30_000), now)).toBe(step + 1);
    expect(totpStep(RFC_SECRET, "000000", now)).toBeNull();
  });
  it("seals a secret so it can be opened again", () => {
    const sealed = sealSecret(RFC_SECRET);
    expect(sealed).not.toContain(RFC_SECRET);
    expect(openSecret(sealed)).toBe(RFC_SECRET);
  });
  it("opens a secret sealed with the development key in development only", () => {
    vi.stubEnv("TOTP_KEY", "");
    const sealed = sealSecret(RFC_SECRET);
    vi.stubEnv("TOTP_KEY", "a-real-key-of-enough-length");
    expect(openSecret(sealed)).toBe(RFC_SECRET);
    vi.stubEnv("NODE_ENV", "production");
    expect(() => openSecret(sealed)).toThrow();
  });
});
