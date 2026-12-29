import { prisma } from "@/lib/prisma";

export type EmploymentContractType =
  | "REGULAR"
  | "PROBATIONARY"
  | "PROJECT_BASED"
  | "CONSULTANT"
  | "CUSTOM";

export interface TenureInfo {
  days: number;
  months: number;
  years: number;
  isOneYear: boolean;
  isSixMonths: boolean;
  hireDateStr: string;
}

export function calculateTenure(
  hireDate: Date | string,
  asOf: Date | string = new Date(),
): TenureInfo {
  const h = typeof hireDate === "string" ? new Date(hireDate) : hireDate;
  const now = typeof asOf === "string" ? new Date(asOf) : asOf;
  const diffTime = Math.max(0, now.getTime() - h.getTime());
  const days = Math.floor(diffTime / (1000 * 60 * 60 * 24));
  const months = Math.floor(days / 30.4375);
  const years = Math.floor(days / 365);
  const hireDateStr = h.toISOString().slice(0, 10);

  return {
    days,
    months,
    years,
    isOneYear: days >= 365,
    isSixMonths: days >= 180,
    hireDateStr,
  };
}

export interface DoleLeaveRule {
  code: string;
  name: string;
  statutoryDays: number;
  paid: boolean;
  minMonthsTenure: number;
  requiresRegular: boolean;
  applicableGender: "ALL" | "FEMALE" | "MALE";
  legalBasis: string;
  governingLaw: string;
  documentRequirements: string;
  processToAcquire: string[];
  conversionToCash: string;
}

