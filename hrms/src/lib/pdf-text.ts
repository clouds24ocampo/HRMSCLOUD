// Lightweight, dependency-free PDF text extractor for server-side document translation.
// Reads uncompressed and FlateDecode text streams (BT ... ET) and decodes Tj / TJ string literals.
// Scanned or image-only PDFs return null so callers can display an appropriate notice.
import { inflateSync } from "node:zlib";

function decodePdfLiteral(raw: string): string {
  return raw
    .replace(/\\n/g, "\n")
    .replace(/\\r/g, "\r")
    .replace(/\\t/g, "\t")
    .replace(/\\b/g, "\b")
    .replace(/\\f/g, "\f")
    .replace(/\\\(/g, "(")
    .replace(/\\\)/g, ")")
    .replace(/\\\\/g, "\\")
    .replace(/\\([0-7]{1,3})/g, (_, oct) => String.fromCharCode(parseInt(oct, 8)));
}

function decodePdfHex(hex: string): string {
  const clean = hex.replace(/\s+/g, "");
  if (!clean) return "";
  // UTF-16BE BOM (FEFF)
  if (clean.toUpperCase().startsWith("FEFF") && clean.length >= 8) {
    let out = "";
    for (let i = 4; i + 3 < clean.length; i += 4) {
      out += String.fromCharCode(parseInt(clean.slice(i, i + 4), 16));
    }
    return out;
  }
  let out = "";
  for (let i = 0; i + 1 < clean.length; i += 2) {
    const code = parseInt(clean.slice(i, i + 2), 16);
    if (code >= 32 || code === 10 || code === 13 || code === 9) {
      out += String.fromCharCode(code);
    }
  }
  return out;
}

function extractTextFromOperators(streamText: string): string[] {
  const blocks: string[] = [];
  const btEt = /BT[\s\S]*?ET/g;
  let blockMatch: RegExpExecArray | null;
  while ((blockMatch = btEt.exec(streamText)) !== null) {
    const block = blockMatch[0];
    const parts: string[] = [];

    // Match (...) Tj, [...] TJ, and <hex> Tj
    const tokenRe = /\(((?:\\.|[^\\()])*)\)\s*(?:Tj|'|")|\[([^\]]*)\]\s*TJ|<([0-9a-fA-F\s]+)>\s*Tj/g;
    let tok: RegExpExecArray | null;
    while ((tok = tokenRe.exec(block)) !== null) {
      if (tok[1] !== undefined) {
        parts.push(decodePdfLiteral(tok[1]));
      } else if (tok[2] !== undefined) {
        const innerRe = /\(((?:\\.|[^\\()])*)\)|<([0-9a-fA-F\s]+)>/g;
        let inner: RegExpExecArray | null;
        while ((inner = innerRe.exec(tok[2])) !== null) {
          if (inner[1] !== undefined) parts.push(decodePdfLiteral(inner[1]));
          else if (inner[2] !== undefined) parts.push(decodePdfHex(inner[2]));
        }
      } else if (tok[3] !== undefined) {
        parts.push(decodePdfHex(tok[3]));
      }
    }

    const joined = parts.join("").replace(/[ \t]+/g, " ").trim();
    if (joined) blocks.push(joined);
  }
  return blocks;
}

/**
 * Extracts readable text from a PDF buffer.
 * Returns null when the PDF is encrypted, image-only (scanned), or contains no readable text.
 */
export function extractPdfText(bytes: Uint8Array, maxChars = 40_000): string | null {
  if (bytes.length < 5) return null;
  const raw = Buffer.from(bytes).toString("latin1");
  if (!raw.startsWith("%PDF-")) return null;

  const chunks: string[] = [];
  const streamRe = /(<<[\s\S]*?>>)\s*stream\r?\n([\s\S]*?)endstream/g;
  let match: RegExpExecArray | null;

  while ((match = streamRe.exec(raw)) !== null) {
    const dict = match[1];
    const bodyLatin1 = match[2];
    const isFlate = /\/Filter\s*(?:\[[^\]]*\/FlateDecode|\/FlateDecode)/.test(dict);

    let decoded: string | null = null;
    if (isFlate) {
      try {
        const buf = Buffer.from(bodyLatin1, "latin1");
        decoded = inflateSync(buf).toString("latin1");
      } catch {
        // Ignore streams with unsupported predictors or malformed deflate chunks
        decoded = null;
      }
    } else if (!/\/Filter\s*\//.test(dict)) {
      decoded = bodyLatin1;
    }

    if (decoded && decoded.includes("BT")) {
      const blocks = extractTextFromOperators(decoded);
      if (blocks.length > 0) {
        chunks.push(...blocks);
        if (chunks.join("\n").length >= maxChars) break;
      }
    }
  }

  // Fallback for PDFs with uncompressed BT..ET outside standard stream wrappers
  if (chunks.length === 0 && raw.includes("BT")) {
    chunks.push(...extractTextFromOperators(raw));
  }

  const text = chunks
    .join("\n")
    .replace(/\r\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  // Require at least a small amount of legible letters/digits so font-glyph binary garbage isn't treated as text
  const alphaCount = (text.match(/[a-zA-Z]/g) ?? []).length;
  if (alphaCount < 8) return null;

  return text.slice(0, maxChars);
}
