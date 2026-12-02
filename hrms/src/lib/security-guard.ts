/**
 * Enterprise defense-in-depth security guards for the HRMS edge proxy,
 * API routes, file upload validators, and authentication flows.
 *
 * Pure functions — zero external runtime dependencies, fully unit-tested.
 */

const BLOCKED_PATH_PREFIXES = [
  "/.env",
  "/.git",
  "/.svn",
  "/.hg",
  "/.aws",
  "/.ssh",
  "/.htaccess",
  "/.htpasswd",
  "/.ds_store",
  "/.well-known/security",
  "/wp-admin",
  "/wp-login",
  "/wp-content",
  "/wp-includes",
  "/xmlrpc.php",
  "/phpmyadmin",
  "/pma",
  "/adminer",
  "/cgi-bin",
  "/actuator",
  "/server-status",
  "/server-info",
  "/vendor/phpunit",
  "/boaform",
  "/docker-compose",
  "/package.json",
  "/package-lock.json",
  "/prisma",
];

const BLOCKED_EXTENSIONS_RE =
  /\.(?:php\d?|phtml|phar|asp|aspx|ashx|asmx|jsp|jspx|cgi|pl|py|rb|sh|bash|bat|cmd|ps1|exe|dll|sql|sqlite|db|bak|backup|old|orig|swp|swo|ini|conf|log|env|yml|yaml|toml|pem|key|crt|p12|pfx)$/i;

const TRAVERSAL_OR_CONTROL_RE =
  /(?:\.\.|%2e%2e|%252e|\\|%5c|%00|\0|[\x00-\x1f\x7f])/i;

/**
 * Detects automated vulnerability scanner probes, dotfile/secret harvesting,
 * CMS exploit paths, foreign script extensions, and path-traversal attempts.
 */
export function isSuspiciousProbePath(rawPathname: string): boolean {
  if (!rawPathname || rawPathname.length > 2048) return true;
  if (TRAVERSAL_OR_CONTROL_RE.test(rawPathname)) return true;

  let decoded = rawPathname;
  try {
    decoded = decodeURIComponent(rawPathname);
  } catch {
    // Malformed percent-encoding is itself a classic WAF evasion / probe pattern.
    return true;
  }

  if (TRAVERSAL_OR_CONTROL_RE.test(decoded)) return true;

  const lower = decoded.toLowerCase();

  for (const prefix of BLOCKED_PATH_PREFIXES) {
    if (lower === prefix || lower.startsWith(`${prefix}/`) || lower.startsWith(`${prefix}.`)) {
      return true;
    }
  }

  // Block hidden dotfiles anywhere in the path (e.g. /sub/.env, /app/.git/config),
  // except RFC 8615 /.well-known/acme-challenge or /.well-known/apple-app-site-association.
  const segments = lower.split("/").filter(Boolean);
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (seg.startsWith(".")) {
      const isAllowedWellKnown =
        i === 0 &&
        seg === ".well-known" &&
        segments.length >= 2 &&
        (segments[1] === "acme-challenge" || segments[1] === "apple-app-site-association");
      if (!isAllowedWellKnown) return true;
    }
  }

  if (BLOCKED_EXTENSIONS_RE.test(lower)) return true;

  return false;
}

export type OriginCheckHeaders = {
  origin: string | null;
  referer: string | null;
  host: string | null;
  forwardedHost?: string | null;
  secFetchSite?: string | null;
};

function normalizeHost(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const first = raw.split(",")[0]?.trim().toLowerCase();
  return first || null;
}

/**
 * Strict same-origin verification for state-changing API requests (POST/PUT/PATCH/DELETE).
 * Defends against Cross-Site Request Forgery (CSRF) even on plain HTTP LAN setups.
 */
export function isSameOriginRequest(h: OriginCheckHeaders): boolean {
  const fetchSite = h.secFetchSite?.trim().toLowerCase();
  if (fetchSite === "cross-site") return false;

  const expectedHosts = new Set<string>();
  const primary = normalizeHost(h.host);
  const forwarded = normalizeHost(h.forwardedHost);
  if (primary) expectedHosts.add(primary);
  if (forwarded) expectedHosts.add(forwarded);

  // If the request carries an Origin header (all modern browsers on POST/PUT/PATCH/DELETE),
  // its host MUST match the target host.
  if (h.origin) {
    if (h.origin.trim().toLowerCase() === "null") return false;
    try {
      const originHost = new URL(h.origin).host.toLowerCase();
      if (expectedHosts.size === 0 || !expectedHosts.has(originHost)) return false;
      return true;
    } catch {
      return false;
    }
  }

  // Fallback to Referer when Origin is absent.
  if (h.referer) {
    try {
      const refererHost = new URL(h.referer).host.toLowerCase();
      if (expectedHosts.size === 0 || !expectedHosts.has(refererHost)) return false;
      return true;
    } catch {
      return false;
    }
  }

  // Neither Origin nor Referer present: allow only if Sec-Fetch-Site is not cross-site
  // (already checked above) — permits legitimate same-origin server/health clients.
  return true;
}

const SVG_DANGEROUS_PATTERNS: readonly RegExp[] = [
  /<\s*script\b/i,
  /<\s*\/\s*script\b/i,
  /<\s*foreignobject\b/i,
  /<\s*iframe\b/i,
  /<\s*object\b/i,
  /<\s*embed\b/i,
  /<\s*applet\b/i,
  /<\s*meta\b/i,
  /<\s*base\b/i,
  /<\s*link\b/i,
  /<\s*set\b/i,
  /<\s*animate[a-z]*\b/i,
  /<!\s*entity\b/i,
  /<!\s*doctype\b/i,
  /\bon[a-z]{2,}\s*=/i,
  /(?:javascript|vbscript|livescript)\s*:/i,
  /data\s*:\s*(?:text\/html|application\/xhtml|image\/svg\+xml)/i,
  /expression\s*\(/i,
];

/**
 * Validates that an uploaded SVG image contains only static vector graphics
 * and no embedded scripts, event handlers, XXE/DOCTYPE declarations, or active URIs.
 */
export function isSafeSvg(bytes: Uint8Array): boolean {
  if (bytes.length === 0) return false;
  const text = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  // Reject null bytes inside SVG payloads
  if (text.includes("\0")) return false;
  for (const pattern of SVG_DANGEROUS_PATTERNS) {
    if (pattern.test(text)) return false;
  }
  return true;
}

/**
 * Prevents open-redirect vulnerabilities by allowing only relative same-origin paths.
 */
export function sanitizeRedirectPath(target: string | null | undefined, fallback = "/dashboard"): string {
  if (!target) return fallback;
  const trimmed = target.trim();
  if (!trimmed.startsWith("/")) return fallback;
  if (trimmed.startsWith("//") || trimmed.startsWith("/\\")) return fallback;
  if (/[\r\n\0]/.test(trimmed)) return fallback;
  return trimmed;
}

/**
 * Extracts a bounded, sanitized client IP string from request headers for rate-limiting.
 */
export function extractClientIp(getHeader: (name: string) => string | null): string {
  const forwarded = getHeader("x-forwarded-for")?.split(",")[0]?.trim();
  const realIp = getHeader("x-real-ip")?.trim();
  const raw = forwarded || realIp || "unknown-ip";
  return raw.slice(0, 64);
}
