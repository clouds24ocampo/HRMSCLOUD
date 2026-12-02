import type { NextConfig } from "next";
import { networkInterfaces } from "node:os";
import path from "node:path";

// Phones on the same network open the dev server by this machine's LAN IP (e.g. 192.168.2.2).
// Next.js blocks dev scripts/HMR for hosts it doesn't know, so list every local IPv4 address.
const lanHosts = Object.values(networkInterfaces())
  .flat()
  .filter((n) => n && n.family === "IPv4" && !n.internal)
  .map((n) => n!.address);

const isDev = process.env.NODE_ENV !== "production";

// Enforced Content Security Policy:
// - Production blocks eval() completely; dev allows 'unsafe-eval' solely for Next.js HMR.
// - Allows OpenStreetMap embed frame & tiles required by /location live GPS tracking.
// - Omits upgrade-insecure-requests so plain-HTTP local LAN deployments continue to work.
const contentSecurityPolicy = [
  "default-src 'self'",
  isDev ? "script-src 'self' 'unsafe-inline' 'unsafe-eval'" : "script-src 'self' 'unsafe-inline'",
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

const nextConfig: NextConfig = {
  // Never advertise the framework stack in X-Powered-By responses.
  poweredByHeader: false,
  // Explicit workspace root silences the multi-lockfile warning when nested in HMRSv3.0
  turbopack: {
    root: path.resolve(process.cwd(), ".."),
  },
  // pdfkit reads its font files from disk at runtime: keep it out of the bundle.
  serverExternalPackages: ["pdfkit"],
  // The dev-only "N" badge sits on top of the phone bottom bar and blocks taps.
  devIndicators: false,
  // Uploads are posted through server actions. The applicant form sends two files at once (resume and valid ID),
  // each up to DOCUMENT_MAX_MB (10 by default), so allow room for both.
  experimental: { serverActions: { bodySizeLimit: "24mb" }, agentUpgrade: "security" },
  // Lets the dev server accept requests through the phone tunnel (npm run tunnel) and from phones on the LAN.
  allowedDevOrigins: ["*.trycloudflare.com", ...lanHosts],
  // Enterprise defense-in-depth HTTP security headers
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          // Browsers only honor HSTS over HTTPS, so plain-HTTP LAN development is unaffected.
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Content-Security-Policy", value: contentSecurityPolicy },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-DNS-Prefetch-Control", value: "off" },
          { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
          // Calls, chat photos, and GPS tracking need camera/mic/geolocation on this site only; lock down unused hardware APIs.
          {
            key: "Permissions-Policy",
            value: "camera=(self), microphone=(self), geolocation=(self), payment=(), usb=(), magnetometer=(), gyroscope=(), accelerometer=()",
          },
        ],
      },
      {
        source: "/api/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
          { key: "Cache-Control", value: "no-store" },
        ],
      },
    ];
  },
};

export default nextConfig;
