// Role keys. Who may open which page and do which action is itemized in src/lib/permissions.ts.
// Roles themselves are rows in the Role table; seed.ts and access.ts insert/sync these.
export const ROLES = {
  // 1. Executive Leadership & Governance
  SUPER_ADMIN: "SUPER_ADMIN",
  EXECUTIVE: "EXECUTIVE",
  FINANCE_DIRECTOR: "FINANCE_DIRECTOR",
  LEGAL_COUNSEL: "LEGAL_COUNSEL",
  IT_ADMIN: "IT_ADMIN",

  // 2. Department & Supervisory Management
  HR_ADMIN: "HR_ADMIN",
  DEPT_HEAD: "DEPT_HEAD",
  ASSISTANT_HEAD: "ASSISTANT_HEAD",
  MANAGER: "MANAGER",
  TEAM_LEAD: "TEAM_LEAD",

  // 3. Corporate Functional Specialists
  PAYROLL_OFFICER: "PAYROLL_OFFICER",
  RECRUITER: "RECRUITER",
  HR_OFFICER: "HR_OFFICER",
  TRAINING_OFFICER: "TRAINING_OFFICER",
  INTERNAL_AUDITOR: "INTERNAL_AUDITOR",

  // 4. Staff & Contingent Workforce
  EMPLOYEE: "EMPLOYEE",
  PROBATIONARY: "PROBATIONARY",
  SUBCONTRACTOR: "SUBCONTRACTOR",
  CONSULTANT: "CONSULTANT",
  INTERN: "INTERN",

  // 5. External Job Applicants
  APPLICANT: "APPLICANT",
} as const;

export type RoleKey = (typeof ROLES)[keyof typeof ROLES];

export const ROLE_SEED: { key: RoleKey; name: string; description: string }[] = [
  // 1. Executive Leadership
  {
    key: ROLES.SUPER_ADMIN,
    name: "Super Admin",
    description: "Full unrestricted administrative access to the entire Quantum Cloud H.R.M.S. platform and access control.",
  },
  {
    key: ROLES.EXECUTIVE,
    name: "Executive",
    description: "Senior leadership (CEO/President/COO): full company-wide visibility, analytics, audit log, and executive reports.",
  },
  {
    key: ROLES.FINANCE_DIRECTOR,
    name: "Finance Director / CFO",
    description: "Executive oversight of corporate payroll, cash advances, compensation reports, and financial audit logs.",
  },
  {
    key: ROLES.LEGAL_COUNSEL,
    name: "Legal & Compliance Officer",
    description: "In-house legal counsel & DPO: oversight of employment contracts, company policies, 201 records, and compliance.",
  },
  {
    key: ROLES.IT_ADMIN,
    name: "IT Administrator",
    description: "Management of technical systems, WorkSync projects, device/stamp configurations, and infrastructure.",
  },

  // 2. Management & Supervision
  {
    key: ROLES.HR_ADMIN,
    name: "HR Admin",
    description: "Full operational administration of personnel, recruitment, compensation, contracts, and HR policies.",
  },
  {
    key: ROLES.DEPT_HEAD,
    name: "Department Head",
    description: "Head of a functional division: department-wide approvals, schedule planning, performance, and learning.",
  },
  {
    key: ROLES.ASSISTANT_HEAD,
    name: "Assistant Department Head",
    description: "Supports the department head in team management, shift planning, leave approvals, and operational reports.",
  },
  {
    key: ROLES.MANAGER,
    name: "Manager",
    description: "Manages operational teams: approves leave and overtime, reviews daily reports, and sets schedules.",
  },
  {
    key: ROLES.TEAM_LEAD,
    name: "Team Leader",
    description: "Frontline supervisor: monitors shift attendance, live adherence, daily reports, and team collaboration.",
  },

  // 3. Corporate Functional Specialists
  {
    key: ROLES.PAYROLL_OFFICER,
    name: "Payroll Specialist",
    description: "Calculates and finalizes corporate payroll, payslip distribution, benefits, and cash advance amortization.",
  },
  {
    key: ROLES.RECRUITER,
    name: "Talent Acquisition / Recruiter",
    description: "Manages job requisitions, candidate screening, interviews, candidate pipeline, and hiring conversion.",
  },
  {
    key: ROLES.HR_OFFICER,
    name: "HR Officer / Generalist",
    description: "Maintains 201 records, employee onboarding, contracts, digital IDs, and employee HR requests.",
  },
  {
    key: ROLES.TRAINING_OFFICER,
    name: "Training & Development Officer",
    description: "Oversees corporate course catalogs, employee learning enrollments, and professional development paths.",
  },
  {
    key: ROLES.INTERNAL_AUDITOR,
    name: "Internal Auditor",
    description: "Independent read-only audit inspection of payroll, attendance records, 201 files, and compliance logs.",
  },

  // 4. Staff & Contingent Workforce
  {
    key: ROLES.EMPLOYEE,
    name: "Employee (Regular)",
    description: "Regular corporate employee: self-service attendance clock, own payslips, HR requests, and handbook.",
  },
  {
    key: ROLES.PROBATIONARY,
    name: "Probationary Employee",
    description: "New corporate hire under probationary evaluation with employee self-service access and orientation.",
  },
  {
    key: ROLES.SUBCONTRACTOR,
    name: "Sub Contractor",
    description: "External independent contractor: project collaboration, work logging, and company policy acknowledgment.",
  },
  {
    key: ROLES.CONSULTANT,
    name: "Corporate Consultant",
    description: "External advisor / consultant: WorkSync project collaboration, employment agreements, and policies.",
  },
  {
    key: ROLES.INTERN,
    name: "Intern / OJT",
    description: "Corporate intern or trainee: basic time tracking, self schedule, policies, and handbook orientation.",
  },

  // 5. External Job Applicants
  {
    key: ROLES.APPLICANT,
    name: "Applicant",
    description: "Job candidate: restricted strictly to the external careers portal, application forms, and exams.",
  },
];

// Where a person lands after signing in, and where a denied page sends them.
export const homeFor = (role: string) => (role === ROLES.APPLICANT ? "/apply" : "/dashboard");

// Page access of a built-in role with no personal changes. Signed-in accounts use their own permissions (user.perms) instead.
export function canAccess(role: string, path: string): boolean {
  return isBuiltInRole(role) && canAccessPath(role, effectivePerms({ key: role }), path);
}

import { canAccessPath, effectivePerms, isBuiltInRole } from "@/lib/permissions";
