import { createHash } from "node:crypto";
import { confirmSigner, isSignatureImage } from "@/lib/sign-confirm";
import { requestEvidence } from "@/lib/device";
import { sniffType } from "@/lib/documents";
import {
  LEGAL_CONSENT_CHECKBOX_TEXT,
  LEGAL_CONSENT_VERSION,
  LEGAL_ESIGN_CONSENT_TEXT,
  LEGAL_ESIGN_CONSENT_VERSION,
  LEGAL_ESIGN_DISCLOSURE,
  LEGAL_ESIGN_DISCLOSURE_POINTS,
  LEGAL_ESIGN_STATUTE,
  type LegalSignatureRecord,
} from "@/lib/legal-signature-constants";

export {
  LEGAL_CONSENT_CHECKBOX_TEXT,
  LEGAL_CONSENT_VERSION,
  LEGAL_ESIGN_CONSENT_TEXT,
  LEGAL_ESIGN_CONSENT_VERSION,
  LEGAL_ESIGN_DISCLOSURE,
  LEGAL_ESIGN_DISCLOSURE_POINTS,
  LEGAL_ESIGN_STATUTE,
  type LegalSignatureRecord,
};

/**
 * Computes a deterministic SHA-256 execution seal binding the signer, consent version,
 * document reference/hash, and exact execution timestamp together for tamper-evidence.
 */
export function computeExecutionSeal(input: {
  documentRef: string;
  contentHash?: string | null;
  signerUserId: string;
  signedName: string;
  signedAt: string;
  consentVersion?: string;
}): string {
  const payload = [
    input.consentVersion ?? LEGAL_CONSENT_VERSION,
    input.documentRef,
    input.contentHash ?? "",
    input.signerUserId,
    input.signedName.trim(),
    input.signedAt,
  ].join("|");
  return createHash("sha256").update(payload).digest("hex");
}

/**
 * Builds a complete, tamper-evident R.A. 8792 LegalSignatureRecord from verified signer metadata.
 */
export function buildLegalSignatureRecord(input: {
  signedName: string;
  signerEmployeeNo?: string | null;
  signerTitle?: string | null;
  signatureImage: string;
  documentContent: string;
  signerUserId?: string;
  ipAddress?: string | null;
  userAgent?: string | null;
  signedAt?: string;
}): LegalSignatureRecord {
  const signedAt = input.signedAt ?? new Date().toISOString();
  const documentHash = createHash("sha256").update(input.documentContent).digest("hex");
  const sealHash = computeExecutionSeal({
    documentRef: documentHash.slice(0, 24),
    contentHash: documentHash,
    signerUserId: input.signerUserId ?? input.signerEmployeeNo ?? input.signedName,
    signedName: input.signedName,
    signedAt,
    consentVersion: LEGAL_ESIGN_CONSENT_VERSION,
  });
  return {
    signedName: input.signedName.trim(),
    signerEmployeeNo: input.signerEmployeeNo ?? null,
    signerTitle: input.signerTitle ?? null,
    signatureImage: input.signatureImage,
    signedAt,
    ipAddress: input.ipAddress ?? null,
    userAgent: input.userAgent ?? null,
    consentVersion: LEGAL_ESIGN_CONSENT_VERSION,
    consentAccepted: true,
    legalConsentAccepted: true,
    authMethod: "PASSWORD_BCRYPT",
    documentHash,
    sealHash,
  };
}

/**
 * Validates all legal consent and authentication elements of an electronic signature submission:
 * 1. Typed full legal name (3–120 chars)
 * 2. Explicit R.A. 8792 electronic signature legal consent checkbox ("agree" = "on")
 * 3. Drawn PNG signature image (> 200 bytes, verified PNG magic bytes)
 * 4. Account password verification (bcrypt + rate-limited)
 * 5. Captures IP, User-Agent, timestamp, and computes SHA-256 execution seal.
 */
export async function verifyLegalSignatureSubmission(
  userId: string,
  form: FormData,
  options: {
    documentRef: string;
    contentHash?: string | null;
    signerEmployeeNo?: string | null;
    signerTitle?: string | null;
  }
): Promise<{ error: string } | { record: LegalSignatureRecord; pngBytes: Uint8Array }> {
  const signedName = String(form.get("signedName") ?? "").trim();
  if (signedName.length < 3 || signedName.length > 120) {
    return { error: "Type your full legal name (3 to 120 characters) to sign." };
  }

  const agree = form.get("agree");
  const legalConsent = form.get("legalConsent");
  if (agree !== "on") {
    return { error: "Tick the legal consent box to affirm your electronic signature under R.A. 8792." };
  }
  if (legalConsent !== null && legalConsent !== "on") {
    return { error: "Tick the R.A. 8792 Electronic Signature Legal Consent checkbox before signing." };
  }

  const signer = await confirmSigner(userId, form);
  if ("error" in signer) return { error: signer.error };
  if (!signer.signature || !isSignatureImage(signer.signature)) {
    return { error: "Draw your handwritten signature inside the signature box before submitting." };
  }

  const base64 = signer.signature.split(",")[1] ?? "";
  const pngBytes = new Uint8Array(Buffer.from(base64, "base64"));
  if (sniffType(pngBytes)?.mime !== "image/png" || pngBytes.length < 200) {
    return { error: "Please draw a clear, complete signature inside the signature box." };
  }

  const ev = await requestEvidence();
  const signedAt = new Date().toISOString();
  const documentHash =
    options.contentHash ?? createHash("sha256").update(options.documentRef).digest("hex");
  const sealHash = computeExecutionSeal({
    documentRef: options.documentRef,
    contentHash: documentHash,
    signerUserId: userId,
    signedName,
    signedAt,
    consentVersion: LEGAL_ESIGN_CONSENT_VERSION,
  });

  return {
    pngBytes,
    record: {
      signedName,
      signerEmployeeNo: options.signerEmployeeNo ?? null,
      signerTitle: options.signerTitle ?? null,
      signatureImage: signer.signature,
      signedAt,
      ipAddress: ev.ipAddress,
      userAgent: ev.userAgent,
      consentVersion: LEGAL_ESIGN_CONSENT_VERSION,
      consentAccepted: true,
      legalConsentAccepted: true,
      authMethod: "PASSWORD_BCRYPT",
      documentHash,
      sealHash,
    },
  };
}
