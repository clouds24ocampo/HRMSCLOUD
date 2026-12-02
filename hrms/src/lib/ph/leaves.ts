// DOLE, NLRC & Philippine Statutory Leave Presets
// Governed by the Labor Code of the Philippines (PD 442) and special social legislations.
// Leaves start strictly at ZERO until statutory or company entitlement thresholds are met.
export type LeavePreset = {
  code: string;
  name: string;
  annualDays: number;
  paid: boolean;
  minMonthsTenure: number;
  requiresRegular: boolean;
  creditMode: "AUTOMATIC" | "FOR_APPROVAL";
  sector: "PRIVATE" | "GOVERNMENT" | "BOTH";
  basis: string;
  legalBasis: string;
  governingLaw: string;
  documentRequirements: string;
  processToAcquire: string[];
};

export const LEAVE_PRESETS: LeavePreset[] = [
  {
    code: "SIL",
    name: "Service incentive leave",
    annualDays: 5,
    paid: true,
    minMonthsTenure: 12,
    requiresRegular: false,
    creditMode: "AUTOMATIC",
    sector: "PRIVATE",
    basis:
      "Labor Code art. 95: 5 days a year after at least one full year (12 months) of continuous service. Commutable to cash at calendar year-end if unused.",
    legalBasis:
      "Article 95 of Presidential Decree No. 442 (Labor Code of the Philippines) as amended.",
    governingLaw: "Labor Code Art. 95 & DOLE Handbook on Statutory Monetary Benefits",
    documentRequirements: "1 year of completed service from hire date.",
    processToAcquire: [
      "Starts at 0 days upon hire.",
      "Render 12 full continuous months of service.",
      "Unlocked automatically on the 1st work anniversary.",
      "Commutable to cash if unused.",
    ],
  },
  {
    code: "VL",
    name: "Vacation leave",
    annualDays: 15,
    paid: true,
    minMonthsTenure: 6,
    requiresRegular: true,
    creditMode: "AUTOMATIC",
    sector: "PRIVATE",
    basis:
      "Company policy / CBA benefit for rest and recreation. Reserved for Regular employees upon passing 6-month probationary evaluation.",
    legalBasis: "CBA / Employment Contract & DOLE Omnibus Rules",
    governingLaw: "DOLE Best Practices & Company Policy",
    documentRequirements: "Regularization certification.",
    processToAcquire: [
      "Starts at 0 for probationary employees.",
      "Unlocks upon successful regularization.",
      "File 3-5 days prior to desired vacation date.",
    ],
  },
  {
    code: "SL",
    name: "Sick leave",
    annualDays: 10,
    paid: true,
    minMonthsTenure: 6,
    requiresRegular: true,
    creditMode: "AUTOMATIC",
    sector: "PRIVATE",
    basis:
      "Company policy / CBA benefit for medical care and recovery. Reserved for Regular employees.",
    legalBasis: "Company Handbook & DOLE Occupational Safety and Health Standards",
    governingLaw: "DOLE OSHS & CBA",
    documentRequirements: "Medical Certificate for absences > 1 day.",
    processToAcquire: [
      "Starts at 0 for probationary employees.",
      "Unlocks upon regularization.",
      "Notify supervisor within 2 hours of shift start.",
      "Submit medical certificate upon return.",
    ],
  },
  {
    code: "MATERNITY",
    name: "Maternity leave",
    annualDays: 105,
    paid: true,
    minMonthsTenure: 0,
    requiresRegular: false,
    creditMode: "FOR_APPROVAL",
    sector: "BOTH",
    basis:
      "RA 11210: 105 days for live childbirth (120 for solo parent, 60 for miscarriage). All covered female employees regardless of status.",
    legalBasis: "Republic Act No. 11210 (105-Day Expanded Maternity Leave Law).",
    governingLaw: "RA 11210 & SSS Law (RA 11199)",
    documentRequirements:
      "SSS Maternity Notification (Mat-1) + Ultrasound/Medical Certificate confirming pregnancy.",
    processToAcquire: [
      "Starts at 0 until verified qualifying pregnancy.",
      "Submit SSS Mat-1 & ultrasound report to HR.",
      "HR reviews SSS qualification and approves credit.",
      "Full 105 calendar days credited.",
    ],
  },
  {
    code: "PATERNITY",
    name: "Paternity leave",
    annualDays: 7,
    paid: true,
    minMonthsTenure: 0,
    requiresRegular: false,
    creditMode: "FOR_APPROVAL",
    sector: "BOTH",
    basis:
      "RA 8187: 7 days with full pay for married male employees for the first 4 deliveries of legitimate spouse.",
    legalBasis: "Republic Act No. 8187 (Paternity Leave Act of 1996).",
    governingLaw: "RA 8187 & DOLE Implementing Rules",
    documentRequirements:
      "PSA Marriage Certificate + Hospital childbirth certificate of spouse.",
    processToAcquire: [
      "Starts at 0 until birth event of legitimate spouse.",
      "Submit Marriage Certificate and birth record.",
      "HR validates proof and approves credit.",
      "Avail within 60 days of childbirth.",
    ],
  },
  {
    code: "SOLO_PARENT",
    name: "Solo parent leave",
    annualDays: 7,
    paid: true,
    minMonthsTenure: 6,
    requiresRegular: false,
    creditMode: "FOR_APPROVAL",
    sector: "BOTH",
    basis:
      "RA 8972 as amended by RA 11861: 7 working days with full pay annually for qualified solo parents with at least 6 months of continuous service.",
    legalBasis:
      "Republic Act No. 8972 as amended by Republic Act No. 11861 (Expanded Solo Parents Welfare Act).",
    governingLaw: "RA 8972 & RA 11861",
    documentRequirements:
      "Valid Solo Parent Identification Card (SPIC) issued by LGU / DSWD.",
    processToAcquire: [
      "Starts strictly at 0 days upon hire.",
      "Render at least 6 months continuous service.",
      "Submit valid DSWD/LGU Solo Parent ID to HR.",
      "HR approves 7-day annual credit.",
    ],
  },
  {
    code: "VAWC",
    name: "VAWC leave",
    annualDays: 10,
    paid: true,
    minMonthsTenure: 0,
    requiresRegular: false,
    creditMode: "FOR_APPROVAL",
    sector: "BOTH",
    basis:
      "RA 9262: up to 10 days with full pay for female employees who are victims of violence against women and their children.",
    legalBasis: "Republic Act No. 9262, Section 43.",
    governingLaw: "RA 9262 & DOLE Department Order No. 61-04",
    documentRequirements:
      "Barangay Protection Order (BPO), Temporary Protection Order (TPO), or Court/Police Certification.",
    processToAcquire: [
      "Starts at 0 until qualifying protective condition.",
      "Submit BPO/TPO or Barangay/Court certification to HR.",
      "Expedited confidential HR credit approval.",
      "10 paid days credited immediately.",
    ],
  },
  {
    code: "MAGNA_CARTA",
    name: "Special leave for women",
    annualDays: 60,
    paid: true,
    minMonthsTenure: 6,
    requiresRegular: false,
    creditMode: "FOR_APPROVAL",
    sector: "BOTH",
    basis:
      "RA 9710: up to 2 months (60 days) full pay following surgery for gynecological disorders for female employees with at least 6 months service in past 12 months.",
    legalBasis: "Republic Act No. 9710 (The Magna Carta of Women), Section 18.",
    governingLaw: "RA 9710 & DOLE Guidelines D.O. 112-11",
    documentRequirements:
      "Medical Certificate and surgical operative technique report from attending gynecologist.",
    processToAcquire: [
      "Starts at 0 until qualifying gynecological surgery.",
      "Must have at least 6 months aggregate service in past 12 months.",
      "Submit medical certificate and surgical records.",
      "HR validates and approves up to 60 days paid postoperative leave.",
    ],
  },
  {
    code: "BEREAVEMENT",
    name: "Bereavement leave",
    annualDays: 3,
    paid: true,
    minMonthsTenure: 0,
    requiresRegular: true,
    creditMode: "FOR_APPROVAL",
    sector: "BOTH",
    basis:
      "Company policy for death of an immediate family member (spouse, child, parent, sibling).",
    legalBasis: "Company Handbook & DOLE Best Practice Guidelines",
    governingLaw: "Company Handbook",
    documentRequirements: "PSA Death Certificate or certified obituary.",
    processToAcquire: [
      "Starts at 0 until immediate family bereavement event.",
      "Notify supervisor immediately.",
      "Submit proof of death upon return to work.",
      "3 paid days credited and approved.",
    ],
  },
  {
    code: "EMERGENCY",
    name: "Special emergency (calamity) leave",
    annualDays: 3,
    paid: true,
    minMonthsTenure: 0,
    requiresRegular: true,
    creditMode: "FOR_APPROVAL",
    sector: "BOTH",
    basis:
      "Company / Civil Service policy: up to 3-5 days for employees affected by a natural calamity or disaster.",
    legalBasis: "DOLE Labor Advisories on Calamities & Disasters",
    governingLaw: "DOLE & Local Disaster Risk Reduction Councils",
    documentRequirements: "Barangay Calamity / NDRRMC Declaration of locality.",
    processToAcquire: [
      "Starts at 0 until natural calamity event.",
      "Notify management of calamity condition/isolation.",
      "HR validates local disaster declaration and approves credit.",
    ],
  },
  // Government (Civil Service) leave. Accrual by month is not modeled: the yearly total is granted at once.
  {
    code: "CSC_VL",
    name: "Vacation leave (Civil Service)",
    annualDays: 15,
    paid: true,
    minMonthsTenure: 0,
    requiresRegular: false,
    creditMode: "AUTOMATIC",
    sector: "GOVERNMENT",
    basis: "CSC leave rules: 15 days a year (1.25 days a month). 5 days are mandatory (forced) leave.",
    legalBasis: "Civil Service leave rules",
    governingLaw: "Civil Service leave rules",
    documentRequirements: "As required by the agency's human resource office.",
    processToAcquire: ["File with the agency's human resource office."],
  },
  {
    code: "CSC_SL",
    name: "Sick leave (Civil Service)",
    annualDays: 15,
    paid: true,
    minMonthsTenure: 0,
    requiresRegular: false,
    creditMode: "AUTOMATIC",
    sector: "GOVERNMENT",
    basis: "CSC leave rules: 15 days a year (1.25 days a month).",
    legalBasis: "Civil Service leave rules",
    governingLaw: "Civil Service leave rules",
    documentRequirements: "As required by the agency's human resource office.",
    processToAcquire: ["File with the agency's human resource office."],
  },
  {
    code: "CSC_SPL",
    name: "Special privilege leave",
    annualDays: 3,
    paid: true,
    minMonthsTenure: 0,
    requiresRegular: false,
    creditMode: "AUTOMATIC",
    sector: "GOVERNMENT",
    basis: "CSC leave rules: 3 days a year.",
    legalBasis: "Civil Service leave rules",
    governingLaw: "Civil Service leave rules",
    documentRequirements: "As required by the agency's human resource office.",
    processToAcquire: ["File with the agency's human resource office."],
  },
  {
    code: "CSC_ADOPTION",
    name: "Adoption leave",
    annualDays: 60,
    paid: true,
    minMonthsTenure: 0,
    requiresRegular: false,
    creditMode: "FOR_APPROVAL",
    sector: "GOVERNMENT",
    basis: "CSC rules: 60 days for qualified adoptive parents.",
    legalBasis: "Civil Service leave rules",
    governingLaw: "Civil Service leave rules",
    documentRequirements: "As required by the agency's human resource office.",
    processToAcquire: ["File with the agency's human resource office."],
  },
  {
    code: "CSC_WELLNESS",
    name: "Wellness leave",
    annualDays: 5,
    paid: true,
    minMonthsTenure: 0,
    requiresRegular: false,
    creditMode: "FOR_APPROVAL",
    sector: "GOVERNMENT",
    basis: "CSC MC 01, s. 2026: up to 5 days, at the agency's discretion.",
    legalBasis: "CSC MC 01, s. 2026",
    governingLaw: "CSC MC 01, s. 2026",
    documentRequirements: "As required by the agency's human resource office.",
    processToAcquire: ["File with the agency's human resource office."],
  },
];

export const leavePresetsFor = (scope: "PRIVATE" | "GOVERNMENT" | "BOTH") =>
  LEAVE_PRESETS.filter(
    (l) => scope === "BOTH" || l.sector === "BOTH" || l.sector === scope,
  );
