import { NextResponse } from "next/server";
import { z } from "zod";
import { getUser } from "@/lib/auth";
import { mfaPending } from "@/lib/mfa";
import { lookupTagalog, shouldSkipTranslation } from "@/lib/i18n-tl";
import { translateBatchToTagalog } from "@/lib/translate";

const BodySchema = z.object({
  texts: z.array(z.string().max(25_000)).min(1).max(120),
});

export async function POST(req: Request) {
  const me = await getUser();
  if (!me || mfaPending(me)) {
    return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  }

  let parsed: z.infer<typeof BodySchema>;
  try {
    const json = await req.json();
    const res = BodySchema.safeParse(json);
    if (!res.success) {
      return NextResponse.json({ error: "Invalid translation payload." }, { status: 400 });
    }
    parsed = res.data;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const out = [...parsed.texts];
  const dynamicIndices: number[] = [];
  const dynamicInputs: string[] = [];

  for (let i = 0; i < parsed.texts.length; i++) {
    const raw = parsed.texts[i];
    if (shouldSkipTranslation(raw)) continue;
    const dict = lookupTagalog(raw);
    if (dict !== null) {
      out[i] = dict;
      continue;
    }
    dynamicIndices.push(i);
    dynamicInputs.push(raw);
  }

  let anyTranslated = dynamicIndices.length < parsed.texts.length;
  if (dynamicInputs.length > 0) {
    const { translations, anyTranslated: batchOk } = await translateBatchToTagalog(dynamicInputs);
    dynamicIndices.forEach((origIdx, k) => {
      out[origIdx] = translations[k] ?? parsed.texts[origIdx];
    });
    if (batchOk) anyTranslated = true;
  }

  return NextResponse.json(
    { translations: out, ok: anyTranslated },
    { headers: { "Cache-Control": "no-store" } },
  );
}
