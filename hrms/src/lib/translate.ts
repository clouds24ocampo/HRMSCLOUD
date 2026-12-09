// Automatic English -> Tagalog translation for exam questions, HRMS documents, and UI text.
// Preserves original records in English and caches translations in memory so repeated lookups are instant.
//
// Provider: Claude when ANTHROPIC_API_KEY is set (best wording, keeps technical terms as they are);
// otherwise the free Google Translate web endpoint, which needs no key.
import { prisma } from "@/lib/prisma";
import { parseOptions } from "@/lib/exams";

const TIMEOUT_MS = 12_000;
const MAX_CHUNK_CHARS = 1_100;
const MAX_CACHE_ENTRIES = 3_000;

const translationCache = new Map<string, string>();

function getCached(key: string): string | undefined {
  const hit = translationCache.get(key);
  if (hit !== undefined) {
    // Refresh insertion order for basic LRU behavior
    translationCache.delete(key);
    translationCache.set(key, hit);
  }
  return hit;
}

function setCached(key: string, value: string) {
  if (!key || !value) return;
  if (translationCache.size >= MAX_CACHE_ENTRIES) {
    const oldest = translationCache.keys().next().value;
    if (oldest !== undefined) translationCache.delete(oldest);
  }
  translationCache.set(key, value);
}

// Google answers [[[translated, original, ...], [translated, original, ...]], ...]: one entry per sentence.
export function parseGoogle(json: unknown): string | null {
  const parts = Array.isArray(json) && Array.isArray(json[0]) ? json[0] : null;
  if (!parts) return null;
  const out = parts.map((p: unknown) => (Array.isArray(p) && typeof p[0] === "string" ? p[0] : "")).join("").trim();
  return out || null;
}

async function viaGoogle(texts: string[]): Promise<string[] | null> {
  const one = async (t: string) => {
    const res = await fetch(
      `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=tl&dt=t&q=${encodeURIComponent(t)}`,
      { signal: AbortSignal.timeout(TIMEOUT_MS) },
    );
    return res.ok ? parseGoogle(await res.json()) : null;
  };
  const out = await Promise.all(texts.map(one));
  return out.every((x) => x !== null) ? (out as string[]) : null;
}

async function viaClaude(texts: string[], key: string): Promise<string[] | null> {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    body: JSON.stringify({
      model: "claude-haiku-5-5",
      max_tokens: 4000,
      system:
        "Translate HR, employment, policy, and application text from English to clear, natural Tagalog (Filipino). Keep proper names, numbers, dates, legal citations (e.g. R.A. 10173, DOLE, SSS, PhilHealth, Pag-IBIG, BIR), code, and formatting markers as written. Reply with only a JSON array of strings, same length and order as the input.",
      messages: [{ role: "user", content: JSON.stringify(texts) }],
    }),
  });
  if (!res.ok) return null;
  const body = (await res.json()) as { content?: { type: string; text?: string }[] };
  const raw = body.content?.find((c) => c.type === "text")?.text ?? "";
  try {
    const arr: unknown = JSON.parse(raw.slice(raw.indexOf("["), raw.lastIndexOf("]") + 1));
    return Array.isArray(arr) && arr.length === texts.length && arr.every((x) => typeof x === "string" && x.trim())
      ? (arr as string[])
      : null;
  } catch {
    return null;
  }
}

export async function translateToTagalog(texts: string[]): Promise<string[] | null> {
  if (texts.length === 0) return [];
  try {
    const key = process.env.ANTHROPIC_API_KEY;
    const out = (key && (await viaClaude(texts, key))) || (await viaGoogle(texts));
    if (out) {
      out.forEach((tr, i) => setCached(texts[i], tr));
    }
    return out;
  } catch {
    return null; // offline or timed out: the English text is used
  }
}

/**
 * Splits a long document into paragraph-aware chunks <= maxChars so URL-based translators
 * never hit URI-length limits and paragraph breaks stay intact.
 */
export function splitIntoChunks(text: string, maxChars = MAX_CHUNK_CHARS): string[] {
  const normalized = text.replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];
  if (normalized.length <= maxChars) return [normalized];

  const paragraphs = normalized.split(/\n{2,}/);
  const chunks: string[] = [];
  let buf = "";

  for (const para of paragraphs) {
    if (para.length > maxChars) {
      if (buf) {
        chunks.push(buf);
        buf = "";
      }
      // Split oversized paragraph on single newlines, then sentences
      const lines = para.split("\n");
      let lineBuf = "";
      for (const line of lines) {
        if (line.length > maxChars) {
          if (lineBuf) {
            chunks.push(lineBuf);
            lineBuf = "";
          }
          const sentences = line.match(/[^.!?]+[.!?]*\s*/g) ?? [line];
          let sentBuf = "";
          for (const s of sentences) {
            if ((sentBuf + s).length > maxChars && sentBuf) {
              chunks.push(sentBuf.trim());
              sentBuf = s;
            } else {
              sentBuf += s;
            }
          }
          if (sentBuf.trim()) chunks.push(sentBuf.trim());
        } else if ((lineBuf ? `${lineBuf}\n${line}` : line).length > maxChars) {
          chunks.push(lineBuf);
          lineBuf = line;
        } else {
          lineBuf = lineBuf ? `${lineBuf}\n${line}` : line;
        }
      }
      if (lineBuf) chunks.push(lineBuf);
      continue;
    }

    const candidate = buf ? `${buf}\n\n${para}` : para;
    if (candidate.length > maxChars && buf) {
      chunks.push(buf);
      buf = para;
    } else {
      buf = candidate;
    }
  }

  if (buf) chunks.push(buf);
  return chunks;
}

