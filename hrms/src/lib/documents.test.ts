import { describe, expect, it } from "vitest";
import { MAX_IMAGE_BYTES, readStored, safeName, saveImage, sniffType } from "./documents";

const bytes = (...n: number[]) => new Uint8Array(n);

describe("sniffType", () => {
  it("recognizes PDF, PNG, JPEG and SVG by content", () => {
    expect(sniffType(new TextEncoder().encode("%PDF-1.7 rest"))?.ext).toBe("pdf");
    expect(sniffType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0))?.mime).toBe("image/png");
    expect(sniffType(bytes(0xff, 0xd8, 0xff, 0xe0))?.mime).toBe("image/jpeg");
    expect(sniffType(new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'></svg>"))?.mime).toBe("image/svg+xml");
    expect(sniffType(new TextEncoder().encode("<?xml version='1.0'?><svg viewBox='0 0 100 100'></svg>"))?.mime).toBe("image/svg+xml");
  });
  it("refuses anything else, whatever the file is called", () => {
    expect(sniffType(new TextEncoder().encode("<html><script>alert(1)</script>"))).toBeNull();
    expect(sniffType(new TextEncoder().encode("MZ\x90\x00 an exe"))).toBeNull();
    expect(sniffType(bytes())).toBeNull();
  });
});

describe("MAX_IMAGE_BYTES and saveImage 10MB limit", () => {
  it("has a 10MB limit for logos and pictures", () => {
    expect(MAX_IMAGE_BYTES).toBe(10 * 1024 * 1024);
  });

  it("rejects images larger than 10MB", async () => {
    const bigBlob = new Uint8Array(10 * 1024 * 1024 + 100);
    const bigFile = new File([bigBlob], "big_logo.png", { type: "image/png" });
    const res = await saveImage("test-org", bigFile);
    expect(res).toEqual({ error: "That picture is too large. The limit is 10 MB." });
  });

  it("accepts valid images up to 10MB", async () => {
    const pngHeader = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    const validFile = new File([pngHeader], "company_logo.png", { type: "image/png" });
    const res = await saveImage("test-org", validFile);
    expect("key" in res).toBe(true);
  });
});

describe("safeName", () => {
  it("removes anything that could break a header or a path", () => {
    expect(safeName('../../etc/passwd"\r\nX: y')).not.toMatch(/[\r\n"/\\]/);
    expect(safeName("")).toBe("document");
    expect(safeName("My ID (front).pdf")).toBe("My ID (front).pdf");
  });
});

describe("readStored", () => {
  it("rejects keys outside the organization or with path tricks", async () => {
    expect(await readStored("org1/../../secret", "org1")).toBeNull();
    expect(await readStored("org2/11111111-1111-1111-1111-111111111111", "org1")).toBeNull();
    expect(await readStored("..\\x", "org1")).toBeNull();
  });
});
