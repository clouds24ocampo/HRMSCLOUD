import QRCode from "qrcode";
import { prisma } from "@/lib/prisma";
import { requestEvidence } from "@/lib/device";
import { formatDay, keyOfDbDate } from "@/lib/time";
import { initialsOf, DEFAULT_DEPARTMENT_COLORS, departmentTextColor } from "@/lib/id-card-style";
import { GOV_LABEL, maskGovId } from "@/lib/gov-ids";
import type { IdCardData } from "@/app/(app)/id/IdCard";

export const DEFAULT_TERMS = [
  "Identification: Carry the ID card at all times during working hours for identification purposes.",
  "Authorized Use: The ID card is strictly for official use and should not be shared or used for unauthorized purposes.",
];

export const idDesign = (organizationId: string) => prisma.idCardSettings.findUnique({ where: { organizationId } });

const longDay = (d: Date) => formatDay(keyOfDbDate(d), { month: "short", day: "numeric", year: "numeric" });
// Same month and day, some years later.
export const addYears = (d: Date, years: number) => new Date(Date.UTC(d.getUTCFullYear() + years, d.getUTCMonth(), d.getUTCDate()));

const CONTRACT_KEY_TO_STATUS: Record<string, string> = {
  REGULAR: "Regular",
  PROBATIONARY: "Probationary",
  PROJECT_BASED: "Project-Based",
  SEASONAL: "Seasonal",
  CASUAL: "Casual",
  CONSULTANT: "Consultant",
  FREELANCE: "Freelance",
  SUBCONTRACTOR: "Sub-Contractor",
  INTERN: "Intern",
  APPRENTICE: "Apprentice",
  TRAINEE: "Trainee",
  OJT: "OJT",
  VOLUNTEER: "Volunteer",
  DIRECTOR: "Director",
  OFFICER: "Officer",
};

