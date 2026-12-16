import { NextResponse } from "next/server";
import { z } from "zod";
import { getUser } from "@/lib/auth";
import { mfaPending } from "@/lib/mfa";
import { can, canAccessPath } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { getMyEmployee } from "@/lib/employees";
import { readStored } from "@/lib/documents";
import { extractPdfText } from "@/lib/pdf-text";
import { translateBatchToTagalog, translateTextToTagalog } from "@/lib/translate";

const DocRequestSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("contract"), id: z.string().min(1) }),
  z.object({ kind: z.literal("policy"), id: z.string().min(1) }),
  z.object({ kind: z.literal("handbook"), sectionId: z.string().min(1).optional() }),
  z.object({ kind: z.literal("employeeDocument"), id: z.string().min(1) }),
  z.object({
    kind: z.literal("text"),
    title: z.string().max(500).optional(),
    text: z.string().min(1).max(60_000),
  }),
]);

export async function POST(req: Request) {
  const me = await getUser();
  if (!me || me.mustChangePassword || mfaPending(me)) {
    return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  }
  if (!canAccessPath(me.role.key, me.perms, "/documents")) {
    return NextResponse.json({ error: "Access denied." }, { status: 403 });
  }

  let parsed: z.infer<typeof DocRequestSchema>;
  try {
    const json = await req.json();
    const res = DocRequestSchema.safeParse(json);
    if (!res.success) {
      return NextResponse.json({ error: "Invalid document translation request." }, { status: 400 });
    }
    parsed = res.data;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const mine = await getMyEmployee(me);

  if (parsed.kind === "text") {
    const inputs = parsed.title ? [parsed.title, parsed.text] : [parsed.text];
    const { translations, anyTranslated } = await translateBatchToTagalog(inputs);
    return NextResponse.json(
      {
        title: parsed.title ? translations[0] : undefined,
        content: parsed.title ? translations[1] : translations[0],
        translated: anyTranslated,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  if (parsed.kind === "contract") {
    const hrContracts = can(me, "contracts.manage");
    const contract = await prisma.contract.findFirst({
      where: {
        id: parsed.id,
        organizationId: me.organizationId,
        ...(hrContracts ? {} : { employeeId: mine.id }),
      },
      select: { id: true, title: true, body: true, status: true },
    });
    if (!contract) {
      return NextResponse.json({ error: "Contract not found." }, { status: 404 });
    }
    const { translations, anyTranslated } = await translateBatchToTagalog([contract.title, contract.body]);
    return NextResponse.json(
      {
        title: translations[0],
        subtitle: "Kontrata sa Trabaho (Salin sa Tagalog)",
        content: translations[1],
        translated: anyTranslated,
        openHref: `/contracts/${contract.id}?lang=tl`,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  if (parsed.kind === "policy") {
    const policy = await prisma.policyDocument.findFirst({
      where: { id: parsed.id, organizationId: me.organizationId },
      select: { id: true, title: true, body: true, storageKey: true, fileName: true },
    });
    if (!policy) {
      return NextResponse.json({ error: "Policy not found." }, { status: 404 });
    }

    let sourceText = policy.body?.trim() || "";
    let notice: string | undefined;

    if (!sourceText && policy.storageKey) {
      const bytes = await readStored(policy.storageKey, me.organizationId);
      const extracted = bytes ? extractPdfText(bytes) : null;
      if (extracted) {
        sourceText = extracted;
      } else {
        notice =
          "Ang patakarang ito ay isang na-upload na PDF na walang nababasang teksto (maaaring na-scan na larawan). Ang pamagat lamang ang naisalin sa Tagalog.";
      }
    }

    const inputs = sourceText ? [policy.title, sourceText] : [policy.title];
    const { translations, anyTranslated } = await translateBatchToTagalog(inputs);

    return NextResponse.json(
      {
        title: translations[0],
        subtitle: "Patakaran ng Kumpanya (Salin sa Tagalog)",
        content: sourceText ? translations[1] : "",
        notice,
        translated: anyTranslated,
        openHref: `/policies/${policy.id}?lang=tl`,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  if (parsed.kind === "handbook") {
    const canRead = can(me, "handbook.read") || can(me, "handbook.manage");
    if (!canRead) {
      return NextResponse.json({ error: "Access denied." }, { status: 403 });
    }

    if (parsed.sectionId) {
      const sec = await prisma.handbookSection.findFirst({
        where: { id: parsed.sectionId, organizationId: me.organizationId },
        select: { id: true, title: true, content: true },
      });
      if (!sec) {
        return NextResponse.json({ error: "Handbook section not found." }, { status: 404 });
      }
      const { translations, anyTranslated } = await translateBatchToTagalog([sec.title, sec.content]);
      return NextResponse.json(
        {
          title: translations[0],
          subtitle: "Handbook ng Empleyado (Salin sa Tagalog)",
          content: translations[1],
          translated: anyTranslated,
        },
        { headers: { "Cache-Control": "no-store" } },
      );
    }

    const sections = await prisma.handbookSection.findMany({
      where: { organizationId: me.organizationId },
      orderBy: { sortOrder: "asc" },
      select: { id: true, title: true, content: true },
    });
    const combined = sections.map((s) => `${s.title}\n\n${s.content}`).join("\n\n---\n\n");
    const tr = await translateTextToTagalog(combined);
    return NextResponse.json(
      {
        title: "Handbook ng Empleyado at Kodigo ng Disiplina",
        subtitle: "Salin sa Tagalog",
        content: tr.text,
        translated: tr.translated,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  // employeeDocument (201 file or uploaded document)
  const doc = await prisma.employeeDocument.findFirst({
    where: { id: parsed.id, organizationId: me.organizationId },
    include: { employee: { select: { userId: true, firstName: true, lastName: true } } },
  });
  const own = doc?.employee.userId === me.id;
  if (!doc || !(can(me, "documents.view_all") || own)) {
    return NextResponse.json({ error: "Document not found." }, { status: 404 });
  }

  let extractedText: string | null = null;
  let notice: string | undefined;

  if (doc.mimeType === "application/pdf") {
    const bytes = await readStored(doc.storageKey, me.organizationId);
    extractedText = bytes ? extractPdfText(bytes) : null;
    if (!extractedText) {
      notice =
        "Ang PDF na ito ay na-scan na larawan o walang nababasang teksto. Isinalin sa Tagalog ang mga detalye ng dokumento sa itaas.";
    }
  } else {
    notice =
      "Ang file na ito ay isang larawan (PNG/JPEG) kaya walang tekstong maaring kunin mula sa loob nito. Isinalin sa Tagalog ang pamagat at mga detalye ng dokumento.";
  }

  const detailsLine = `Category: ${doc.category}. File: ${doc.fileName}. Version ${doc.version}.${
    doc.expiresOn ? ` Expires on ${doc.expiresOn.toISOString().slice(0, 10)}.` : ""
  }`;

  const inputs = extractedText ? [doc.title, detailsLine, extractedText] : [doc.title, detailsLine];
  const { translations, anyTranslated } = await translateBatchToTagalog(inputs);

  return NextResponse.json(
    {
      title: translations[0],
      subtitle: translations[1],
      content: extractedText ? translations[2] : "",
      notice,
      translated: anyTranslated,
      openHref: `/documents/${doc.id}/file`,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