/**
 * Translates an array of texts with server caching and graceful per-item fallback to English.
 * Handles long strings automatically via chunking.
 */
export async function translateBatchToTagalog(texts: string[]): Promise<{ translations: string[]; anyTranslated: boolean }> {
  if (texts.length === 0) return { translations: [], anyTranslated: false };

  const results = [...texts];
  let anyTranslated = false;

  // Separate short uncached items from long multi-chunk documents
  const shortUncachedIndices: number[] = [];
  const longIndices: number[] = [];

  for (let i = 0; i < texts.length; i++) {
    const raw = texts[i];
    const trimmed = raw.trim();
    if (!trimmed) continue;

    const cached = getCached(trimmed);
    if (cached) {
      const lead = raw.slice(0, raw.length - raw.trimStart().length);
      const trail = raw.slice(raw.trimEnd().length);
      results[i] = `${lead}${cached}${trail}`;
      anyTranslated = true;
    } else if (trimmed.length > MAX_CHUNK_CHARS) {
      longIndices.push(i);
    } else {
      shortUncachedIndices.push(i);
    }
  }

  // Translate short uncached items in batches of 8
  for (let i = 0; i < shortUncachedIndices.length; i += 8) {
    const sliceIdx = shortUncachedIndices.slice(i, i + 8);
    const sliceTexts = sliceIdx.map((idx) => texts[idx].trim());
    const translated = await translateToTagalog(sliceTexts);
    if (translated) {
      sliceIdx.forEach((origIdx, k) => {
        const raw = texts[origIdx];
        const lead = raw.slice(0, raw.length - raw.trimStart().length);
        const trail = raw.slice(raw.trimEnd().length);
        results[origIdx] = `${lead}${translated[k]}${trail}`;
        anyTranslated = true;
      });
    }
  }

  // Translate long documents chunk by chunk
  for (const idx of longIndices) {
    const raw = texts[idx];
    const trimmed = raw.trim();
    const chunks = splitIntoChunks(trimmed);
    const translatedChunks: string[] = [];
    let failed = false;

    for (let c = 0; c < chunks.length; c += 4) {
      const group = chunks.slice(c, c + 4);
      const cachedGroup = group.map((g) => getCached(g));
      if (cachedGroup.every((x) => x !== undefined)) {
        translatedChunks.push(...(cachedGroup as string[]));
        continue;
      }
      const tr = await translateToTagalog(group);
      if (!tr) {
        failed = true;
        break;
      }
      translatedChunks.push(...tr);
    }

    if (!failed && translatedChunks.length === chunks.length) {
      const fullTranslated = translatedChunks.join("\n\n");
      setCached(trimmed, fullTranslated);
      const lead = raw.slice(0, raw.length - raw.trimStart().length);
      const trail = raw.slice(raw.trimEnd().length);
      results[idx] = `${lead}${fullTranslated}${trail}`;
      anyTranslated = true;
    }
  }

  return { translations: results, anyTranslated };
}

/**
 * Convenience helper for translating a single long document or string.
 */
export async function translateTextToTagalog(text: string): Promise<{ text: string; translated: boolean }> {
  const { translations, anyTranslated } = await translateBatchToTagalog([text]);
  return { text: translations[0] ?? text, translated: anyTranslated };
}

// Translates every question of an exam that has no Tagalog yet. Safe to call any time; already translated ones are skipped.
// Two applicants starting the same exam at once share one run instead of each sending the whole exam to the translation service.
const running = new Map<string, Promise<void>>();
export function ensureTagalog(examId: string): Promise<void> {
  const live = running.get(examId);
  if (live) return live;
  const p = translateExam(examId).catch(() => undefined).finally(() => running.delete(examId));
  running.set(examId, p);
  return p;
}

async function translateExam(examId: string) {
  const todo = await prisma.examQuestion.findMany({ where: { examId, textTl: null }, select: { id: true, text: true, options: true } });
  for (let i = 0; i < todo.length; i += 4) {
    await Promise.all(
      todo.slice(i, i + 4).map(async (q) => {
        const opts = parseOptions(q.options);
        const tr = await translateToTagalog([q.text, ...opts.map((o) => o.text)]);
        if (!tr) return;
        await prisma.examQuestion.update({
          where: { id: q.id },
          data: { textTl: tr[0], options: opts.map((o, k) => ({ ...o, textTl: tr[k + 1] })) },
        });
      }),
    );
  }
}
