import { describe, expect, it } from "vitest";
import {
  computeExecutionSeal,
  LEGAL_CONSENT_CHECKBOX_TEXT,
  LEGAL_CONSENT_VERSION,
  LEGAL_ESIGN_DISCLOSURE,
} from "./legal-signature";

describe("R.A. 8792 legal electronic signature & execution seal", () => {
  it("exposes clear R.A. 8792 and Rules on Electronic Evidence legal consent copy", () => {
    expect(LEGAL_CONSENT_VERSION).toMatch(/^RA8792-/);
    expect(LEGAL_ESIGN_DISCLOSURE).toContain("8792");
    expect(LEGAL_ESIGN_DISCLOSURE).toContain("01-7-01-SC");
    expect(LEGAL_CONSENT_CHECKBOX_TEXT).toContain("R.A. 8792");
    expect(LEGAL_CONSENT_CHECKBOX_TEXT.toLowerCase()).toContain("legally binding");
  });

  it("computes a deterministic 64-char SHA-256 execution seal that changes if any input changes", () => {
    const base = {
      documentRef: "memo:abc123",
      contentHash: "deadbeef",
      signerUserId: "user_1",
      signedName: "Juan Dela Cruz",
      signedAt: "2026-12-01T09:00:00.000Z",
    };

    const seal1 = computeExecutionSeal(base);
    const seal2 = computeExecutionSeal({ ...base });
    const sealModifiedDoc = computeExecutionSeal({ ...base, contentHash: "cafebabe" });
    const sealModifiedSigner = computeExecutionSeal({ ...base, signedName: "Maria Clara" });

    expect(seal1).toMatch(/^[a-f0-9]{64}$/);
    expect(seal1).toBe(seal2);
    expect(seal1).not.toBe(sealModifiedDoc);
    expect(seal1).not.toBe(sealModifiedSigner);
  });
});
