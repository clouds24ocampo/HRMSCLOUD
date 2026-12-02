"use server";

import { can } from "@/lib/permissions";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { requireUser } from "@/lib/auth";
import { saveImage } from "@/lib/documents";
import { getMyEmployee } from "@/lib/employees";
import { readGovNumbers, saveGovNumbers } from "@/lib/employee-ids";
import { dbDate } from "@/lib/time";
import type { FormState } from "@/app/login/actions";

// Profile picture: your own, or anyone's for HR.
// If the employee is the Super Admin (Company itself), this automatically sets the official Company Logo.
export async function uploadPhoto(employeeId: string, _: FormState, form: FormData): Promise<FormState> {
  const me = await requireUser("/id");
  const mine = await getMyEmployee(me);
  if (employeeId !== mine.id && !can(me, "id.manage")) return { error: "You can only change your own picture." };
  const target = await prisma.employee.findFirst({
    where: { id: employeeId, organizationId: me.organizationId },
    select: { id: true, userId: true, user: { select: { role: { select: { key: true } }, username: true } } },
  });
  if (!target) return { error: "Employee not found." };
  const r = await saveImage(me.organizationId, form.get("photo"));
  if ("error" in r) return r;
  await prisma.employee.update({ where: { id: employeeId }, data: { photoKey: r.key } }); // the old file stays in storage

  const isSuper = target.user?.role?.key === "SUPER_ADMIN";
  if (isSuper) {
    await prisma.idCardSettings.upsert({
      where: { organizationId: me.organizationId },
      update: { logoKey: r.key },
      create: { organizationId: me.organizationId, logoKey: r.key },
    });
    await audit(me.id, "organization.logo_changed", "Organization", me.organizationId, { source: "superadmin_photo", logoKey: r.key }, me.organizationId);
  }

  await audit(me.id, "employee.photo_changed", "Employee", employeeId, undefined, me.organizationId);
  revalidatePath("/id", "layout");
  revalidatePath("/profile");
  revalidatePath("/dtr");
  revalidatePath("/dashboard");
  revalidatePath(`/employees/${employeeId}`);
  return {
    ok: isSuper
      ? "Official Company Logo & picture saved successfully."
      : "Picture saved.",
  };
}

const text = (max: number) => z.string().trim().max(max).optional().transform((v) => v || null);

