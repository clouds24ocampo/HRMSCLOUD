import { describe, expect, it } from "vitest";
import {
  addCalendarDays,
  decodeDecisionEnvelope,
  decodeMemoEnvelope,
  decodeRecipientResponse,
  encodeDecisionEnvelope,
  encodeMemoEnvelope,
  encodeRecipientResponse,
  generateMemoReferenceNo,
  HR_MEMO_TEMPLATES,
} from "./disciplinary-envelope";
import { buildLegalSignatureRecord } from "./legal-signature";

describe("HR Memos, Coaching, NTE & Progressive Discipline envelope helpers", () => {
  it("calculates DOLE 5-calendar-day NTE response deadlines accurately across month boundaries", () => {
    expect(addCalendarDays("2026-11-28", 5)).toBe("2026-12-03");
    expect(addCalendarDays("2026-12-29", 5)).toBe("2027-01-03");
    expect(addCalendarDays("2026-02-25", 5)).toBe("2026-03-02");
  });

  it("round-trips structured memo, response, and decision envelopes with legal signatures", () => {
    const issuerSig = buildLegalSignatureRecord({
      signedName: "Maria Santos",
      signerEmployeeNo: "EMP-0002",
      signerTitle: "HR Manager",
      signatureImage: "data:image/png;base64,AAAA",
      documentContent: "NTE-20261201",
      ipAddress: "127.0.0.1",
      userAgent: "TestAgent",
    });

    const encodedMemo = encodeMemoEnvelope({
      v: 1,
      docType: "NTE_SHOW_CAUSE",
      referenceNo: generateMemoReferenceNo("NTE_SHOW_CAUSE", "2026-12-01"),
      body: "Please explain your absence on 2026-12-01.",
      policyCited: "Labor Code Art. 297(b)",
      responseDeadline: addCalendarDays("2026-12-01", 5),
      sanctionKey: "FIRST_WRITTEN_WARNING",
      targetAudience: "SUBORDINATE",
      issuerSignature: issuerSig,
    });

    const decodedMemo = decodeMemoEnvelope(encodedMemo);
    expect(decodedMemo.docType).toBe("NTE_SHOW_CAUSE");
    expect(decodedMemo.responseDeadline).toBe("2026-12-06");
    expect(decodedMemo.issuerSignature?.signedName).toBe("Maria Santos");
    expect(decodedMemo.issuerSignature?.legalConsentAccepted).toBe(true);

    const encodedResp = encodeRecipientResponse({
      v: 1,
      responseText: "I had a medical emergency and attached my clinic slip.",
      commitmentNote: "Will notify supervisor immediately moving forward.",
      recipientSignature: issuerSig,
    });
    const decodedResp = decodeRecipientResponse(encodedResp);
    expect(decodedResp?.responseText).toContain("medical emergency");
    expect(decodedResp?.recipientSignature?.legalConsentAccepted).toBe(true);

    const encodedDec = encodeDecisionEnvelope({
      v: 1,
      uplineNotes: "Endorsed",
      decisionIssuedAt: "2026-12-04T09:00:00.000Z",
      finalSanctionKey: "VERBAL_WARNING",
      finalSanctionLabel: "Documented Verbal Warning (Stage 1)",
      decisionRationale: "Mitigated due to medical proof; verbal reminder issued.",
      effectiveDate: "2026-12-05",
      decisionIssuerName: "Maria Santos",
      decisionSignature: issuerSig,
    });
    const decodedDec = decodeDecisionEnvelope(encodedDec);
    expect(decodedDec?.finalSanctionKey).toBe("VERBAL_WARNING");
    expect(decodedDec?.decisionSignature?.signedName).toBe("Maria Santos");
  });

  it("decodes legacy plain-text DisciplinaryAction rows safely without throwing", () => {
    const legacy = decodeMemoEnvelope("Late three times", "Habitual Tardiness", "Written Warning");
    expect(legacy.docType).toBe("NTE_SHOW_CAUSE");
    expect(legacy.body).toBe("Late three times");

    const legacyResp = decodeRecipientResponse("I was stuck in heavy traffic.");
    expect(legacyResp?.responseText).toBe("I was stuck in heavy traffic.");
    expect(legacyResp?.recipientSignature).toBeNull();

    const legacyNotes = decodeDecisionEnvelope("Endorsed by higher supervisor");
    expect(legacyNotes?.uplineNotes).toBe("Endorsed by higher supervisor");
  });

  it("provides coaching templates for both subordinates and managers plus NTE and Decision templates", () => {
    const types = new Set(HR_MEMO_TEMPLATES.map((t) => t.docType));
    expect(types.has("COACHING_MEMO")).toBe(true);
    expect(types.has("NTE_SHOW_CAUSE")).toBe(true);
    expect(types.has("NOTICE_OF_DECISION")).toBe(true);
    expect(types.has("GENERAL_MEMO")).toBe(true);
    expect(HR_MEMO_TEMPLATES.some((t) => t.docType === "COACHING_MEMO" && t.targetAudience === "MANAGER")).toBe(true);
    expect(HR_MEMO_TEMPLATES.some((t) => t.docType === "COACHING_MEMO" && t.targetAudience === "SUBORDINATE")).toBe(true);
  });
});
