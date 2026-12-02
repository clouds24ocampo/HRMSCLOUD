// Client-safe constants & types for R.A. 8792 Electronic Signature Legal Consent.
// Imported by client signature forms without pulling in Node crypto/prisma server modules.

export const LEGAL_ESIGN_CONSENT_VERSION = "RA8792-v2026.1";
export const LEGAL_CONSENT_VERSION = LEGAL_ESIGN_CONSENT_VERSION;

export const LEGAL_ESIGN_STATUTE =
  "Republic Act No. 8792 (Philippine Electronic Commerce Act of 2000, Secs. 7–11) & Rules on Electronic Evidence (A.M. No. 01-7-01-SC)";

export const LEGAL_ESIGN_DISCLOSURE =
  "Under the Philippine Electronic Commerce Act of 2000 (Republic Act No. 8792, Sections 7–11) and the Rules on Electronic Evidence (A.M. No. 01-7-01-SC), your electronic signature—authenticated with your typed legal name, handwritten signature capture, account password verification, timestamp, IP address, and SHA-256 integrity seal—carries the same legal validity, enforceability, and admissibility as a handwritten wet-ink signature.";

export const LEGAL_ESIGN_DISCLOSURE_POINTS: readonly string[] = [
  "Voluntary Electronic Execution: You expressly consent to execute and receive HR records, contracts, policies, coaching memos, NTEs, and decisions in electronic form.",
  "Legal Equivalence: Your drawn signature combined with typed legal name and account password verification has the same legal force and effect as a wet-ink signature.",
  "Evidentiary Integrity & Non-Repudiation: Your signature is permanently sealed with a SHA-256 hash, exact timestamp, IP address, and audit log entry.",
  "Right to Retain Copies: You may print or request a certified paper copy of any electronically signed HR document from HR at any time.",
];

export const LEGAL_ESIGN_CONSENT_TEXT =
  "Legal Electronic Signature Consent (R.A. 8792): I voluntarily consent to execute this document electronically. I affirm that I have read and understood it in full, that this electronic signature is my authentic signature, and that it is legally binding to the same extent as my handwritten signature.";

export const LEGAL_CONSENT_CHECKBOX_TEXT = LEGAL_ESIGN_CONSENT_TEXT;

export type LegalSignatureRecord = {
  signedName: string;
  signerEmployeeNo?: string | null;
  signerTitle?: string | null;
  signatureImage: string;
  signedAt: string;
  ipAddress: string | null;
  userAgent: string | null;
  consentVersion: string;
  consentAccepted: true;
  legalConsentAccepted: true;
  authMethod: "PASSWORD_BCRYPT";
  documentHash?: string;
  sealHash: string;
};
