"use client";

import { BookReader, type BookPage, type DualPartySignatureData } from "@/components/BookReader";
import { signContractAction } from "../actions";

function splitContractIntoPages(body: string, title: string): BookPage[] {
  if (!body || !body.trim()) {
    return [{ id: "p1", title: title || "Employment Agreement", content: "No contract content provided." }];
  }

  // Check if contract has numbered sections or clauses
  const rawSections = body.split(/\n\n(?=(?:[0-9]+\.|\bSECTION\s+\d+|\bARTICLE\s+[IVXLCDM]+|\b[A-Z\s]{4,}:))/i);

  if (rawSections.length > 1) {
    return rawSections.map((sec, idx) => {
      const lines = sec.trim().split("\n");
      const firstLine = lines[0].replace(/^[#*\s]+/, "").trim();
      const pageTitle = firstLine.length < 60 ? firstLine : `Clause ${idx + 1}`;
      return {
        id: `page-${idx + 1}`,
        title: pageTitle,
        content: sec.trim(),
        sortOrder: idx + 1,
      };
    });
  }

  // Fallback: chunk by ~1200 characters preserving paragraph breaks
  const paragraphs = body.split("\n\n");
  const pages: BookPage[] = [];
  let currentBuffer: string[] = [];
  let currentLength = 0;
  let pageNumber = 1;

  for (const para of paragraphs) {
    if (currentLength + para.length > 1200 && currentBuffer.length > 0) {
      pages.push({
        id: `page-${pageNumber}`,
        title: `${title} (Part ${pageNumber})`,
        content: currentBuffer.join("\n\n"),
        sortOrder: pageNumber,
      });
      pageNumber += 1;
      currentBuffer = [para];
      currentLength = para.length;
    } else {
      currentBuffer.push(para);
      currentLength += para.length;
    }
  }

  if (currentBuffer.length > 0) {
    pages.push({
      id: `page-${pageNumber}`,
      title: pageNumber === 1 ? title : `${title} (Part ${pageNumber})`,
      content: currentBuffer.join("\n\n"),
      sortOrder: pageNumber,
    });
  }

  return pages;
}

export function ContractBookView({
  contractId,
  title,
  body,
  organizationName,
  status,
  signedAt,
  signatureNote,
  employeeName,
  employeeNo,
  employeeTitle,
  canSign,
  initialLang = "en",
}: {
  contractId: string;
  title: string;
  body: string;
  organizationName: string;
  status: string;
  signedAt: Date | string | null;
  signatureNote: string | null;
  employeeName: string;
  employeeNo: string | null;
  employeeTitle: string | null;
  canSign: boolean;
  initialLang?: "en" | "tl";
}) {
  let employeeSignatureImage: string | null = null;
  let isAuthenticated = false;
  let authMethod: string | null = null;

  if (signatureNote) {
    try {
      const parsed = JSON.parse(signatureNote);
      if (parsed && typeof parsed === "object") {
        employeeSignatureImage = parsed.signatureImage || null;
        isAuthenticated = Boolean(parsed.authenticated);
        authMethod = parsed.authMethod || null;
      }
    } catch {
      // plain text note
    }
  }

  const isSigned = status === "SIGNED";

  const signatureData: DualPartySignatureData = {
    employeeSignatureImage,
    employeeSignedName: employeeName,
    employeeSignedAt: signedAt,
    employeeTitle: employeeTitle || "Employee",
    employeeNo,
    isAuthenticated: isAuthenticated || isSigned,
    authMethod: authMethod || "PASSWORD_BCRYPT",
    companyRepresentativeName: `${organizationName} Authorized Officer`,
    companyRepresentativeTitle: "Human Resources & Legal Counsel",
  };

  const handleSign = async (formData: FormData) => {
    const res = await signContractAction(contractId, {}, formData);
    if (res?.error) {
      return { error: res.error };
    }
    return { success: true };
  };

  const pages = splitContractIntoPages(body, title);

  return (
    <BookReader
      title={title}
      subtitle={`Official Employment Contract · ${employeeName} (${employeeNo || "N/A"})`}
      documentType="CONTRACT"
      organizationName={organizationName}
      pages={pages}
      isSigned={isSigned}
      signatureData={signatureData}
      signAction={handleSign}
      allowSigning={canSign}
      signButtonText="Sign Contract with Password Authentication"
      initialLang={initialLang}
    />
  );
}
