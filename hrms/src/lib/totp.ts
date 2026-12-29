import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const ALPH = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

const devKey = () => scryptSync("dev-only-totp-key", "hrms-totp-v1", 32);

function keyBytes(): Buffer {
  const raw = process.env.TOTP_KEY;
  if (!raw || raw.length < 16) {
    if (process.env.NODE_ENV === "production") throw new Error("TOTP_KEY must be set to 16 or more characters in production");
    return devKey();
  }
  return scryptSync(raw, "hrms-totp-v1", 32);
}

export function generateSecret(): string {
  const bytes = randomBytes(20);
  let bits = "";
  for (const b of bytes) bits += b.toString(2).padStart(8, "0");
  let out = "";
  for (let i = 0; i < bits.length; i += 5) out += ALPH[parseInt(bits.slice(i, i + 5).padEnd(5, "0"), 2)];
  return out;
}

export function decodeBase32(secret: string): Buffer {
  const clean = secret.toUpperCase().replace(/=+$/g, "").replace(/[^A-Z2-7]/g, "");
  let bits = "";
  for (const c of clean) {
    const v = ALPH.indexOf(c);
    if (v >= 0) bits += v.toString(2).padStart(5, "0");
  }
  const bytes: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(bytes);
}

// RFC 6238, 6 digits, 30 second step, SHA-1.
export function totpCode(secret: string, at = Date.now()): string {
  const counter = Math.floor(at / 1000 / 30);
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const hmac = createHmac("sha1", decodeBase32(secret)).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0xf;
  const bin = ((hmac[offset] & 0x7f) << 24) | (hmac[offset + 1] << 16) | (hmac[offset + 2] << 8) | hmac[offset + 3];
  return String(bin % 1_000_000).padStart(6, "0");
}

// The 30-second step the code belongs to, or null when it is wrong. The caller refuses a step that was used before.
export function totpStep(secret: string, code: string, at = Date.now()): number | null {
  const cleaned = code.replace(/\s/g, "");
  if (!/^\d{6}$/.test(cleaned)) return null;
  const given = Buffer.from(cleaned);
  for (const skew of [-1, 0, 1]) {
    const expected = Buffer.from(totpCode(secret, at + skew * 30_000));
    if (expected.length === given.length && timingSafeEqual(expected, given)) return Math.floor(at / 1000 / 30) + skew;
  }
  return null;
}

export function sealSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyBytes(), iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), enc]).toString("base64url");
}

export function openSecret(sealed: string): string {
  const buf = Buffer.from(sealed, "base64url");
  const open = (key: Buffer) => {
    const decipher = createDecipheriv("aes-256-gcm", key, buf.subarray(0, 12));
    decipher.setAuthTag(buf.subarray(12, 28));
    return Buffer.concat([decipher.update(buf.subarray(28)), decipher.final()]).toString("utf8");
  };
  try {
    return open(keyBytes());
  } catch (e) {
    // Set up in development before TOTP_KEY existed. Never in production: this key is public. The next sign-in seals it again (confirmMfa).
    if (process.env.NODE_ENV !== "production" && process.env.TOTP_KEY) return open(devKey());
    throw e;
  }
}

export function hashBackupCode(code: string): string {
  return createHash("sha256").update(code.trim().toLowerCase()).digest("hex");
}

export function backupCodes(): string[] {
  return Array.from({ length: 8 }, () => randomBytes(4).toString("hex"));
}

export function otpauthUrl(email: string, secret: string): string {
  return `otpauth://totp/Quantum%20Cloud%20H.R.M.S.:${encodeURIComponent(email)}?secret=${secret}&issuer=Quantum%20Cloud%20H.R.M.S.&algorithm=SHA1&digits=6&period=30`;
}