export const DOLE_LEAVE_RULES: Record<string, DoleLeaveRule> = {
  SIL: {
    code: "SIL",
    name: "Service Incentive Leave",
    statutoryDays: 5,
    paid: true,
    minMonthsTenure: 12,
    requiresRegular: false, // Applies to both regular and probationary upon completing 1 year of service
    applicableGender: "ALL",
    legalBasis:
      "Article 95 of Presidential Decree No. 442 (Labor Code of the Philippines) as amended. Mandatory 5 days with pay after one year of continuous service.",
    governingLaw: "Labor Code Art. 95 & DOLE Handbook on Statutory Monetary Benefits",
    documentRequirements:
      "Proof of 1 year (12 months) of completed employment service. No medical certificate required for vacation/personal use.",
    processToAcquire: [
      "1. Starts strictly at 0 days upon hire during the first 12 months.",
      "2. Render at least 12 months (1 year) of continuous service from hire date.",
      "3. On the 365th day, 5 days are legally unlocked and credited.",
      "4. File leave application at least 5 working days in advance (except sudden illness).",
      "5. All unused SIL credits at the end of the year are legally commutable to cash pursuant to DOLE regulations.",
    ],
    conversionToCash: "Yes, mandatory by law if unused at calendar year-end or separation.",
  },
  VL: {
    code: "VL",
    name: "Vacation Leave",
    statutoryDays: 15,
    paid: true,
    minMonthsTenure: 6,
    requiresRegular: true,
    applicableGender: "ALL",
    legalBasis:
      "Company Policy / Collective Bargaining Agreement (CBA) above Labor Code minimums. Reserved for Regularized Employees.",
    governingLaw: "DOLE Omnibus Rules Implementing the Labor Code & Employment Contract",
    documentRequirements:
      "Regular Employment Status / Certificate of Regularization following probationary period.",
    processToAcquire: [
      "1. Balance starts at 0 for probationary and new employees.",
      "2. Successfully complete the 6-month probationary performance evaluation.",
      "3. Attain Regular Employment status certified by HR and Management.",
      "4. Annual leave credits are credited automatically or upon HR endorsement.",
      "5. Apply through the Quantum Cloud H.R.M.S. with at least 3 days advance supervisor notice.",
    ],
    conversionToCash: "Subject to company CBA or handbook carry-over / monetization policy.",
  },
  SL: {
    code: "SL",
    name: "Sick Leave",
    statutoryDays: 10,
    paid: true,
    minMonthsTenure: 6,
    requiresRegular: true,
    applicableGender: "ALL",
    legalBasis:
      "Company Policy / CBA benefit for medical care and physical recovery. Reserved for Regular Employees.",
    governingLaw: "DOLE Guidelines on Health and Safety & Employment Contract",
    documentRequirements:
      "Medical Certificate signed by a licensed physician for absences exceeding 1-2 consecutive days.",
    processToAcquire: [
      "1. Starts at 0 for new hires until regularization.",
      "2. Unlocks upon attainment of Regular status (or pro-rata 0.83 days/month).",
      "3. Notify immediate supervisor via Quantum Cloud H.R.M.S. or SMS within 2 hours of shift start.",
      "4. Submit Medical Certificate to HR upon return to work.",
      "5. Supervisor reviews and approves with medical proof validation.",
    ],
    conversionToCash: "Subject to company policy; unused balances may convert to cash or carry over.",
  },
  MATERNITY: {
    code: "MATERNITY",
    name: "Maternity Leave",
    statutoryDays: 105,
    paid: true,
    minMonthsTenure: 0,
    requiresRegular: false, // All covered female employees, regardless of employment status
    applicableGender: "FEMALE",
    legalBasis:
      "Republic Act No. 11210 (105-Day Expanded Maternity Leave Law). 105 days for live childbirth (+15 days for solo parent), 60 days for miscarriage.",
    governingLaw: "RA 11210 & SSS Law (RA 11199)",
    documentRequirements:
      "SSS Maternity Notification (Mat-1), Ultrasound / Medical Certificate, Proof of at least 3 monthly SSS contributions in the 12-month period prior to delivery.",
    processToAcquire: [
      "1. Balance starts at 0 until verified qualifying pregnancy event.",
      "2. Notify employer through Quantum Cloud H.R.M.S. upon knowledge of pregnancy.",
      "3. Submit SSS Maternity Notification and ultrasound report to HR.",
      "4. HR processes SSS advance reimbursement and company salary differential.",
      "5. Full 105 calendar days credited for maternal rest and infant care.",
    ],
    conversionToCash: "Not commutable to cash. Non-transferable except up to 7 days to child's father.",
  },
  PATERNITY: {
    code: "PATERNITY",
    name: "Paternity Leave",
    statutoryDays: 7,
    paid: true,
    minMonthsTenure: 0,
    requiresRegular: false,
    applicableGender: "MALE",
    legalBasis:
      "Republic Act No. 8187 (Paternity Leave Act of 1996). 7 calendar days with full pay for first 4 deliveries of lawful spouse.",
    governingLaw: "RA 8187 & DOLE Implementing Rules",
    documentRequirements:
      "PSA Marriage Certificate, Birth Certificate of newborn or hospital certification of delivery/miscarriage.",
    processToAcquire: [
      "1. Balance starts at 0 until qualifying birth by legitimate spouse.",
      "2. Must be a legally married male employee cohabiting with spouse.",
      "3. Notify employer of spouse's expected delivery date.",
      "4. Submit copy of Marriage Certificate and Hospital Delivery Notice.",
      "5. Can be availed before, during, or within 60 days of spouse's delivery.",
    ],
    conversionToCash: "Not convertible to cash; expires if not used within 60 days after childbirth.",
  },
  SOLO_PARENT: {
    code: "SOLO_PARENT",
    name: "Solo Parent Leave",
    statutoryDays: 7,
    paid: true,
    minMonthsTenure: 6,
    requiresRegular: false,
    applicableGender: "ALL",
    legalBasis:
      "Republic Act No. 8972 as amended by Republic Act No. 11861 (Expanded Solo Parents Welfare Act). 7 working days with full pay annually.",
    governingLaw: "RA 8972, RA 11861 & DSWD-DOLE IRR",
    documentRequirements:
      "Valid Solo Parent Identification Card (SPIC) issued by City/Municipal Social Welfare and Development Office (CSWDO/MSWDO).",
    processToAcquire: [
      "1. Balance starts strictly at 0 days upon hire.",
      "2. Employee must complete at least six (6) months of continuous service.",
      "3. Employee must register with local DSWD/CSWDO and obtain valid Solo Parent ID.",
      "4. Submit official Solo Parent ID to HR for verification.",
      "5. File request through Quantum Cloud H.R.M.S. with at least 5 days notice except emergency.",
    ],
    conversionToCash: "Not commutable to cash; forfeited if unavailed at the end of the calendar year.",
  },
  VAWC: {
    code: "VAWC",
    name: "VAWC Leave (Anti-Violence Against Women & Children)",
    statutoryDays: 10,
    paid: true,
    minMonthsTenure: 0,
    requiresRegular: false,
    applicableGender: "FEMALE",
    legalBasis:
      "Republic Act No. 9262 (Anti-Violence Against Women and Their Children Act of 2004), Section 43. 10 days paid leave.",
    governingLaw: "RA 9262 & DOLE Department Order No. 61-04",
    documentRequirements:
      "Barangay Protection Order (BPO), Temporary Protection Order (TPO), Permanent Protection Order (PPO), or Certification from Punong Barangay / Court / Police / Prosecutor.",
    processToAcquire: [
      "1. Starts at 0 until qualifying protective condition arises.",
      "2. Female employee or dependent child is victim of physical, emotional, or economic abuse.",
      "3. Submit official BPO, TPO, or Barangay/Police certification to HR in strict confidentiality.",
      "4. Immediate automatic or expedited HR credit approval.",
      "5. Extendible when necessity arises as specified in protection order.",
    ],
    conversionToCash: "Non-cumulative and non-commutable to cash.",
  },
  MAGNA_CARTA: {
    code: "MAGNA_CARTA",
    name: "Special Leave for Women (Magna Carta of Women)",
    statutoryDays: 60,
    paid: true,
    minMonthsTenure: 6,
    requiresRegular: false,
    applicableGender: "FEMALE",
    legalBasis:
      "Republic Act No. 9710 (The Magna Carta of Women), Section 18. Up to two (2) months (60 calendar days) full pay following surgery for gynecological disorders.",
    governingLaw: "RA 9710 & DOLE Guidelines / Department Order No. 112-11",
    documentRequirements:
      "Comprehensive Medical Certificate, surgical operation notes, and histopathology report from an attending gynecologist/surgeon.",
    processToAcquire: [
      "1. Starts strictly at 0 days until service and surgical conditions exist.",
      "2. Employee must have rendered at least six (6) months aggregate service in past 12 months.",
      "3. Undergo surgical procedure due to gynecological disorder (e.g. hysterectomy, myomectomy, mastectomy).",
      "4. Submit medical certificate and surgical records within reasonable time.",
      "5. HR credits up to 60 calendar days paid leave for postoperative recovery.",
    ],
    conversionToCash: "Non-cumulative and non-convertible to cash.",
  },
  BEREAVEMENT: {
    code: "BEREAVEMENT",
    name: "Bereavement Leave",
    statutoryDays: 3,
    paid: true,
    minMonthsTenure: 0,
    requiresRegular: true,
    applicableGender: "ALL",
    legalBasis:
      "Company Compassionate Benefit / CBA provision for death of an immediate family member (spouse, child, parent, sibling).",
    governingLaw: "DOLE Best Practices & Company Employee Handbook",
    documentRequirements:
      "PSA Death Certificate or certified funeral documentation showing relationship.",
    processToAcquire: [
      "1. Balance starts at 0 until unfortunate demise of immediate family member.",
      "2. Immediate notice to supervisor to excuse from active duty.",
      "3. Submit copy of Death Certificate or obituary proof upon resumption of work.",
      "4. 3 to 5 paid days approved for funeral arrangements and mourning.",
    ],
    conversionToCash: "Non-convertible to cash.",
  },
  EMERGENCY: {
    code: "EMERGENCY",
    name: "Emergency / Calamity Leave",
    statutoryDays: 3,
    paid: true,
    minMonthsTenure: 0,
    requiresRegular: true,
    applicableGender: "ALL",
    legalBasis:
      "Company Policy / Labor Advisory on Calamity and Disaster Relief for employees stranded or affected by natural disasters.",
    governingLaw: "DOLE Labor Advisories on Natural Calamities & Disasters",
    documentRequirements:
      "Barangay Calamity Declaration or Disaster Risk Reduction Notice for affected residence.",
    processToAcquire: [
      "1. Starts at 0 until state of calamity or localized emergency occurs.",
      "2. Notify company of inability to report due to floods, earthquakes, or severe weather.",
      "3. HR validates official government disaster declaration in employee's locality.",
      "4. Credit applied to prevent salary loss or attendance penalty.",
    ],
    conversionToCash: "Non-convertible to cash.",
  },
};

