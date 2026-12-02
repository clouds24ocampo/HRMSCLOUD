"use client";

import { BookReader, type BookPage, type DualPartySignatureData } from "@/components/BookReader";
import { signPolicy } from "../actions";

export function PolicyBookView({
  policyId,
  title,
  body,
  organizationName,
  isSigned,
  signedAt,
  signedName,
  signatureUrl,
  employeeName,
  canSign,
}: {
  policyId: string;
  title: string;
  body: string;
  organizationName: string;
  isSigned: boolean;
  signedAt: Date | string | null;
  signedName: string | null;
  signatureUrl: string | null;
  employeeName: string;
  canSign: boolean;
}) {
  const signatureData: DualPartySignatureData = {
    employeeSignatureImage: signatureUrl,
    employeeSignedName: signedName || employeeName,
    employeeSignedAt: signedAt,
    employeeTitle: "Employee",
    isAuthenticated: isSigned,
    authMethod: "PASSWORD_BCRYPT",
    companyRepresentativeName: `${organizationName} Policy Committee`,
    companyRepresentativeTitle: "Corporate Compliance & HR",
  };

  const handleSign = async (formData: FormData) => {
    const res = await signPolicy(policyId, {}, formData);
    if (res?.error) {
      return { error: res.error };
    }
    return { success: true };
  };

  const rawParagraphs = body.split("\n\n").filter(Boolean);
  const pages: BookPage[] = [];

  if (rawParagraphs.length > 2) {
    let buf: string[] = [];
    let pageNum = 1;
    for (let i = 0; i < rawParagraphs.length; i++) {
      buf.push(rawParagraphs[i]);
      if (buf.length >= 2 || i === rawParagraphs.length - 1) {
        pages.push({
          id: `p-${pageNum}`,
          title: `Section ${pageNum}`,
          content: buf.join("\n\n"),
          sortOrder: pageNum,
        });
        buf = [];
        pageNum += 1;
      }
    }
  } else {
    pages.push({
      id: "p-1",
      title,
      content: body,
      sortOrder: 1,
    });
  }

  return (
    <BookReader
      title={title}
      subtitle={`Official Corporate Policy · ${organizationName}`}
      documentType="POLICY"
      organizationName={organizationName}
      pages={pages}
      isSigned={isSigned}
      signatureData={signatureData}
      signAction={handleSign}
      allowSigning={canSign}
      signButtonText="Acknowledge & Sign Policy"
    />
  );
}
