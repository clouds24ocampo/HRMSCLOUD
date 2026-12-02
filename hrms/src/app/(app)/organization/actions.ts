"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { requireUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { saveImage } from "@/lib/documents";
import { DEPT_BOUND_LEVELS } from "@/lib/defaults";
import { installItOrganization } from "@/lib/it-org";
import { isValidChoice } from "@/lib/industries";
import type { FormState } from "@/app/login/actions";

const LEVELS = ["ENTRY", "TEAM_LEAD", "MANAGER", "ASSISTANT_HEAD", "DEPT_HEAD", "EXECUTIVE"] as const;
const headOf = (level: string) => (DEPT_BOUND_LEVELS as readonly string[]).includes(level);
const name = z.string().trim().min(2, "Enter a name of at least 2 letters.").max(80);
const done = () => revalidatePath("/organization");

export async function addDepartment(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireUser("/organization");
  const parsed = z.object({ name, parentId: z.string().optional() }).safeParse({ name: form.get("name"), parentId: form.get("parentId") || undefined });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { parentId } = parsed.data;
  if (parentId && !(await prisma.department.findFirst({ where: { id: parentId, organizationId: me.organizationId, archivedAt: null } }))) {
    return { error: "Choose a parent from the list." };
  }
  if (await prisma.department.findUnique({ where: { organizationId_name: { organizationId: me.organizationId, name: parsed.data.name } } })) {
    return { error: "A department with this name already exists." };
  }
  const d = await prisma.department.create({ data: { organizationId: me.organizationId, name: parsed.data.name, parentId } });
  await audit(me.id, "department.created", "Department", d.id, { name: d.name }, me.organizationId);
  done();
  return { ok: `${d.name} added.` };
}

export async function addSuggestedDepartments(names: string[]): Promise<FormState> {
  const me = await requireUser("/organization");
  const list = z.array(name).max(100).safeParse(names);
  if (!list.success) return { error: "Invalid suggestion." };
  const res = await prisma.department.createMany({
    data: list.data.map((n) => ({ organizationId: me.organizationId, name: n })),
    skipDuplicates: true,
  });
  await audit(me.id, "department.suggested_added", "Department", undefined, { names: list.data }, me.organizationId);
  done();
  return { ok: res.count ? `${res.count} department${res.count > 1 ? "s" : ""} added.` : "Those departments already exist." };
}

export async function setDepartmentArchived(id: string, archived: boolean) {
  const me = await requireUser("/organization");
  const d = await prisma.department.findFirst({ where: { id, organizationId: me.organizationId } });
  if (!d) return;
  await prisma.department.update({ where: { id }, data: { archivedAt: archived ? new Date() : null } });
  await audit(me.id, archived ? "department.archived" : "department.restored", "Department", id, { name: d.name }, me.organizationId);
  done();
}

export async function addPosition(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireUser("/organization");
  const parsed = z
    .object({ title: name, level: z.enum(LEVELS), departmentId: z.string().optional() })
    .safeParse({ title: form.get("title"), level: form.get("level"), departmentId: form.get("departmentId") || undefined });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { departmentId } = parsed.data;
  if (headOf(parsed.data.level) && !departmentId) return { error: `Choose which department this ${parsed.data.level === "DEPT_HEAD" ? "head" : "assistant head"} leads.` };
  if (departmentId && !(await prisma.department.findFirst({ where: { id: departmentId, organizationId: me.organizationId, archivedAt: null } }))) {
    return { error: "Choose a department from the list." };
  }
  const p = await prisma.position.create({ data: { organizationId: me.organizationId, ...parsed.data } });
  await audit(me.id, "position.created", "Position", p.id, { title: p.title, level: p.level }, me.organizationId);
  done();
  return { ok: `${p.title} added.` };
}

export async function addSuggestedPositions(items: { title: string; level: string; department?: string }[]): Promise<FormState> {
  const me = await requireUser("/organization");
  const list = z.array(z.object({ title: name, level: z.enum(LEVELS), department: name.optional() })).max(150).safeParse(items);
  if (!list.success) return { error: "Invalid suggestion." };
  if (list.data.some((p) => headOf(p.level) && !p.department)) return { error: "A head position needs its department. Add it with the form." };
  const existing = new Set((await prisma.position.findMany({ where: { organizationId: me.organizationId }, select: { title: true } })).map((p) => p.title));
  const fresh = list.data.filter((p) => !existing.has(p.title));
  // A suggestion that names its department creates that department when it does not exist yet.
  const deptId = new Map<string, string>();
  for (const n of new Set(fresh.map((p) => p.department).filter((d): d is string => !!d))) {
    const d = await prisma.department.upsert({ where: { organizationId_name: { organizationId: me.organizationId, name: n } }, update: { archivedAt: null }, create: { organizationId: me.organizationId, name: n } });
    deptId.set(n, d.id);
  }
  if (fresh.length) await prisma.position.createMany({ data: fresh.map((p) => ({ title: p.title, level: p.level, departmentId: p.department ? deptId.get(p.department) : null, organizationId: me.organizationId })) });
  await audit(me.id, "position.suggested_added", "Position", undefined, { titles: fresh.map((p) => p.title) }, me.organizationId);
  done();
  return { ok: fresh.length ? `${fresh.length} position${fresh.length > 1 ? "s" : ""} added.` : "Those positions already exist." };
}

