import QRCode from "qrcode";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { needsMfa } from "@/lib/mfa";
import { prisma } from "@/lib/prisma";
import { homeFor } from "@/lib/roles";
import { generateSecret, openSecret, otpauthUrl, sealSecret } from "@/lib/totp";
import { MfaForm } from "./MfaForm";

export const dynamic = "force-dynamic";

export default async function MfaPage() {
  const user = await getUser();
  if (!user) redirect("/login");
  if (user.mustChangePassword) redirect("/change-password");
  if (!needsMfa(user.perms, user.totpEnabled) || (user.mfaVerified && user.totpEnabled)) redirect(homeFor(user.role.key));

  let sealed = user.totpSecret;
  if (!sealed) {
    sealed = sealSecret(generateSecret());
    await prisma.user.update({ where: { id: user.id }, data: { totpSecret: sealed } });
  }
  const secret = openSecret(sealed);
  const qr = user.totpEnabled ? null : await QRCode.toDataURL(otpauthUrl(user.email, secret), { margin: 1, width: 220 });
  return (
    <main className="flex min-h-dvh items-start justify-center bg-bg px-4 py-8 sm:items-center">
      <MfaForm enabled={user.totpEnabled} qr={qr} secret={user.totpEnabled ? null : secret} home={homeFor(user.role.key)} />
    </main>
  );
}
