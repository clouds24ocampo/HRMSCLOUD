"use client";

import { BookReader, type DualPartySignatureData } from "@/components/BookReader";
import { acknowledgeHandbookAction } from "./actions";

export function HandbookBookView({
  organizationName,
  sections,
  myAck,
  employeeName,
  employeeNo,
  employeeTitle,
}: {
  organizationName: string;
  sections: { id: string; title: string; content: string; sortOrder: number; slug: string }[];
  myAck: { id: string; signedAt: Date; note: string | null } | null;
  employeeName: string;
  employeeNo: string | null;
  employeeTitle: string | null;
}) {
  let employeeSignatureImage: string | null = null;
  let isAuthenticated = false;
  let authMethod: string | null = null;

  if (myAck?.note) {
    try {
      const parsed = JSON.parse(myAck.note);
      if (parsed && typeof parsed === "object") {
        employeeSignatureImage = parsed.signatureImage || null;
        isAuthenticated = Boolean(parsed.authenticated);
        authMethod = parsed.authMethod || null;
      }
    } catch {
      // note was plain string
    }
  }

  const isSigned = Boolean(myAck);

  const signatureData: DualPartySignatureData = {
    employeeSignatureImage,
    employeeSignedName: employeeName,
    employeeSignedAt: myAck?.signedAt,
    employeeTitle: employeeTitle || "Employee",
    employeeNo,
    isAuthenticated: isAuthenticated || isSigned,
    authMethod: authMethod || "PASSWORD_BCRYPT",
    companyRepresentativeName: `${organizationName} HR Operations`,
    companyRepresentativeTitle: "Authorized Corporate Signatory",
  };

  const handleSign = async (formData: FormData) => {
    const res = await acknowledgeHandbookAction({}, formData);
    if (res?.error) {
      return { error: res.error };
    }
    return { success: true };
  };

  const pages = sections.map((s, idx) => ({
    id: s.id,
    title: s.title,
    content: s.content,
    sortOrder: s.sortOrder ?? idx + 1,
    slug: s.slug,
  }));

  return (
    <BookReader
      title="Employee Handbook & Code of Discipline"
      subtitle="Interactive Official Corporate Handbook"
      documentType="HANDBOOK"
      organizationName={organizationName}
      pages={pages}
      isSigned={isSigned}
      signatureData={signatureData}
      signAction={handleSign}
      allowSigning={!isSigned}
      signButtonText="Acknowledge & Sign All Pages"
    />
  );
}
