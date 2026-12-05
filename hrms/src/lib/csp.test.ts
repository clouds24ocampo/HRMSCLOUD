import { describe, expect, it } from "vitest";
import { buildCsp, newNonce } from "@/lib/csp";

describe("content security policy", () => {
  it("lets scripts run only with the request's nonce, never inline", () => {
    const n = newNonce();
    const script = buildCsp(n, false).split("; ").find((d) => d.startsWith("script-src"))!;
    expect(script).toContain(`'nonce-${n}'`);
    expect(script).not.toContain("'unsafe-inline'");
    expect(script).not.toContain("'unsafe-eval'");
  });
  it("allows eval only in development", () => {
    expect(buildCsp("x", true)).toContain("'unsafe-eval'");
  });
  it("gives every request a new nonce", () => {
    expect(newNonce()).not.toBe(newNonce());
  });
  it("blocks plugins and foreign form posts", () => {
    const csp = buildCsp("x", false);
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("form-action 'self'");
  });
});
