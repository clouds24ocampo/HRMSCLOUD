import { prisma } from "@/lib/prisma";
import { getUser } from "@/lib/auth";
import { readStored, sniffType } from "@/lib/documents";
import { readFile } from "node:fs/promises";
import path from "node:path";

// Dynamically serves the official company logo.
// If the organization has a custom logo, or if the Super Admin uploaded a picture, it is served.
// Otherwise, it falls back to the static heraldic crest /logo.png.
export async function GET() {
  try {
    const user = await getUser();
    let orgId = user?.organizationId;

    if (!orgId) {
      // If not logged in, find the primary active organization
      const org = await prisma.organization.findFirst({
        orderBy: { createdAt: "asc" },
        select: { id: true },
      });
      orgId = org?.id;
    }

    if (orgId) {
      // 1. Check IdCardSettings logoKey
      const s = await prisma.idCardSettings.findUnique({
        where: { organizationId: orgId },
        select: { logoKey: true },
      });

      let logoKey = s?.logoKey;
      if (!logoKey && user) {
        // 2. Signed-in staff only: a person's photo is never served to visitors.
        // Check Super Admin employee's photoKey (the superadmin is the company itself)
        const superAdmin = await prisma.user.findFirst({
          where: {
            organizationId: orgId,
            role: { key: "SUPER_ADMIN" },
            employee: { photoKey: { not: null } },
          },
          select: { employee: { select: { photoKey: true } } },
        });
        logoKey = superAdmin?.employee?.photoKey ?? null;
      }

      if (logoKey) {
        const bytes = await readStored(logoKey, orgId);
        const type = bytes ? sniffType(new Uint8Array(bytes)) : null;
        if (bytes && type) {
          const headers: Record<string, string> = {
            "Content-Type": type.mime,
            "X-Content-Type-Options": "nosniff",
            "Cross-Origin-Resource-Policy": "same-origin",
            "Cache-Control": "private, max-age=60",
          };
          if (type.mime === "image/svg+xml") {
            headers["Content-Security-Policy"] = "default-src 'none'; style-src 'unsafe-inline'; sandbox";
          }
          return new Response(new Uint8Array(bytes), { headers });
        }
      }
    }

    // Static fallback: serve public/logo.png
    const staticLogoPath = path.join(process.cwd(), "public", "logo.png");
    const staticBytes = await readFile(staticLogoPath);
    return new Response(new Uint8Array(staticBytes), {
      headers: {
        "Content-Type": "image/png",
        "X-Content-Type-Options": "nosniff",
        "Cross-Origin-Resource-Policy": "same-origin",
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
