// Content Security Policy, built per request. Scripts run only if they carry this request's random nonce
// (Next.js adds it to its own scripts), so a script injected through an XSS bug is blocked by the browser.
// Inline styles stay allowed: styles cannot run code, and the UI uses style attributes everywhere.
export function buildCsp(nonce: string, isDev: boolean): string {
  return [
    "default-src 'self'",
    // 'strict-dynamic': scripts the nonced bootstrap loads are trusted too. Dev needs eval for hot reload only.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: blob: https://cdn.21st.dev https://*.tile.openstreetmap.org",
    "frame-src 'self' https://www.openstreetmap.org",
    "media-src 'self' blob:",
    isDev ? "connect-src 'self' ws: wss:" : "connect-src 'self'",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
  ].join("; ");
}

export const newNonce = () => btoa(crypto.randomUUID());