export async function setPositionArchived(id: string, archived: boolean) {
  const me = await requireUser("/organization");
  const p = await prisma.position.findFirst({ where: { id, organizationId: me.organizationId } });
  if (!p) return;
  await prisma.position.update({ where: { id }, data: { archivedAt: archived ? new Date() : null } });
  await audit(me.id, archived ? "position.archived" : "position.restored", "Position", id, { title: p.title }, me.organizationId);
  done();
}

// Loads the IT corporation structure: departments with their hierarchy, positions by level, and links the job openings to them.
export async function installItOrgAction(): Promise<FormState> {
  const me = await requireUser("/organization");
  const r = await installItOrganization(me.organizationId, me.id);
  done();
  revalidatePath("/recruitment");
  revalidatePath("/careers");
  const bits = [`${r.departments} departments`, `${r.positions} positions`, `${r.jobsLinked} job openings linked`].join(", ");
  return { ok: r.departments + r.positions + r.jobsLinked + r.parented === 0 ? "The IT structure is already in place." : `Added ${bits}.${r.archived ? ` ${r.archived} unused generic positions archived.` : ""}` };
}

/**
 * Uploads the Official Company Logo from the Company Profile.
 * Automatically synchronizes to:
 * 1. App Navbar & Header Logo
 * 2. Super Admin photo (company entity identity)
 * 3. Digital ID Cards & Back Watermark (IdCardSettings.logoKey)
 * 4. Documents, Contracts, and Browser Favicon
 * Enforces a 10 MB file upload limit.
 */
export async function uploadCompanyLogo(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireUser("/organization");
  const isSuper = me.role.key === "SUPER_ADMIN" || can(me, "organization.manage") || can(me, "id.manage");
  if (!isSuper) {
    return { error: "Access Denied: Only Super Admin or authorized HR managers can update the official company logo." };
  }

  const file = form.get("logo");
  if (!file || !(file instanceof File) || file.size === 0) {
    return { error: "Please select an image file to upload." };
  }

  // 10 MB Limit
  if (file.size > 10 * 1024 * 1024) {
    return { error: "File exceeds the 10 MB limit. Please upload an image under 10 MB." };
  }

  const r = await saveImage(me.organizationId, file);
  if ("error" in r) return r;

  // 1. Update IdCardSettings logoKey
  await prisma.idCardSettings.upsert({
    where: { organizationId: me.organizationId },
    update: { logoKey: r.key },
    create: { organizationId: me.organizationId, logoKey: r.key },
  });

  // 2. Synchronize Super Admin employee picture (company identity)
  const superAdmin = await prisma.user.findFirst({
    where: {
      organizationId: me.organizationId,
      role: { key: "SUPER_ADMIN" },
      employee: { isNot: null },
    },
    select: { employee: { select: { id: true } } },
  });

  if (superAdmin?.employee) {
    await prisma.employee.update({
      where: { id: superAdmin.employee.id },
      data: { photoKey: r.key },
    });
  }

  await audit(me.id, "organization.logo_uploaded", "Organization", me.organizationId, { logoKey: r.key }, me.organizationId);

  revalidatePath("/organization");
  revalidatePath("/id", "layout");
  revalidatePath("/profile");
  revalidatePath("/dashboard");
  revalidatePath("/", "layout");

  return { ok: "Official Company Logo updated. It is now active across the entire application, navbar, ID cards, and documents." };
}

/**
 * Reverts the company logo to the default system logo.
 */
export async function removeCompanyLogo(): Promise<FormState> {
  const me = await requireUser("/organization");
  const isSuper = me.role.key === "SUPER_ADMIN" || can(me, "organization.manage") || can(me, "id.manage");
  if (!isSuper) {
    return { error: "Access Denied: Only Super Admin or authorized HR managers can modify the company logo." };
  }

  await prisma.idCardSettings.upsert({
    where: { organizationId: me.organizationId },
    update: { logoKey: null },
    create: { organizationId: me.organizationId, logoKey: null },
  });

  await audit(me.id, "organization.logo_removed", "Organization", me.organizationId, undefined, me.organizationId);

  revalidatePath("/organization");
  revalidatePath("/id", "layout");
  revalidatePath("/profile");
  revalidatePath("/dashboard");
  revalidatePath("/", "layout");

  return { ok: "Official Company Logo reverted to default system logo." };
}

