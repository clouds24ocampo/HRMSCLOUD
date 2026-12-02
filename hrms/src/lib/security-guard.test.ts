import { describe, expect, it } from "vitest";
import {
  extractClientIp,
  isSameOriginRequest,
  isSafeSvg,
  isSuspiciousProbePath,
  sanitizeRedirectPath,
} from "./security-guard";

describe("isSuspiciousProbePath", () => {
  it("allows normal HRMS routes and static assets", () => {
    expect(isSuspiciousProbePath("/")).toBe(false);
    expect(isSuspiciousProbePath("/login")).toBe(false);
    expect(isSuspiciousProbePath("/dashboard")).toBe(false);
    expect(isSuspiciousProbePath("/api/health")).toBe(false);
    expect(isSuspiciousProbePath("/api/location/ping")).toBe(false);
    expect(isSuspiciousProbePath("/api/company-logo")).toBe(false);
    expect(isSuspiciousProbePath("/logo.png")).toBe(false);
    expect(isSuspiciousProbePath("/.well-known/acme-challenge/token123")).toBe(false);
  });

  it("blocks dotfile and secret harvesting probes", () => {
    expect(isSuspiciousProbePath("/.env")).toBe(true);
    expect(isSuspiciousProbePath("/.env.local")).toBe(true);
    expect(isSuspiciousProbePath("/.git/config")).toBe(true);
    expect(isSuspiciousProbePath("/sub/.env")).toBe(true);
    expect(isSuspiciousProbePath("/.aws/credentials")).toBe(true);
    expect(isSuspiciousProbePath("/package.json")).toBe(true);
    expect(isSuspiciousProbePath("/prisma/schema.prisma")).toBe(true);
  });

  it("blocks CMS/admin scanner probes and foreign script extensions", () => {
    expect(isSuspiciousProbePath("/wp-admin")).toBe(true);
    expect(isSuspiciousProbePath("/wp-login.php")).toBe(true);
    expect(isSuspiciousProbePath("/phpmyadmin/index.php")).toBe(true);
    expect(isSuspiciousProbePath("/xmlrpc.php")).toBe(true);
    expect(isSuspiciousProbePath("/shell.php")).toBe(true);
    expect(isSuspiciousProbePath("/backup.sql")).toBe(true);
    expect(isSuspiciousProbePath("/config.bak")).toBe(true);
    expect(isSuspiciousProbePath("/cgi-bin/test.cgi")).toBe(true);
    expect(isSuspiciousProbePath("/actuator/env")).toBe(true);
  });

  it("blocks path traversal, encoded traversal, null bytes, and malformed encoding", () => {
    expect(isSuspiciousProbePath("/../etc/passwd")).toBe(true);
    expect(isSuspiciousProbePath("/%2e%2e/etc/passwd")).toBe(true);
    expect(isSuspiciousProbePath("/%252e%252e/secret")).toBe(true);
    expect(isSuspiciousProbePath("/api/test%00.png")).toBe(true);
    expect(isSuspiciousProbePath("/\\windows\\system32")).toBe(true);
    expect(isSuspiciousProbePath("/%E0%A4%A")).toBe(true);
  });
});

describe("isSameOriginRequest", () => {
  it("allows matching Origin or Referer against Host or X-Forwarded-Host", () => {
    expect(
      isSameOriginRequest({
        origin: "https://hrms.company.com",
        referer: null,
        host: "hrms.company.com",
        secFetchSite: "same-origin",
      })
    ).toBe(true);

    expect(
      isSameOriginRequest({
        origin: "http://192.168.2.2:3300",
        referer: null,
        host: "192.168.2.2:3300",
        secFetchSite: "same-origin",
      })
    ).toBe(true);

    expect(
      isSameOriginRequest({
        origin: "https://demo.trycloudflare.com",
        referer: null,
        host: "localhost:3300",
        forwardedHost: "demo.trycloudflare.com",
        secFetchSite: "same-origin",
      })
    ).toBe(true);

    expect(
      isSameOriginRequest({
        origin: null,
        referer: "http://localhost:3300/dtr",
        host: "localhost:3300",
        secFetchSite: "same-origin",
      })
    ).toBe(true);
  });

  it("blocks cross-origin, null origin, and Sec-Fetch-Site cross-site CSRF attempts", () => {
    expect(
      isSameOriginRequest({
        origin: "https://evil.attacker.test",
        referer: null,
        host: "hrms.company.com",
        secFetchSite: "cross-site",
      })
    ).toBe(false);

    expect(
      isSameOriginRequest({
        origin: "null",
        referer: null,
        host: "hrms.company.com",
      })
    ).toBe(false);

    expect(
      isSameOriginRequest({
        origin: null,
        referer: "https://evil.attacker.test/phish",
        host: "hrms.company.com",
      })
    ).toBe(false);

    expect(
      isSameOriginRequest({
        origin: null,
        referer: null,
        host: "hrms.company.com",
        secFetchSite: "cross-site",
      })
    ).toBe(false);
  });
});

describe("isSafeSvg", () => {
  const enc = (s: string) => new TextEncoder().encode(s);

  it("accepts clean static vector logos", () => {
    const cleanSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#1e3a8a"/><circle cx="50" cy="50" r="30" fill="#fff"/></svg>`;
    expect(isSafeSvg(enc(cleanSvg))).toBe(true);
  });

  it("blocks SVG stored XSS payloads, event handlers, javascript URIs, and XXE", () => {
    expect(isSafeSvg(enc(`<svg><script>alert(1)</script></svg>`))).toBe(false);
    expect(isSafeSvg(enc(`<svg onload="fetch('https://evil.test')"></svg>`))).toBe(false);
    expect(isSafeSvg(enc(`<svg><a href="javascript:alert(1)"><text>x</text></a></svg>`))).toBe(false);
    expect(isSafeSvg(enc(`<svg><foreignObject><body onload="alert(1)"/></foreignObject></svg>`))).toBe(false);
    expect(isSafeSvg(enc(`<!DOCTYPE svg [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><svg>&xxe;</svg>`))).toBe(false);
    expect(isSafeSvg(enc(`<svg><iframe src="https://evil.test"/></svg>`))).toBe(false);
    expect(isSafeSvg(enc(`<svg><image href="data:text/html,<script>alert(1)</script>"/></svg>`))).toBe(false);
  });
});

describe("sanitizeRedirectPath", () => {
  it("allows internal relative paths and rejects open redirects", () => {
    expect(sanitizeRedirectPath("/dashboard")).toBe("/dashboard");
    expect(sanitizeRedirectPath("/employees/123?tab=profile")).toBe("/employees/123?tab=profile");
    expect(sanitizeRedirectPath("https://evil.test")).toBe("/dashboard");
    expect(sanitizeRedirectPath("//evil.test/login")).toBe("/dashboard");
    expect(sanitizeRedirectPath("/\\evil.test")).toBe("/dashboard");
    expect(sanitizeRedirectPath("/ok\r\nSet-Cookie: evil=1")).toBe("/dashboard");
  });
});

describe("extractClientIp", () => {
  it("extracts first x-forwarded-for IP and bounds length", () => {
    expect(extractClientIp((k) => (k === "x-forwarded-for" ? "203.0.113.5, 10.0.0.1" : null))).toBe("203.0.113.5");
    expect(extractClientIp((k) => (k === "x-real-ip" ? "198.51.100.2" : null))).toBe("198.51.100.2");
    expect(extractClientIp(() => null)).toBe("unknown-ip");
    const longHeader = "a".repeat(200);
    expect(extractClientIp((k) => (k === "x-real-ip" ? longHeader : null)).length).toBe(64);
  });
});
