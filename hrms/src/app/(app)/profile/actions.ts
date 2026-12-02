"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { requireUser } from "@/lib/auth";
import { getMyEmployee } from "@/lib/employees";
import { readGovNumbers, saveGovNumbers } from "@/lib/employee-ids";
import { saveFile, saveImage } from "@/lib/documents";
import { verifyLegalSignatureSubmission } from "@/lib/legal-signature";
import { dbDate } from "@/lib/time";
import type { FormState } from "@/app/login/actions";

// Everything here changes only the signed-in person's own record. The employee id is never taken from the form.
const text = (max: number) => z.string().trim().max(max).optional().transform((v) => v || null);

export async function saveMyContact(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireUser("/profile");
  const mine = await getMyEmployee(me);
  const parsed = z
    .object({
      phone: text(30), address: text(200),
      birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose your date of birth.").optional().or(z.literal("").transform(() => undefined)),
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  if (d.birthDate && (d.birthDate > new Date().toISOString().slice(0, 10) || d.birthDate < "1900-01-01")) return { error: "Check your date of birth." };
  await prisma.employee.update({ where: { id: mine.id }, data: { phone: d.phone, address: d.address, birthDate: d.birthDate ? dbDate(d.birthDate) : null } });
  await audit(me.id, "profile.contact_saved", "Employee", mine.id, undefined, me.organizationId);
  revalidatePath("/profile");
  revalidatePath("/id");
  revalidatePath("/", "layout");
  return { ok: "Saved." };
}

export async function saveMyNumbers(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireUser("/profile");
  const mine = await getMyEmployee(me);
  const r = readGovNumbers(form);
  if (!r.ok) return { error: r.error };
  const set = await saveGovNumbers(me.organizationId, mine.id, r.nums);
  // The trail says that numbers were changed and which kinds, never the numbers.
  await audit(me.id, "profile.numbers_saved", "Employee", mine.id, { numbers: set }, me.organizationId);
  revalidatePath("/profile");
  revalidatePath("/id");
  return { ok: "Saved. They are printed on the back of your ID." };
}

// Your own picture. It is the picture on your digital ID.
// If this is the Super Admin (superadmin001 / Company account), it automatically sets the Official Company Logo across the entire system.
export async function uploadMyPhoto(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireUser("/profile");
  const mine = await getMyEmployee(me);
  const r = await saveImage(me.organizationId, form.get("photo"));
  if ("error" in r) return r;
  await prisma.employee.update({ where: { id: mine.id }, data: { photoKey: r.key } }); // the old file stays in storage

  // The Super Admin represents the Company itself: sync company logo
  const isSuper = me.role.key === "SUPER_ADMIN"; // the role decides, never a username
  if (isSuper) {
    await prisma.idCardSettings.upsert({
      where: { organizationId: me.organizationId },
      update: { logoKey: r.key },
      create: { organizationId: me.organizationId, logoKey: r.key },
    });
    await audit(me.id, "organization.logo_changed", "Organization", me.organizationId, { source: "superadmin_photo", logoKey: r.key }, me.organizationId);
  }

  await audit(me.id, "employee.photo_changed", "Employee", mine.id, undefined, me.organizationId);
  revalidatePath("/profile");
  revalidatePath("/id", "layout");
  revalidatePath("/dtr");
  revalidatePath("/dashboard");
  revalidatePath(`/employees/${mine.id}`);
  return {
    ok: isSuper
      ? "Official Company Logo & profile picture saved successfully. It is now active across the entire company."
      : "Picture saved. It is on your ID now.",
  };
}

/**
 * Registers or updates the account holder's official legal electronic signature specimen
 * with full R.A. 8792 Electronic Signature Legal Consent, password verification,
 * SHA-256 execution seal, and immutable AuditLog evidence.
 */
export async function saveMyLegalSignature(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireUser("/profile");
  const mine = await getMyEmployee(me);
  const emp = await prisma.employee.findUnique({
    where: { id: mine.id },
    select: { id: true, employeeNo: true, position: { select: { title: true } } },
  });
  if (!emp) return { error: "Employee profile not found." };

  const verified = await verifyLegalSignatureSubmission(me.id, form, {
    documentRef: `profile-legal-signature:${emp.id}`,
    signerEmployeeNo: emp.employeeNo,
    signerTitle: emp.position?.title ?? null,
  });
  if ("error" in verified) return { error: verified.error };

  const { record, pngBytes } = verified;
  const sigKey = await saveFile(me.organizationId, pngBytes);
  await prisma.employee.update({
    where: { id: emp.id },
    data: { employeeSignatureKey: sigKey },
  });

  await audit(
    me.id,
    "employee.legal_signature_registered",
    "Employee",
    emp.id,
    {
      signedName: record.signedName,
      consentVersion: record.consentVersion,
      legalConsentAccepted: record.legalConsentAccepted,
      authMethod: record.authMethod,
      sealHash: record.sealHash,
      ipAddress: record.ipAddress,
      signedAt: record.signedAt,
    },
    me.organizationId
  );

  revalidatePath("/profile");
  revalidatePath("/id", "layout");
  revalidatePath(`/employees/${emp.id}`);
  return {
    ok: "Your legally binding electronic signature and R.A. 8792 consent have been verified and saved to your profile and Digital ID.",
  };
}
