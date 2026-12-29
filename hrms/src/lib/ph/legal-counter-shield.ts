/**
 * Philippine Labor Code & Jurisprudence Legal Defense & Claims Counter-Shield
 * EXCLUSIVE ACCESS: SUPER ADMIN ONLY
 *
 * Provides statutory bases, legal analysis, specific grounds for claim denial,
 * documentary requirements to defeat labor complaints, and contract counter-clauses
 * covering all Philippine Labor Code articles, DOLE Department Orders, and NLRC jurisprudence.
 */

export type LegalDefenseTopic = {
  id: string;
  category: "HOURS_AND_OVERTIME" | "HOLIDAYS_AND_LEAVES" | "PAYROLL_AND_BENEFITS" | "CONTRACTING_AND_TENURE" | "DISCIPLINE_AND_TERMINATION" | "REMOTE_AND_IP";
  statutoryBasis: string;
  title: string;
  summary: string;
  potentialClaim: string;
  denialGrounds: string[];
  statutoryExceptions: string[];
  requiredEvidence: string[];
  supremeCourtPrecedents: string[];
  protectiveContractClause: string;
  recommendedAction: string;
};

export const LEGAL_DEFENSE_SHIELD: LegalDefenseTopic[] = [
  // ───────────────────────────────────────────────────────────────────────────
  // 1. HOURS OF WORK, OVERTIME & NIGHT SHIFT
  // ───────────────────────────────────────────────────────────────────────────
  {
    id: "art-82-coverage-exemption",
    category: "HOURS_AND_OVERTIME",
    statutoryBasis: "Labor Code Art. 82",
    title: "Coverage and Exemptions from Working Hours & Premium Pay",
    summary:
      "Article 82 explicitly exempts managerial employees, field personnel, family members dependent on the employer for support, domestic helpers, persons in personal service, and workers paid by results from Title I (Hours of Work, Overtime, Holiday Pay, Night Differential, Rest Day Pay).",
    potentialClaim:
      "A supervisor, project manager, team lead, field engineer, or commission-based contractor files a claim before the NLRC for unpaid overtime, night differential, and holiday premiums.",
    denialGrounds: [
      "Managerial Exemption: If primary duty consists of the management of the establishment or a department, and customarily directs two or more employees, with power to hire/fire or whose recommendations are given weight (Art. 82; Omnibus Rules Book III, Rule I, Sec. 2).",
      "Managerial Staff Exemption: Primary duty involves executive assistance, specialized work requiring discretion and independent judgment.",
      "Field Personnel Exemption: Non-agricultural employees who regularly perform duties away from the principal place of business and whose actual working hours cannot be determined with reasonable certainty.",
      "Failure to establish actual compensable hours worked under employer direct supervision.",
    ],
    statutoryExceptions: [
      "Employees who merely carry the title of 'Manager' or 'Supervisor' but perform routine clerical/technical duties without independent judgment are non-exempt.",
      "Field employees equipped with real-time GPS or required to report at fixed hours daily may be disqualified from the field personnel exemption.",
    ],
    requiredEvidence: [
      "Signed Job Description specifying managerial prerogatives, discretion, and supervisory oversight.",
      "Evidence of authority to evaluate, recommend promotion, grant leaves, or enforce discipline.",
      "Payroll records reflecting managerial salary package designed inclusive of all operational hours.",
    ],
    supremeCourtPrecedents: [
      "San Miguel Corp. v. Del Rosario (G.R. No. 168194): A managerial employee is not entitled to overtime pay, holiday pay, and service incentive leave.",
      "Auto Bus Transport Systems v. Bautista (G.R. No. 156367): Field personnel whose hours cannot be determined with reasonable certainty are excluded from SIL and overtime.",
    ],
    protectiveContractClause:
      "EXEMPT POSITION STATUS: The Employee acknowledges that the designated position of {{position}} is classified as a Managerial / Field Specialist role requiring independent professional discretion. In accordance with Article 82 of the Philippine Labor Code, the agreed compensation package is total, all-inclusive, and exempt from overtime, night shift differential, rest day, and holiday pay claims.",
    recommendedAction:
      "Audit job descriptions of leads and supervisors. Ensure employment contracts contain explicit Article 82 acknowledgment and duties specify discretionary authority.",
  },
  {
    id: "art-87-overtime-claim-counter",
    category: "HOURS_AND_OVERTIME",
    statutoryBasis: "Labor Code Art. 87 & Company Management Prerogative",
    title: "Denial Grounds for Unauthorized Overtime Claims",
    summary:
      "Overtime pay requires work performed beyond eight (8) hours on a regular workday with the prior express knowledge and written authorization of management. Unauthorized self-extended hours do not create an automatic liability.",
    potentialClaim:
      "Employee claims monetary compensation for excess hours logged on attendance sheets, biometric punch logs, or computer access timestamps.",
    denialGrounds: [
      "Absence of Prior Written Overtime Authorization: Work performed beyond shift hours without the written pre-approval of the Department Head constitutes a violation of established work procedures and is non-compensable.",
      "Idle Time / Unapproved Presence: Physical presence in the premises or staying logged in after hours for personal recreation, browsing, or waiting for traffic to subside does not constitute compensable work time (Labor Code Art. 84).",
      "Laches and Estoppel: Acceptance of semi-monthly payslips for multiple cutoff cycles without written grievance or notice of uncredited overtime claims forfeits retrospective demands.",
      "Contractual Offset / Flexible Band: Telecommuting and home-based employees bound by deliverable-based agreements rather than clock hours.",
    ],
    statutoryExceptions: [
      "Emergency overtime under Art. 89 (war, national emergency, preventing imminent danger, machinery breakdown, perishable goods).",
      "Implied authorization where management knowingly permitted and benefited from urgent work without objection.",
    ],
    requiredEvidence: [
      "Company Overtime Policy in Employee Handbook requiring prior written OT Permit signed by supervisor.",
      "Official Digital DTR attendance logs showing lack of supervisor endorsement.",
      "Computer activity / proxy audit logs showing non-work related usage during claimed hours.",
    ],
    supremeCourtPrecedents: [
      "Cagampan v. NLRC (G.R. No. 85122-24): Entitlement to overtime pay must be established by concrete proof that work was actually rendered with employer consent, not by mere biometric logs.",
      "Prubankers Association v. Prudential Bank (G.R. No. 131247): Management prerogative includes the authority to require written pre-authorization before overtime is rendered.",
    ],
    protectiveContractClause:
      "NO UNAUTHORIZED OVERTIME POLICY: The Employee covenants that no overtime work shall be performed without prior written authorization from the Department Head via the Quantum Cloud H.R.M.S. Overtime Request Form. Any hours rendered without prior written authorization shall be deemed voluntary personal presence, non-compensable, and subject to disciplinary action for breach of shift adherence.",
    recommendedAction:
      "Enforce the two-step Overtime Approval workflow in Quantum Cloud H.R.M.S. Ensure biometric time stamps do not auto-credit payroll without an approved Overtime Request record.",
  },
  {
    id: "art-94-holiday-denial",
    category: "HOLIDAYS_AND_LEAVES",
    statutoryBasis: "Labor Code Art. 94 & Section 6, Rule IV, Book III Omnibus Rules",
    title: "Grounds for Denial of Regular Holiday Pay Claims",
    summary:
      "Under Section 6, Rule IV, Book III of the Omnibus Rules Implementing the Labor Code, an employee who is absent without leave (AWOL) on the workday immediately preceding a regular holiday is NOT entitled to holiday pay for that holiday.",
    potentialClaim:
      "Employee files a claim demanding 100% daily wage for regular holidays (e.g. New Year, Labor Day, Independence Day, Christmas) during periods of unapproved absence or suspension.",
    denialGrounds: [
      "Unexcused Pre-Holiday Absence (The Day-Before Rule): An employee who is absent without official leave on the work day immediately preceding a regular holiday forfeits compensation for said holiday.",
      "Successive Holidays: Where two successive holidays occur (e.g. Maundy Thursday & Good Friday), absence on the preceding Wednesday forfeits pay for both holidays unless the employee works on the first holiday.",
      "Retail & Service Establishment Exemption: Retail/service establishments regularly employing less than ten (10) workers are legally exempt from paying holiday pay (Art. 94(a)).",
      "Disciplinary Suspension: An employee serving an active suspension on the workday prior to the holiday is not entitled to pay.",
    ],
    statutoryExceptions: [
      "If the preceding day is a scheduled non-working day or regular rest day, the employee must be present or on paid leave on the workday preceding the rest day.",
      "Employees on authorized paid leave on the preceding workday retain holiday pay entitlement.",
    ],
    requiredEvidence: [
      "Official Quantum Cloud H.R.M.S. DTR showing unapproved absence or AWOL status on the day immediately preceding the regular holiday.",
      "Approved shift schedules and holiday calendar.",
      "Proof of lack of approved leave application for the preceding workday.",
    ],
    supremeCourtPrecedents: [
      "Asian Transmission Corp. v. CA (G.R. No. 144664): Affirms the validity of the rule conditioning holiday pay on presence or authorized leave on the workday preceding the regular holiday.",
      "Wellington Investment v. Trajano (G.R. No. 114698): Monthly-paid employees whose monthly divisor already factors in all unworked regular holidays cannot claim additional holiday pay without double recovery.",
    ],
    protectiveContractClause:
      "HOLIDAY PAY ADHERENCE RULE: Entitlement to regular holiday pay is strictly conditioned upon full physical attendance or approved paid leave on the scheduled workday immediately preceding the holiday. Unauthorized absence, undertime, or unapproved leave on the day preceding a holiday automatically forfeits holiday pay under Book III, Rule IV, Section 6 of the Omnibus Rules Implementing the Labor Code.",
    recommendedAction:
      "Configure Quantum Cloud H.R.M.S. Attendance and Payroll engines to cross-reference the immediately preceding workday before processing regular holiday pay lines.",
  },
  {
    id: "do-174-subcontractor-regularization",
    category: "CONTRACTING_AND_TENURE",
    statutoryBasis: "DOLE D.O. 174-17 & Labor Code Art. 106-109",
    title: "Counter-Defense Against Subcontractor / Freelancer Regularization Claims",
    summary:
      "Subcontractors, freelancers, network cabling installers, CCTV field technicians, and consultants frequently claim constructive regular employee status. The corporation defeats these claims by applying the Four-Fold Test and proving legitimate contracting under DOLE D.O. 174-17.",
    potentialClaim:
      "A contractor, CCTV installer, network specialist, or consultant claims regularization, separation pay, 13th month pay, and statutory benefits alleging they are regular employees under Labor Code Art. 295.",
    denialGrounds: [
      "Absence of Right of Control over Means and Methods (Control Test): Corporation controls only the desired finished result / deliverable, not the manner, hours, tools, or procedural methodology.",
      "Substantial Capital and Tooling: Contractor supplies their own testing equipment, crimping tools, optical power meters, laptops, and technical gear.",
      "Independent Business Registration: Contractor holds a valid DTI / SEC registration, BIR Form 2303, official receipts (OR) / sales invoices, and files own quarterly income taxes.",
      "Non-Exclusivity: Contract explicitly allows the contractor to engage and render specialized technical services to other external clients.",
      "Absence of Disciplinary Jurisdiction: Corporation lacks power to issue handbook notices or company suspensions, retaining only the right of contract termination for non-delivery.",
    ],
    statutoryExceptions: [
      "Labor-Only Contracting occurs if the principal dictates daily schedule, supplies basic tools, exercises direct operational supervision, or if the contractor lacks substantial capital/investment.",
    ],
    requiredEvidence: [
      "Signed Independent Contractor / Subcontractor Agreement with explicit disclaimer of employer-employee relationship.",
      "Contractor's BIR Certificate of Registration (Form 2303) and Sample Official Receipts.",
      "Proof that contractor supplied own specialized installation tools, ladders, meters, and transport.",
      "Absence of time-in/time-out logging on regular employee shift rosters.",
    ],
    supremeCourtPrecedents: [
      "Sonza v. ABS-CBN (G.R. No. 138051): Applied the Four-Fold Test, ruling that independent talent possessing specialized technical expertise without control over means is not an employee.",
      "Escasinas v. Shangri-La (G.R. No. 178827): Control test is the most important; specifying results and standards does not amount to unlawful control over means and methods.",
      "Manila Water Co. v. Pena (G.R. No. 158255): Legitimate contracting is established where contractor exercises independent judgment and carries substantial investment.",
    ],
    protectiveContractClause:
      "ABSOLUTE INDEPENDENT CONTRACTOR STATUS & WAIVER: The Contractor covenants that this Agreement constitutes a purely civil/commercial engagement under DOLE D.O. 174-17 and the Civil Code. The Contractor warrants that they possess substantial capital, specialized expertise, tools, and registrations; that they exercise sole control over the means and methods of performance; and that no employer-employee relationship exists. The Contractor explicitly waives any claim for regularization, statutory employee benefits, 13th month pay, or tenure.",
    recommendedAction:
      "Audit all subcon agreements. Never enroll independent subcontractors into the employee biometric DTR system or subject them to internal company handbook penalties.",
  },
  {
    id: "pd-851-thirteenth-month-denial",
    category: "PAYROLL_AND_BENEFITS",
    statutoryBasis: "P.D. 851 & Revised Guidelines on 13th Month Pay",
    title: "Lawful Defenses and Exclusions from 13th Month Pay",
    summary:
      "Presidential Decree No. 851 mandates 13th month pay only for rank-and-file employees who have rendered at least one (1) month of service. Managerial personnel, task-basis contractors, and commission-only workers are excluded.",
    potentialClaim:
      "Consultants, project subcontractors, managerial staff, or employees with less than one month of service claim full annual 13th month pay.",
    denialGrounds: [
      "Service Threshold: Employees who have rendered less than one (1) full month of compensable work during the calendar year are not entitled to 13th month pay.",
      "Managerial Staff Exclusion: P.D. 851 explicitly covers only rank-and-file employees. Bona fide managerial personnel are excluded from statutory 13th month pay by law.",
      "Independent Contractor Exclusion: Commercial service providers, consultants, and task-based contractors are excluded because P.D. 851 applies strictly to employer-employee relationships.",
      "Proration Formula Defense: Employees who resign or separate mid-year are entitled only to the exact pro-rata proportion of basic salary earned (Total Basic Salary Earned ÷ 12), not an unearned full month.",
      "Equivalent Benefit Offsetting: Employers already paying equivalent bonuses (e.g. Christmas bonus, mid-year bonus) are credited against the statutory 13th month requirement.",
    ],
    statutoryExceptions: [
      "Rank-and-file employees paid on piece-rate, boundary, or quota are entitled to 13th month pay based on average earnings.",
    ],
    requiredEvidence: [
      "Prorated payroll calculation sheet reflecting exact basic salary earned during the calendar year.",
      "Employee contract showing managerial classification or independent contractor designation.",
      "Signed acknowledgment receipt of earlier equivalent bonuses.",
    ],
    supremeCourtPrecedents: [
      "National Federation of Sugar Workers v. Ovejera (G.R. No. L-59743): An employer already paying equivalent benefits is not required to pay additional 13th month pay.",
      "Davao Fruits Corp. v. Associated Labor Unions (G.R. No. 85073): 'Basic salary' for computing 13th month pay excludes overtime pay, night differential, allowances, and profit-sharing.",
    ],
    protectiveContractClause:
      "13TH MONTH PAY EXCLUSION / PRORATION: If the Employee is classified as Managerial or Supervisory under Article 82, compensation is agreed to be all-inclusive. For eligible rank-and-file personnel, 13th month pay shall be computed strictly on actual basic salary earned divided by twelve (12), expressly excluding allowances, bonuses, overtime, and commissions in accordance with P.D. 851.",
    recommendedAction:
      "Ensure the Quantum Cloud H.R.M.S. Payroll Engine calculates 13th month strictly using `Total Basic Earned / 12` and automatically excludes overtime premiums and non-basic allowances.",
  },
  {
    id: "art-297-termination-just-causes",
    category: "DISCIPLINE_AND_TERMINATION",
    statutoryBasis: "Labor Code Art. 297 & DOLE D.O. 147-15",
    title: "Corporate Defense Against Illegal Dismissal Claims (Just Causes)",
    summary:
      "An employer may dismiss an employee for Just Causes under Article 297 without liability for separation pay or backwages, provided both substantive and procedural due process (Twin-Notice Rule) are observed.",
    potentialClaim:
      "Terminated employee files an NLRC complaint for illegal dismissal claiming reinstatement, full backwages, moral damages, and attorney's fees.",
    denialGrounds: [
      "Serious Misconduct (Art. 297(a)): Transgression must be grave, of serious character, relating to the performance of duties, rendering the employee unfit to continue working.",
      "Gross and Habitual Neglect of Duty (Art. 297(b)): Repeated unexcused absences, abandonment of post, failure to perform core technical tasks.",
      "Fraud or Willful Breach of Trust (Art. 297(c)): Applicable to managerial personnel or employees handling company funds, trade secrets, passwords, or inventory.",
      "Commission of a Crime (Art. 297(d)): Offense against the person of the employer, their family, or authorized representative.",
      "Compliance with Two-Notice Rule (D.O. 147-15): Notice to Explain (NTE) with minimum 5 calendar days to respond, administrative hearing, and Notice of Decision.",
    ],
    statutoryExceptions: [
      "Dismissal without procedural due process, even if for just cause, incurs nominal damages (Agabon Doctrine: ₱30,000 for just cause, Jaka Doctrine: ₱50,000 for authorized cause).",
    ],
    requiredEvidence: [
      "First Written Notice (Notice to Explain) containing specific acts, cited handbook rules, and granting at least 5 calendar days to submit a written explanation.",
      "Minutes of Administrative Hearing / Conference with employee attendance or proof of refusal to attend.",
      "Second Written Notice (Notice of Decision) citing evaluated evidence and grounds for termination.",
      "Written proof of receipt (signed acknowledgment, registered mail receipt, or timestamped electronic delivery).",
    ],
    supremeCourtPrecedents: [
      "Agabon v. NLRC (G.R. No. 158693): Dismissals for just cause remain valid even if procedural due process was imperfect, limiting liability to nominal damages without backwages or reinstatement.",
      "Philippine National Bank v. Velasco (G.R. No. 166096): Loss of confidence is a valid ground for dismissing employees holding positions of trust and confidence.",
      "King of Kings Transport v. Mamac (G.R. No. 166208): Outlined the mandatory procedural steps for the Two-Notice Rule.",
    ],
    protectiveContractClause:
      "CODE OF DISCIPLINE & BREACH OF TRUST: The Employee acknowledges that any act of insubordination, unauthorized disclosure of company source code or client credentials, theft of physical or electronic property, or falsification of DTR records constitutes Serious Misconduct and Willful Breach of Trust under Article 297, justifying immediate termination with forfeiture of statutory benefits.",
    recommendedAction:
      "Use the Quantum Cloud H.R.M.S. Disciplinary Workflow to issue standard NTEs with automatic 5-day response countdowns and attach hearing minutes to the employee's audit log.",
  },
  {
    id: "ra-11165-telecommuting-claims",
    category: "REMOTE_AND_IP",
    statutoryBasis: "Republic Act No. 11165 (Telecommuting Act)",
    title: "Defense Against Claims from Home-Based / Remote Programmers",
    summary:
      "The Telecommuting Act permits alternative working arrangements. Home-based workers are subject to deliverable-based performance, and cannot claim continuous work hours or utility reimbursements unless stipulated.",
    potentialClaim:
      "Home-based software developers claim 24/7 on-call pay, home electricity/internet reimbursements, and unmonitored overtime.",
    denialGrounds: [
      "Mutual Telecommuting Agreement: Under R.A. 11165, telecommuting is voluntary and governed by mutual terms set forth in the employment contract.",
      "Deliverable-Based Performance: Compensable hours are tied to verified milestones, Jira/ticket commits, and active core collaboration windows, not physical presence at home.",
      "Standard Utility Stipend Cap: Where an agreed home-office stipend is provided, it operates as full and liquidated settlement for all electricity, hardware, and internet expenses.",
      "Data Security & Device Integrity: Remote employees who fail to utilize corporate VPNs or leak source code are subject to immediate revocation of remote status.",
    ],
    statutoryExceptions: [
      "Remote workers are entitled to equal treatment with office-based counterparts regarding statutory benefits and promotion opportunities.",
    ],
    requiredEvidence: [
      "Signed Telecommuting Agreement under R.A. 11165 specifying core availability hours and deliverable benchmarks.",
      "Digital commit logs, git repository push timestamps, and project management ticket completions.",
      "Proof of payment of agreed telecommuting / remote communications allowance.",
    ],
    supremeCourtPrecedents: [
      "R.A. 11165 Implementing Rules and Regulations (DOLE D.O. 202-19): Affirms managerial prerogative to establish performance evaluation standards for remote employees.",
    ],
    protectiveContractClause:
      "TELECOMMUTING COVENANT & UTILITY SETTLEMENT: The Employee agrees to render remote services in full compliance with R.A. 11165. The all-inclusive compensation and designated communication stipend represent complete satisfaction of all home-office operational costs. Compensation is tied to sprint deliverable milestones; self-directed hours outside scheduled team sprints do not generate overtime liability.",
    recommendedAction:
      "Require home-based technical personnel to sign the specialized Home-Based Programmer Agreement with explicit R.A. 11165 references.",
  },
  {
    id: "quitclaim-waiver-validity",
    category: "DISCIPLINE_AND_TERMINATION",
    statutoryBasis: "Civil Code Art. 2038 & Supreme Court Jurisprudence on Quitclaims",
    title: "Enforceability of Comprehensive Corporate Waivers & Quitclaims",
    summary:
      "While quitclaims are scrutinized under Philippine labor law, the Supreme Court consistently upholds Releases, Waivers, and Quitclaims when executed voluntarily for fair consideration without fraud, force, or intimidation.",
    potentialClaim:
      "Former employee or separated subcontractor files an NLRC money claim after receiving final settlement pay, alleging the waiver was invalid or signed under duress.",
    denialGrounds: [
      "Voluntary Execution: Document executed in clear, plain language (English/Tagalog) understood by the signatory.",
      "Reasonable Consideration: Settlement amount paid represents fair consideration for final wages, prorated 13th month, and accrued benefits.",
      "Absence of Vitiated Consent: No evidence of fraud, physical coercion, or illegal duress.",
      "Covenant Not to Sue & Indemnity: Clear covenant holding the corporation, directors, and officers harmless against any past, present, or future claims.",
      "Full Explanation before Separation: Proof that final computation sheet was verified and itemized prior to signing.",
    ],
    statutoryExceptions: [
      "Quitclaims offering unconscionably low amounts (e.g. 10% of statutory minimum entitlements) may be set aside by the NLRC as contrary to public policy.",
    ],
    requiredEvidence: [
      "Signed and Notarized Release, Waiver, and Quitclaim with bilingual explanation statement.",
      "Itemized Final Pay Breakdown showing 13th month pay, tax adjustments, and earned wages.",
      "Bank transfer proof, issued cheque receipt, or signed payout voucher.",
    ],
    supremeCourtPrecedents: [
      "Periquet v. NLRC (G.R. No. 91298): Not all waivers and quitclaims are invalid. When executed voluntarily with full understanding and fair consideration, they operate as a complete bar to future claims.",
      "EDI-Staffbuilders Int'l v. NLRC (G.R. No. 145587): Quitclaims signed by educated employees with full comprehension are binding contracts having the force of law between parties.",
      "Bogo-Medellin Milling Co. v. NLRC (G.R. No. 124693): Upholds quitclaims entered into freely without coercion.",
    ],
    protectiveContractClause:
      "COMPREHENSIVE RELEASE, WAIVER, AND COVENANT NOT TO SUE: The Employee/Contractor covenants that upon receipt of final pay, they release and forever discharge the Corporation, its affiliates, directors, officers, and successors from all actions, claims, and demands arising from employment or services. The Employee covenants not to institute, maintain, or prosecute any complaint, claim, or action before the DOLE, NLRC, or courts, and agrees to indemnify the Corporation for all legal fees incurred should this covenant be breached.",
    recommendedAction:
      "Integrate the Comprehensive Notarized Quitclaim into the Quantum Cloud H.R.M.S. Employee Separation and Final Pay issuance pipeline.",
  },
  {
    id: "art-95-service-incentive-leave-denial",
    category: "HOLIDAYS_AND_LEAVES",
    statutoryBasis: "Labor Code Art. 95 & Omnibus Rules Book III, Rule V",
    title: "Grounds for Denial of Service Incentive Leave (SIL) Claims",
    summary:
      "Article 95 guarantees 5 days of Service Incentive Leave (SIL) with pay only to employees who have rendered at least one year of service, excluding those already enjoying vacation leave of at least 5 days, managerial staff, and field personnel.",
    potentialClaim:
      "A probationary employee, project-based staff, or employee with less than 12 months service claims SIL conversion or cash entitlement upon separation.",
    denialGrounds: [
      "Tenure Requirement: Rendering less than 12 continuous months of service forfeits statutory SIL entitlement.",
      "Benefit Integration / Absorption: Employers already granting at least 5 days of paid vacation/emergency leaves are fully compliant with Art. 95 and exempt from additional SIL claims.",
      "Managerial and Field Exemptions: Officers, managers, and field staff whose hours are not directly supervised are exempt under Art. 95(b).",
    ],
    statutoryExceptions: [
      "Year of service includes authorized leaves of absence and paid breaks totaling 12 months.",
    ],
    requiredEvidence: [
      "Company Leave Policy showing company provides 5 or more paid leave days (Vacation/Sick leave).",
      "Employee tenure records / DTR proving engagement duration is under one year.",
      "Signed acknowledgment of company integrated leave policy.",
    ],
    supremeCourtPrecedents: [
      "Auto Bus Transport Systems v. Bautista (G.R. No. 156367): Entitlement to SIL accrues only after one full year of service.",
      "Sentinel Courier Services v. NLRC (G.R. No. 119280): Employers granting paid leave benefits equivalent to or exceeding 5 days are exempt from separate SIL liabilities.",
    ],
    protectiveContractClause:
      "INTEGRATED LEAVE BENEFITS: The Employee agrees that the Company's discretionary paid leave policy incorporates and supersedes the statutory Service Incentive Leave (SIL) mandated under Article 95 of the Labor Code. No independent or duplicate cash conversion of SIL shall be claimed or payable.",
    recommendedAction:
      "Ensure employee contracts and leave handbook state that paid company leaves integrate and satisfy statutory SIL.",
  },
  {
    id: "art-297-separation-pay-forfeiture",
    category: "DISCIPLINE_AND_TERMINATION",
    statutoryBasis: "Labor Code Art. 297 & Supreme Court En Banc Jurisprudence",
    title: "Grounds for Complete Forfeiture of Separation Pay in Just Cause Dismissals",
    summary:
      "An employee dismissed for any just cause specified in Article 297 (serious misconduct, fraud, gross negligence, willful breach of trust, insubordination, or commission of a crime) is not entitled to separation pay or financial assistance.",
    potentialClaim:
      "Employee terminated for just cause (e.g. source code theft, insubordination, gross negligence, unauthorized absence) demands separation pay or financial assistance on compassionate grounds.",
    denialGrounds: [
      "Just Cause Bar: Under established Philippine jurisprudence, separation pay is legally granted only in authorized causes (Art. 298: retrenchment, redundancy, closure) or disease (Art. 299). Dismissals under Art. 297 forfeit separation pay.",
      "Moral Depravity & Willful Insubordination: Financial assistance as an act of social justice is strictly prohibited where dismissal involves serious misconduct or acts reflecting on the moral character of the employee.",
    ],
    statutoryExceptions: [
      "Nominal damages (₱30,000 under Agabon doctrine) if just cause exists but procedural statutory two-notice rule was imperfectly documented.",
    ],
    requiredEvidence: [
      "First Written Notice to Explain (NTE) containing itemized charges and 120-hour window.",
      "Minutes of the Administrative Hearing or written explanation submitted by employee.",
      "Second Written Notice of Decision detailing evidence, findings, and dismissal decision.",
    ],
    supremeCourtPrecedents: [
      "Toyota Motor Philippines Corp. Workers Association v. NLRC (G.R. No. 158786): En Banc ruling firmly establishing that separation pay shall NOT be granted to dismissed employees when dismissal is based on serious misconduct or other acts of moral turpitude.",
      "Central Pangasinan Electric Cooperative v. NLRC (G.R. No. 163561): Compassionate justice cannot be stretched to reward employee malfeasance.",
    ],
    protectiveContractClause:
      "FORFEITURE OF FINANCIAL ASSISTANCE UPON JUST CAUSE SEPARATION: The Individual acknowledges and agrees that in the event of termination of employment or engagement for any of the just causes enumerated under Article 297 of the Labor Code or material breach of this Agreement, no separation pay, severance allowance, or discretionary financial assistance shall be due or claimable.",
    recommendedAction:
      "Strictly enforce the Quantum Cloud H.R.M.S. Two-Notice Disciplinary Workflow with mandatory 120-hour response window.",
  },
];

/**
 * Super Admin Security Check
 */
export function canAccessLegalCounter(roleKey?: string): boolean {
  return roleKey === "SUPER_ADMIN";
}
