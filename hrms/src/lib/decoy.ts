/**
 * Wrong-stack decoy. Real stack: Next.js + Node. Fake stack: Apache + PHP on Ubuntu.
 * Obscurity is not a security control; real defences live in proxy.ts and auth.ts.
 * Keep these values in sync with Caddyfile.
 */
export const DECOY_SERVER = "Apache/2.4.58 (Ubuntu)";
export const DECOY_POWERED_BY = "PHP/8.3.6";

export const DECOY_HEADERS = {
  Server: DECOY_SERVER,
  "X-Powered-By": DECOY_POWERED_BY,
} as const;

/** Body Apache sends for a forbidden path. Same text for every blocked probe. */
export function apache403Html(host: string): string {
  const safeHost = host.replace(/[^a-zA-Z0-9.:-]/g, "");
  return `<!DOCTYPE HTML PUBLIC "-//IETF//DTD HTML 2.0//EN">
<html><head>
<title>403 Forbidden</title>
</head><body>
<h1>Forbidden</h1>
<p>You don't have permission to access this resource.</p>
<hr>
<address>${DECOY_SERVER} Server at ${safeHost || "localhost"} Port 443</address>
</body></html>
`;
}
