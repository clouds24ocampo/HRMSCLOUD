import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { clearAttempts, isLimited, recordHit } from "@/lib/rate-limit";

const MAX_SIGNATURE = 700_000; // characters of a drawn signature as a data URL

// A drawn signature is a PNG data URL from the signing pad, or nothing. Anything else (a link, markup, a huge blob) is refused.
export const isSignatureImage = (v: string) => v.length <= MAX_SIGNATURE && /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(v);

// Signing needs the account password. Wrong guesses are limited, so an unattended signed-in screen cannot be used to guess it.
export async function confirmSigner(userId: string, form: FormData): Promise<{ error: string } | { signature: string | null }> {
  const password = String(form.get("password") ?? "");
  const signature = String(form.get("signature") ?? "");
  if (!password.trim()) return { error: "Enter your account password to sign." };
  if (signature && !isSignatureImage(signature)) return { error: "The signature picture could not be read. Draw it again." };
  const key = `sign:${userId}`;
  if (isLimited(key, 5)) return { error: "Too many wrong passwords. Try again in 15 minutes." };
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { passwordHash: true } });
  if (!(await bcrypt.compare(password, user.passwordHash))) {
    recordHit(key);
    return { error: "Authentication failed: the password is wrong. Your signature was not recorded." };
  }
  clearAttempts(key);
  return { signature: signature || null };
}
