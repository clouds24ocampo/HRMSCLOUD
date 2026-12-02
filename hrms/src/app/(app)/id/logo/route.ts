import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { imageResponse, sniffType } from "@/lib/documents";
import { readFile } from "node:fs/promises";
import path from "node:path";

// The company logo shown on every ID card of the organization.
export async function GET() {
  const me = await requireUser("/id");
  const s = await prisma.idCardSettings.findUnique({ where: { organizationId: me.organizationId }, select: { logoKey: true } });
  let logoKey = s?.logoKey;

  // If no separate ID logo is uploaded, use the Super Admin photo (the superadmin is the company itself)
  if (!logoKey) {
    const superAdmin = await prisma.user.findFirst({
      where: { organizationId: me.organizationId, role: { key: "SUPER_ADMIN" }, employee: { photoKey: { not: null } } },
      select: { employee: { select: { photoKey: true } } },
    });
    logoKey = superAdmin?.employee?.photoKey ?? null;
  }

  if (logoKey) {
    return imageResponse(logoKey, me.organizationId);
  }

  // Fallback to static corporate logo
  try {
    const staticLogoPath = path.join(process.cwd(), "public", "logo.png");
    const staticBytes = await readFile(staticLogoPath);
    const type = sniffType(new Uint8Array(staticBytes));
    return new Response(new Uint8Array(staticBytes), {
      headers: {
        "Content-Type": type?.mime ?? "image/png",
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
