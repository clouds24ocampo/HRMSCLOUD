import { deflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { extractPdfText } from "./pdf-text";

describe("extractPdfText", () => {
  it("extracts text from uncompressed PDF Tj and TJ streams", () => {
    const stream = "BT /F1 12 Tf 72 720 Td (Employment Contract Agreement) Tj 0 -20 Td [(Section 1: ) 20 (Working Hours)] TJ ET";
    const pdf = `%PDF-1.4\n1 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj\n%%EOF`;
    const out = extractPdfText(new TextEncoder().encode(pdf));
    expect(out).toContain("Employment Contract Agreement");
    expect(out).toContain("Section 1: Working Hours");
  });

  it("extracts text from FlateDecode compressed streams", () => {
    const stream = "BT /F1 12 Tf 72 720 Td (Company Policy on Data Privacy) Tj ET";
    const compressed = deflateSync(Buffer.from(stream, "latin1"));
    const header = Buffer.from(`%PDF-1.4\n1 0 obj\n<< /Filter /FlateDecode /Length ${compressed.length} >>\nstream\n`, "latin1");
    const footer = Buffer.from("\nendstream\nendobj\n%%EOF", "latin1");
    const bytes = new Uint8Array(Buffer.concat([header, compressed, footer]));
    const out = extractPdfText(bytes);
    expect(out).toBe("Company Policy on Data Privacy");
  });

  it("returns null for non-PDF or image-only PDF without text operators", () => {
    expect(extractPdfText(new TextEncoder().encode("not a pdf"))).toBeNull();
    expect(extractPdfText(new TextEncoder().encode("%PDF-1.4\n1 0 obj\n<< /Subtype /Image >>\nendobj"))).toBeNull();
  });
});