// `revealNumbers`: the owner and HR see the government numbers in full. Everyone else who may open the card sees them masked.
export async function idCardFor(organizationId: string, employeeId: string, opts: { revealNumbers?: boolean } = {}): Promise<IdCardData | null> {
  const [e, s, org] = await Promise.all([
    prisma.employee.findFirst({
      where: { id: employeeId, organizationId },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        employeeNo: true,
        hireDate: true,
        photoKey: true,
        phone: true,
        email: true,
        address: true,
        emergencyContactName: true,
        emergencyContactPhone: true,
        bloodType: true,
        employeeSignatureKey: true,
        sssNo: true,
        philhealthNo: true,
        tinNo: true,
        pagibigNo: true,
        idIssuedOn: true,
        birthDate: true,
        position: { select: { title: true } },
        department: { select: { name: true } },
        user: { select: { role: { select: { name: true, key: true } } } },
        pds: { select: { data: true } },
        contracts: {
          where: { status: { in: ["SIGNED", "ISSUED"] } },
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { templateKey: true, title: true, signatureNote: true },
        },
        regulars: {
          orderBy: { effectiveFrom: "desc" },
          take: 1,
          select: { shift: { select: { startTime: true } } },
        },
      },
    }),
    idDesign(organizationId),
    prisma.organization.findUnique({ where: { id: organizationId }, select: { name: true } }),
  ]);
  if (!e || !org) return null;

  // Scanning the code opens the profile. Only someone allowed to see this person (HR, their supervisors) gets past sign-in.
  let origin = "http://localhost:3300";
  try {
    origin = (await requestEvidence()).origin;
  } catch {
    // fallback if called outside Next.js request context
  }
  const verifyUrl = `${origin}/employees/${e.id}?via=id`;
  const show = (v: string | null) => (opts.revealNumbers ? v : maskGovId(v));
  const terms = (s?.terms ?? "").split("\n").map((t) => t.trim()).filter(Boolean);

  const themeYear = s?.themeYear ?? new Date().getFullYear();
  const currentYearEnd = new Date(themeYear, 11, 31);
  const renewBy = currentYearEnd.toLocaleDateString("en-PH", { year: "numeric", month: "short", day: "numeric" });

  const deptName = e.department?.name ?? "";
  const customDepts = (s?.departmentColors as Record<string, string> | null) ?? {};
  const matchedPreset = DEFAULT_DEPARTMENT_COLORS.find(([name]) => name.toLowerCase() === deptName.toLowerCase());
  const departmentColor = customDepts[deptName] ?? matchedPreset?.[1] ?? "#35d0ff";
  const deptTextColor = departmentTextColor(departmentColor);

  const pds = (e.pds?.data as Record<string, unknown>) || {};
  const pdsEmergency = ((pds.emergency || pds.emergencyContact) as Record<string, string> | undefined) || {};
  const pdsPersonal = (pds.personal as Record<string, string> | undefined) || {};
  const pdsContact = (pds.contact as Record<string, string> | undefined) || {};
  const pdsAddress = (pds.address as Record<string, string> | undefined) || {};
  const pdsGov = (pds.govIds as Record<string, string> | undefined) || {};

  const pdsFullAddress = [
    pdsAddress.resHouse,
    pdsAddress.resStreet,
    pdsAddress.resSubdivision,
    pdsAddress.resBarangay,
    pdsAddress.resCity,
    pdsAddress.resProvince,
    pdsAddress.resZip,
  ]
    .filter(Boolean)
    .join(", ");

  // Nothing is ever made up for a real ID: what is not on file stays empty (the card shows a dash).
  const homeAddress = e.address || pdsFullAddress || "";
  const phone = e.phone || pdsContact.mobile || pdsContact.altMobile || "";
  const email = e.email || pdsContact.email || "";

  const emergencyName = e.emergencyContactName || pdsEmergency.name || "";
  const emergencyPhone = e.emergencyContactPhone || pdsEmergency.mobile || pdsEmergency.altPhone || pdsEmergency.contactNumber || "";
  const bloodType = e.bloodType || pdsPersonal.bloodType || "";

  const sss = e.sssNo || pdsGov.sss || null;
  const tin = e.tinNo || pdsGov.tin || null;
  const philhealth = e.philhealthNo || pdsGov.philhealth || null;
  const pagibig = e.pagibigNo || pdsGov.pagibig || null;
  const hireDateIso = e.hireDate ? keyOfDbDate(e.hireDate) : null;

  const activeContract = e.contracts?.[0];
  let category = "Regular";
  if (activeContract?.templateKey && CONTRACT_KEY_TO_STATUS[activeContract.templateKey]) {
    category = CONTRACT_KEY_TO_STATUS[activeContract.templateKey];
  } else if (e.user?.role.name) {
    category = e.user.role.name;
  }

  const shiftStarts = e.regulars?.[0]?.shift?.startTime ?? "";

  let employeeSignatureUrl: string | null = null;
  if (e.employeeSignatureKey) {
    employeeSignatureUrl = `/employees/${e.id}/signature?v=${e.employeeSignatureKey.slice(-8)}`;
  } else if (activeContract?.signatureNote) {
    try {
      const parsedSig = JSON.parse(activeContract.signatureNote);
      if (parsedSig && typeof parsedSig === "object" && parsedSig.signatureImage) {
        employeeSignatureUrl = parsedSig.signatureImage;
      }
    } catch {
      // ignore
    }
  }

  const companyType = s?.companyType ?? "Corporation";
  const address = s?.address ?? "";
  const fullOrgLabel =
    companyType && !org.name.toLowerCase().endsWith(companyType.toLowerCase())
      ? `${org.name} ${companyType}`
      : org.name;
  const rawReturnPolicy =
    s?.returnPolicy ??
    `If found, please return to ${fullOrgLabel} at the address on the front. This ID is company property and is not transferable. Report loss to HR right away.`;
  const returnPolicy = companyType
    ? rawReturnPolicy.replace(
        new RegExp(`(${companyType.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})\\s+\\1\\b`, "gi"),
        "$1"
      )
    : rawReturnPolicy;

  // Generate QR as both crisp SVG string and data URL
  const qrSvg = await QRCode.toString(e.employeeNo, { type: "svg", margin: 0, errorCorrectionLevel: "M" });
  const qrDataUrl = await QRCode.toDataURL(verifyUrl, { margin: 1, width: 240, errorCorrectionLevel: "M" });

  // Resolve effective company logo:
  // 1. Explicit ID card logo setting
  // 2. Super Admin photo (the superadmin is the company itself)
  // 3. Fallback to /logo.png
  let effectiveLogoKey = s?.logoKey;
  if (!effectiveLogoKey) {
    const superAdmin = await prisma.user.findFirst({
      where: { organizationId, role: { key: "SUPER_ADMIN" }, employee: { photoKey: { not: null } } },
      select: { employee: { select: { photoKey: true } } },
    });
    effectiveLogoKey = superAdmin?.employee?.photoKey ?? null;
  }

  const isSuperAdminAccount = e.user?.role?.key === "SUPER_ADMIN" || e.user?.role?.name === "Super Admin";
  const resolvedPosition = e.position?.title ?? (isSuperAdminAccount ? "Company Executive / Super Admin" : null);
  const resolvedDepartment = deptName || null;

  let resolvedFooter = s?.footer ?? null;
  if (resolvedFooter) {
    try {
      const parsed = JSON.parse(resolvedFooter);
      if (parsed && typeof parsed === "object" && typeof parsed.badgeFooter === "string") {
        resolvedFooter = parsed.badgeFooter || null;
      }
    } catch {
      // plain text footer
    }
  }

  return {
    org: org.name,
    orgInitials: initialsOf(org.name),
    companyType,
    title: s?.title ?? "EMPLOYEE ID",
    footer: resolvedFooter,
    address,
    logoUrl: effectiveLogoKey ? `/id/logo?v=${effectiveLogoKey.slice(-8)}` : "/logo.png",
    name: `${e.firstName} ${e.lastName}`,
    displayName: `${e.firstName} ${e.lastName}`,
    employeeNo: s?.showEmployeeNo === false ? null : e.employeeNo,
    position: s?.showPosition === false ? null : resolvedPosition,
    category,
    department: s?.showDepartment === false ? null : resolvedDepartment,
    departmentColor,
    departmentTextColor: deptTextColor,
    hireDate: s?.showHireDate === false ? null : longDay(e.hireDate),
    hireDateIso,
    shiftStarts,
    photoUrl: e.photoKey ? `/employees/${e.id}/photo?v=${e.photoKey.slice(-8)}` : null,
    contact: { address: homeAddress, phone, email },
    birthDate: e.birthDate ? longDay(e.birthDate) : pdsPersonal.birthDate ? longDay(new Date(pdsPersonal.birthDate)) : null,
    emergencyContact: { name: emergencyName, phone: emergencyPhone },
    bloodType,
    gov: [
      { label: GOV_LABEL.sss, value: show(sss) },
      { label: GOV_LABEL.philhealth, value: show(philhealth) },
      { label: GOV_LABEL.tin, value: show(tin) },
      { label: GOV_LABEL.pagibig, value: show(pagibig) },
    ],
    // The same masking rule as `gov`: this object reaches the browser, so it must never carry more than the viewer may see.
    govRaw: {
      sss: show(sss) ?? "",
      tin: show(tin) ?? "",
      philhealth: show(philhealth) ?? "",
      pagibig: show(pagibig) ?? "",
    },
    govMasked: !opts.revealNumbers,
    terms: terms.length ? terms : DEFAULT_TERMS,
    issuedOn: e.idIssuedOn ? longDay(e.idIssuedOn) : longDay(e.hireDate),
    expiresOn: e.idIssuedOn ? longDay(addYears(e.idIssuedOn, s?.validYears ?? 2)) : null,
    renewBy,
    themeYear,
    color1: s?.color1 ?? "#06122e",
    color2: s?.color2 ?? "#0b2a5c",
    accentColor: s?.accentColor ?? "#35d0ff",
    fontFamily: s?.fontFamily ?? "Orbitron, Eurostile, 'Segoe UI', sans-serif",
    fontSize: s?.fontSize ?? 21,
    returnPolicy,
    signatory: {
      name: s?.signatoryName ?? null,
      title: s?.signatoryTitle ?? null,
      signatureUrl: s?.signatureKey ? `/id/signature?v=${s.signatureKey.slice(-8)}` : null,
    },
    employeeSignatureUrl,
    qr: qrDataUrl,
    qrSvg,
  };
}