const cleanStr = (v: unknown, max = 250) => {
  const s = String(v ?? "").trim();
  return s.length > max ? s.slice(0, max) : s;
};

/**
 * Saves the authoritative Company Profile information.
 */
export async function saveCompanyProfile(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireUser("/organization");
  const isSuper = me.role.key === "SUPER_ADMIN" || can(me, "organization.manage") || can(me, "id.manage");
  if (!isSuper) {
    return { error: "Access Denied: Only Super Admin or authorized HR managers can update the company profile." };
  }

  const nameInput = cleanStr(form.get("name"), 120);
  if (!nameInput || nameInput.length < 2) {
    return { error: "Please enter a valid company name (at least 2 characters)." };
  }

  const companyType = cleanStr(form.get("companyType"), 80) || "Corporation";
  const categoryKey = cleanStr(form.get("categoryKey"), 50);
  const industryKey = cleanStr(form.get("industryKey"), 50);
  const sizeKey = cleanStr(form.get("sizeKey"), 50);
  const address = cleanStr(form.get("address"), 250);
  const tagline = cleanStr(form.get("tagline"), 160);
  const yearEstablished = cleanStr(form.get("yearEstablished"), 20);
  const phone = cleanStr(form.get("phone"), 80);
  const email = cleanStr(form.get("email"), 120);
  const website = cleanStr(form.get("website"), 160);
  const secRegNo = cleanStr(form.get("secRegNo"), 60);
  const tin = cleanStr(form.get("tin"), 60);
  const sssEmployerNo = cleanStr(form.get("sssEmployerNo"), 60);
  const philhealthEmployerNo = cleanStr(form.get("philhealthEmployerNo"), 60);
  const pagibigEmployerNo = cleanStr(form.get("pagibigEmployerNo"), 60);
  const signatoryName = cleanStr(form.get("signatoryName"), 80);
  const signatoryTitle = cleanStr(form.get("signatoryTitle"), 80);
  const returnPolicy = cleanStr(form.get("returnPolicy"), 1000);
  const terms = cleanStr(form.get("terms"), 1500);

  // Category, industry and size travel together and must be a real combination from the list.
  if ((categoryKey || industryKey || sizeKey) && !isValidChoice(categoryKey, industryKey, sizeKey)) {
    return { error: "Choose the category, industry and size from the list." };
  }

  // 1. Update Organization Table
  await prisma.organization.update({
    where: { id: me.organizationId },
    data: {
      name: nameInput,
      ...(categoryKey ? { categoryKey } : {}),
      ...(industryKey ? { industryKey } : {}),
      ...(sizeKey ? { sizeKey } : {}),
    },
  });

  // 2. Read existing IdCardSettings to preserve badgeFooter or other properties
  const existingSettings = await prisma.idCardSettings.findUnique({
    where: { organizationId: me.organizationId },
  });

  let existingExtra: Record<string, string> = {};
  if (existingSettings?.footer) {
    try {
      existingExtra = JSON.parse(existingSettings.footer);
    } catch {
      existingExtra = { badgeFooter: existingSettings.footer };
    }
  }

  const updatedFooterJson = JSON.stringify({
    tagline,
    yearEstablished,
    phone,
    email,
    website,
    secRegNo,
    tin,
    sssEmployerNo,
    philhealthEmployerNo,
    pagibigEmployerNo,
    badgeFooter: existingExtra.badgeFooter || "AUTHENTIC · QCC",
  });

  // 3. Update IdCardSettings
  await prisma.idCardSettings.upsert({
    where: { organizationId: me.organizationId },
    update: {
      companyType,
      address,
      signatoryName: signatoryName || null,
      signatoryTitle: signatoryTitle || null,
      returnPolicy: returnPolicy || null,
      terms: terms || null,
      footer: updatedFooterJson,
    },
    create: {
      organizationId: me.organizationId,
      companyType,
      address,
      signatoryName: signatoryName || null,
      signatoryTitle: signatoryTitle || null,
      returnPolicy: returnPolicy || null,
      terms: terms || null,
      footer: updatedFooterJson,
    },
  });

  await audit(
    me.id,
    "organization.profile_saved",
    "Organization",
    me.organizationId,
    { name: nameInput, companyType, address },
    me.organizationId
  );

  done();
  revalidatePath("/id", "layout");
  revalidatePath("/profile");
  revalidatePath("/settings");
  revalidatePath("/dashboard");
  revalidatePath("/", "layout");

  return { ok: "Company Profile saved successfully. Changes are now reflected across the system." };
}

