import { NextResponse, type NextRequest } from "next/server";
import { isSameOriginRequest, isSuspiciousProbePath } from "@/lib/security-guard";
import { buildCsp, newNonce } from "@/lib/csp";
import { apache403Html, DECOY_HEADERS } from "@/lib/decoy";

// Pages anyone may open. Signed-in users are sent to the dashboard by redirectIfSignedIn() in the page itself:
// a cookie alone may be stale (expired, or revoked by a password change), and redirecting on it would loop.
const PUBLIC = ["/", "/login", "/register", "/unavailable", "/careers", "/careers/register", "/careers/login", "/presentation", "/how-it-works", "/presentation/Quantum-Cloud-HRMS-Presentation.pptx", "/presentation/Quantum-Cloud-HRMS-Presentation.pdf"];

// Safe static public file extensions served from /public (dotfile & script probes are already rejected first).
const SAFE_STATIC_EXT_RE = /\.(?:png|jpe?g|webp|gif|svg|ico|woff2?|ttf|css|js|map|webmanifest|txt)$/i;

const STATE_CHANGING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

// Edge request firewall + optimistic session redirect. Authoritative auth & RBAC checks still run in requireUser() / requirePerm().
export function proxy(req: NextRequest) {
  // One nonce per request: Next.js reads it from the request headers and stamps its own scripts with it.
  const nonce = newNonce();
  const csp = buildCsp(nonce, process.env.NODE_ENV !== "production");
  const headers = new Headers(req.headers);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", csp);
  const res = route(req, () => NextResponse.next({ request: { headers } }));
  res.headers.set("Content-Security-Policy", csp);
  for (const [k, v] of Object.entries(DECOY_HEADERS)) res.headers.set(k, v);
  return res;
}

function route(req: NextRequest, pass: () => NextResponse) {
  const { pathname } = req.nextUrl;

  // 1. Block vulnerability scanners, dotfile/secret harvesters, foreign script probes, and path-traversal attempts.
  if (isSuspiciousProbePath(pathname)) {
    return new NextResponse(apache403Html(req.headers.get("host") ?? ""), {
      status: 403,
      headers: {
        "Content-Type": "text/html; charset=iso-8859-1",
        "X-Robots-Tag": "noindex, nofollow, noarchive",
        "Cache-Control": "no-store",
      },
    });
  }

  // 2. Allow safe static assets in /public through without cookie checks.
  if (SAFE_STATIC_EXT_RE.test(pathname)) {
    return pass();
  }

  // 3. Enforce strict same-origin CSRF protection on all state-changing /api/* endpoints.
  if (pathname.startsWith("/api/")) {
    if (STATE_CHANGING_METHODS.has(req.method.toUpperCase())) {
      const allowed = isSameOriginRequest({
        origin: req.headers.get("origin"),
        referer: req.headers.get("referer"),
        host: req.headers.get("host"),
        forwardedHost: req.headers.get("x-forwarded-host"),
        secFetchSite: req.headers.get("sec-fetch-site"),
      });
      if (!allowed) {
        return NextResponse.json(
          { error: "Cross-origin request blocked." },
          { status: 403, headers: { "Cache-Control": "no-store" } }
        );
      }
    }
    return pass();
  }

  // 4. Optimistic session check for protected pages (authoritative validation happens in requireUser()).
  const hasCookie = req.cookies.has("PHPSESSID");
  const isPublic = PUBLIC.includes(pathname);
  if (!isPublic && !hasCookie) {
    return NextResponse.redirect(
      new URL(pathname === "/apply" || pathname.startsWith("/apply/") ? "/careers/login" : "/login", req.url)
    );
  }

  // 5. Prevent search engines from indexing internal authenticated HRMS pages.
  if (!isPublic) {
    const res = pass();
    res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
    return res;
  }

  return pass();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