export interface EntitlementEvaluation {
  code: string;
  name: string;
  entitled: boolean;
  entitledDays: number;
  tenureMonths: number;
  tenureDays: number;
  status:
    | "QUALIFIED"
    | "WAITING_TENURE"
    | "PROBATIONARY_EXCLUDED"
    | "CONTRACT_EXCLUDED"
    | "INELIGIBLE_DEMOGRAPHIC";
  reason: string;
  unlockDate: string | null;
  legalBasis: string;
  governingLaw: string;
  documentRequirements: string;
  processToAcquire: string[];
  requiresRegular: boolean;
  creditMode: "AUTOMATIC" | "FOR_APPROVAL";
}

export function evaluateEntitlement(
  employee: {
    id: string;
    hireDate: Date | string;
    contractTemplate?: string;
  },
  leaveType: {
    id: string;
    code?: string | null;
    name: string;
    annualDays: number;
    paid: boolean;
    minMonthsTenure?: number;
    requiresRegular?: boolean;
    creditMode?: string;
    legalBasis?: string | null;
    documentReq?: string | null;
    applicableGender?: string | null;
  },
  options?: {
    today?: Date | string;
    gender?: string | null;
    isSoloParent?: boolean;
  },
): EntitlementEvaluation {
  const today = options?.today ?? new Date();
  const tenure = calculateTenure(employee.hireDate, today);
  const contract = (employee.contractTemplate ?? "REGULAR").toUpperCase();
  const isSubcontractor =
    contract === "PROJECT_BASED" ||
    contract === "CONSULTANT" ||
    contract === "CUSTOM";
  const isProbationary = contract === "PROBATIONARY";

  // Match known rule or custom
  const ruleKey =
    leaveType.code ??
    Object.keys(DOLE_LEAVE_RULES).find((k) =>
      leaveType.name.toLowerCase().includes(DOLE_LEAVE_RULES[k].name.toLowerCase()),
    ) ??
    "SIL";
  const standardRule = DOLE_LEAVE_RULES[ruleKey];

  const minMonths = leaveType.minMonthsTenure ?? standardRule?.minMonthsTenure ?? 0;
  const requiresRegular =
    leaveType.requiresRegular ?? standardRule?.requiresRegular ?? false;
  const applicableGender =
    leaveType.applicableGender ?? standardRule?.applicableGender ?? "ALL";
  const legalBasis =
    leaveType.legalBasis ?? standardRule?.legalBasis ?? "Philippine Labor Code";
  const governingLaw = standardRule?.governingLaw ?? "DOLE Statutory Guidelines";
  const documentRequirements =
    leaveType.documentReq ??
    standardRule?.documentRequirements ??
    "Employment & Tenure Verification";
  const processToAcquire =
    standardRule?.processToAcquire ?? [
      "1. Starts at zero upon hiring.",
      "2. Complete service and tenure requirements.",
      "3. File application via Quantum Cloud H.R.M.S.",
    ];
  const creditMode =
    (leaveType.creditMode as "AUTOMATIC" | "FOR_APPROVAL") ?? "AUTOMATIC";

  // Check 1: Excluded engagement (Subcontractor / Consultant)
  if (isSubcontractor) {
    return {
      code: ruleKey,
      name: leaveType.name,
      entitled: false,
      entitledDays: 0,
      tenureMonths: tenure.months,
      tenureDays: tenure.days,
      status: "CONTRACT_EXCLUDED",
      reason:
        "Subcontractors, project-based workers, and independent consultants are not covered by statutory employee leave benefits under the Labor Code.",
      unlockDate: null,
      legalBasis,
      governingLaw,
      documentRequirements,
      processToAcquire,
      requiresRegular,
      creditMode,
    };
  }

  // Check 2: Gender/Demographic constraint
  if (
    applicableGender !== "ALL" &&
    options?.gender &&
    options.gender.toUpperCase() !== applicableGender
  ) {
    return {
      code: ruleKey,
      name: leaveType.name,
      entitled: false,
      entitledDays: 0,
      tenureMonths: tenure.months,
      tenureDays: tenure.days,
      status: "INELIGIBLE_DEMOGRAPHIC",
      reason: `Statutory leave is applicable exclusively to ${applicableGender.toLowerCase()} employees under Philippine law.`,
      unlockDate: null,
      legalBasis,
      governingLaw,
      documentRequirements,
      processToAcquire,
      requiresRegular,
      creditMode,
    };
  }

  // Check 3: Regular employment requirement
  if (requiresRegular && isProbationary) {
    const unlockDate = new Date(employee.hireDate);
    unlockDate.setDate(unlockDate.getDate() + 180);
    return {
      code: ruleKey,
      name: leaveType.name,
      entitled: false,
      entitledDays: 0,
      tenureMonths: tenure.months,
      tenureDays: tenure.days,
      status: "PROBATIONARY_EXCLUDED",
      reason:
        "Starts at 0 during probation. Reserved strictly for Regular employees upon passing 6-month probationary evaluation.",
      unlockDate: unlockDate.toISOString().slice(0, 10),
      legalBasis,
      governingLaw,
      documentRequirements,
      processToAcquire,
      requiresRegular,
      creditMode,
    };
  }

  // Check 4: Tenure minimums (e.g. 1 year for SIL, 6 months for Solo Parent / Magna Carta)
  if (minMonths > 0 && tenure.months < minMonths) {
    const requiredDays = Math.ceil(minMonths * 30.4375);
    const unlockDate = new Date(employee.hireDate);
    unlockDate.setDate(unlockDate.getDate() + requiredDays);
    const remainingDays = Math.max(1, requiredDays - tenure.days);

    return {
      code: ruleKey,
      name: leaveType.name,
      entitled: false,
      entitledDays: 0,
      tenureMonths: tenure.months,
      tenureDays: tenure.days,
      status: "WAITING_TENURE",
      reason: `Starts at 0. Requires at least ${minMonths} months (${minMonths >= 12 ? "1 year" : `${minMonths} mos`}) of continuous service under Labor Code/statutory rules. Current tenure: ${tenure.months} month${tenure.months === 1 ? "" : "s"} (${remainingDays} days remaining until entitlement).`,
      unlockDate: unlockDate.toISOString().slice(0, 10),
      legalBasis,
      governingLaw,
      documentRequirements,
      processToAcquire,
      requiresRegular,
      creditMode,
    };
  }

  // Qualified!
  return {
    code: ruleKey,
    name: leaveType.name,
    entitled: true,
    entitledDays: leaveType.annualDays,
    tenureMonths: tenure.months,
    tenureDays: tenure.days,
    status: "QUALIFIED",
    reason: `Legally entitled pursuant to ${legalBasis}. Employee has rendered ${tenure.months} months (${(tenure.days / 365.25).toFixed(1)} years) of continuous service.`,
    unlockDate: null,
    legalBasis,
    governingLaw,
    documentRequirements,
    processToAcquire,
    requiresRegular,
    creditMode,
  };
}