// The ID card layout. HR and Super Admin.
export async function saveIdDesign(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireUser("/id/design");
  if (me.role.key !== "SUPER_ADMIN" && !can(me, "id.manage")) {
    return { error: "Access Denied: Only the Super Admin or users granted ID management authority can modify the ID template." };
  }
  const parsed = z
    .object({
      title: z.string().trim().min(2, "Give the card a title.").max(40),
      companyType: z.string().trim().max(50).default("Corporation"),
      signatoryName: text(80),
      signatoryTitle: text(80),
      footer: text(160),
      address: text(200),
      terms: text(1500),
      returnPolicy: text(1000),
      validYears: z.coerce.number().int().min(1, "Validity is 1 to 10 years.").max(10, "Validity is 1 to 10 years."),
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const flags = { showPosition: form.get("showPosition") === "on", showDepartment: form.get("showDepartment") === "on", showHireDate: form.get("showHireDate") === "on", showEmployeeNo: form.get("showEmployeeNo") === "on" };
  let signatureKey: string | undefined;
  const sig = form.get("signature");
  if (sig instanceof File && sig.size > 0) {
    const r = await saveImage(me.organizationId, sig);
    if ("error" in r) return r;
    signatureKey = r.key;
  }
  // Company logo: a new file replaces it; the tick box removes it; otherwise it stays as it is.
  let logoKey: string | null | undefined;
  const logo = form.get("logo");
  if (logo instanceof File && logo.size > 0) {
    const r = await saveImage(me.organizationId, logo);
    if ("error" in r) return r;
    logoKey = r.key;
  } else if (form.get("removeLogo") === "on") logoKey = null;

  // Preserve any structured company profile metadata in footer
  const existingSettings = await prisma.idCardSettings.findUnique({ where: { organizationId: me.organizationId } });
  let finalFooter = parsed.data.footer;
  if (existingSettings?.footer) {
    try {
      const parsedExisting = JSON.parse(existingSettings.footer);
      if (parsedExisting && typeof parsedExisting === "object") {
        finalFooter = JSON.stringify({ ...parsedExisting, badgeFooter: parsed.data.footer || "" });
      }
    } catch {
      // existing footer was plain string
    }
  }

  const data = {
    ...parsed.data,
    footer: finalFooter,
    ...flags,
    ...(signatureKey ? { signatureKey } : {}),
    ...(logoKey !== undefined ? { logoKey } : {}),
  };
  await prisma.idCardSettings.upsert({ where: { organizationId: me.organizationId }, update: data, create: { organizationId: me.organizationId, ...data } });

  // Synchronize Super Admin employee picture if logo changed
  if (logoKey) {
    const superAdmin = await prisma.user.findFirst({
      where: { organizationId: me.organizationId, role: { key: "SUPER_ADMIN" }, employee: { isNot: null } },
      select: { employee: { select: { id: true } } },
    });
    if (superAdmin?.employee) {
      await prisma.employee.update({
        where: { id: superAdmin.employee.id },
        data: { photoKey: logoKey },
      });
    }
  }

  await audit(me.id, "id_card.design_saved", "IdCardSettings", undefined, { ...parsed.data, ...flags, signature: !!signatureKey, logo: logoKey === undefined ? "kept" : logoKey ? "changed" : "removed" }, me.organizationId);
  revalidatePath("/id", "layout");
  revalidatePath("/organization");
  return { ok: "Saved. Every employee's ID now uses this design." };
}

/**
 * EXCLUSIVE TO SUPER ADMIN:
 * Changes the annual digital ID color theme so as years pass, the official ID color changes.
 */
export async function saveAnnualIdTheme(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireUser("/id/design");
  if (me.role.key !== "SUPER_ADMIN" && !can(me, "id.manage")) {
    return { error: "Access Denied: Only the Super Admin or users granted ID management authority has the authority to change the annual digital ID color theme." };
  }

  const themeYear = parseInt(String(form.get("themeYear") ?? new Date().getFullYear()), 10);
  const color1 = String(form.get("color1") ?? "#06122e").trim();
  const color2 = String(form.get("color2") ?? "#0b2a5c").trim();
  const accentColor = String(form.get("accentColor") ?? "#35d0ff").trim();
  const fontFamily = String(form.get("fontFamily") ?? "Orbitron, Eurostile, 'Segoe UI', sans-serif").trim();
  const fontSize = parseInt(String(form.get("fontSize") ?? "21"), 10);

  if (isNaN(themeYear) || themeYear < 2020 || themeYear > 2099) {
    return { error: "Please enter a valid 4-digit calendar year." };
  }
  if (!/^#[0-9a-fA-F]{6}$/.test(color1) || !/^#[0-9a-fA-F]{6}$/.test(color2) || !/^#[0-9a-fA-F]{6}$/.test(accentColor)) {
    return { error: "Please provide valid 6-character hexadecimal colors (e.g. #06122e)." };
  }

  await prisma.idCardSettings.upsert({
    where: { organizationId: me.organizationId },
    update: { themeYear, color1, color2, accentColor, fontFamily, fontSize: isNaN(fontSize) ? 21 : fontSize },
    create: { organizationId: me.organizationId, themeYear, color1, color2, accentColor, fontFamily, fontSize: isNaN(fontSize) ? 21 : fontSize },
  });

  await audit(
    me.id,
    "id_card.annual_color_theme_updated",
    "IdCardSettings",
    undefined,
    { themeYear, color1, color2, accentColor, updatedBy: me.name, role: me.role.key },
    me.organizationId
  );

  revalidatePath("/id", "layout");
  revalidatePath("/profile");
  return { ok: `Annual ID Color Theme for ${themeYear} successfully applied across all employee IDs!` };
}

/**
 * Update Department Color Codes
 */
export async function saveDepartmentColors(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireUser("/id/design");
  if (me.role.key !== "SUPER_ADMIN" && !can(me, "id.manage")) {
    return { error: "Access Denied: Only the Super Admin or users granted ID management authority can customize department colors." };
  }

  const rawJson = String(form.get("departmentColorsJson") ?? "{}");
  try {
    const parsed = JSON.parse(rawJson);
    await prisma.idCardSettings.upsert({
      where: { organizationId: me.organizationId },
      update: { departmentColors: parsed },
      create: { organizationId: me.organizationId, departmentColors: parsed },
    });
    revalidatePath("/id", "layout");
    return { ok: "Department color codes updated successfully." };
  } catch {
    return { error: "Invalid department color data." };
  }
}

// The numbers on the back of the ID, emergency contacts, blood type, and the date it was issued.
export async function saveIdDetails(employeeId: string, _: FormState, form: FormData): Promise<FormState> {
  const me = await requireUser("/id/design"); // HR and Super Admin
  const mine = await getMyEmployee(me);
  if (employeeId !== mine.id && me.role.key !== "SUPER_ADMIN" && !can(me, "id.manage")) {
    return { error: "Access Denied: You do not have permission to edit this employee's ID details." };
  }
  const e = await prisma.employee.findFirst({ where: { id: employeeId, organizationId: me.organizationId }, select: { id: true, firstName: true, lastName: true } });
  if (!e) return { error: "Employee not found." };
  const r = readGovNumbers(form);
  if (!r.ok) return { error: r.error };
  const issued = String(form.get("idIssuedOn") ?? "").trim();
  if (issued && !/^\d{4}-\d{2}-\d{2}$/.test(issued)) return { error: "Choose the date the ID was issued." };

  const emergencyContactName = String(form.get("emergencyContactName") ?? "").trim() || null;
  const emergencyContactPhone = String(form.get("emergencyContactPhone") ?? "").trim() || null;
  const bloodType = String(form.get("bloodType") ?? "").trim() || null;

  await prisma.employee.update({
    where: { id: employeeId },
    data: { emergencyContactName, emergencyContactPhone, bloodType },
  });

  const set = await saveGovNumbers(me.organizationId, employeeId, r.nums, { idIssuedOn: issued ? dbDate(issued) : null });
  // The audit trail says that numbers changed, never what they are.
  await audit(me.id, "employee.id_details_saved", "Employee", employeeId, { numbers: set, issued: issued || null, emergencyContactName: !!emergencyContactName, bloodType }, me.organizationId);
  revalidatePath("/id");
  return { ok: `Saved for ${e.firstName} ${e.lastName}.` };
}