export interface EmployeeLeaveCard {
  leaveTypeId: string;
  code: string;
  name: string;
  paid: boolean;
  statutoryAnnualDays: number;
  entitledDays: number;
  creditedDays: number;
  availableDays: number;
  usedDays: number;
  pendingRequestDays: number;
  pendingCreditApproval: boolean;
  isZero: boolean;
  evaluation: EntitlementEvaluation;
}

export async function getEmployeeLeaveCards(
  organizationId: string,
  employeeId: string,
  year: number = new Date().getFullYear(),
): Promise<EmployeeLeaveCard[]> {
  const [emp, types, requests, grants] = await Promise.all([
    prisma.employee.findUnique({
      where: { id: employeeId, organizationId },
      include: {
        contracts: { take: 1, orderBy: { createdAt: "desc" } },
        pds: true,
      },
    }),
    prisma.leaveType.findMany({
      where: { organizationId, archivedAt: null },
      orderBy: { name: "asc" },
    }),
    prisma.leaveRequest.findMany({
      where: {
        employeeId,
        organizationId,
        status: { in: ["PENDING", "APPROVED"] },
        startDate: {
          gte: new Date(`${year}-01-01`),
          lte: new Date(`${year}-12-31`),
        },
      },
      select: { leaveTypeId: true, days: true, status: true },
    }),
    prisma.leaveCreditGrant.findMany({
      where: { employeeId, organizationId, year },
    }),
  ]);

  if (!emp) return [];

  const grantMap = new Map(grants.map((g) => [g.leaveTypeId, g]));

  return types.map((t) => {
    const contractTemplate = emp.contracts[0]?.templateKey ?? "REGULAR";
    const evaluation = evaluateEntitlement(
      { id: emp.id, hireDate: emp.hireDate, contractTemplate },
      t,
      { today: new Date() },
    );

    const existingGrant = grantMap.get(t.id);
    let creditedDays = 0;
    let pendingCreditApproval = false;

    if (t.creditMode === "FOR_APPROVAL") {
      if (existingGrant?.status === "ACTIVE") {
        creditedDays = existingGrant.days;
      } else if (existingGrant?.status === "PENDING_APPROVAL") {
        pendingCreditApproval = true;
        creditedDays = 0;
      } else if (!existingGrant && evaluation.entitled) {
        // Qualified but not yet approved
        pendingCreditApproval = true;
        creditedDays = 0;
      }
    } else {
      // AUTOMATIC MODE
      // If qualified, automatic credits equal entitledDays
      creditedDays = evaluation.entitled ? evaluation.entitledDays : 0;
    }

    const usedDays = requests
      .filter((r) => r.leaveTypeId === t.id && r.status === "APPROVED")
      .reduce((sum, r) => sum + r.days, 0);

    const pendingRequestDays = requests
      .filter((r) => r.leaveTypeId === t.id && r.status === "PENDING")
      .reduce((sum, r) => sum + r.days, 0);

    const availableDays = Math.max(
      0,
      creditedDays - usedDays - pendingRequestDays,
    );

    return {
      leaveTypeId: t.id,
      code: evaluation.code,
      name: t.name,
      paid: t.paid,
      statutoryAnnualDays: t.annualDays,
      entitledDays: evaluation.entitledDays,
      creditedDays,
      availableDays,
      usedDays,
      pendingRequestDays,
      pendingCreditApproval,
      isZero: availableDays === 0,
      evaluation,
    };
  });
}
