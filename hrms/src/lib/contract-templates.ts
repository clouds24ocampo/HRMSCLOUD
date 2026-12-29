import { formatDay, keyOfDbDate } from "@/lib/time";

export type ContractTemplateKey =
  // ── Core Designations from Dropdown (23 Designations) ──
  | "REGULAR"
  | "PROBATIONARY"
  | "FULL_TIME"
  | "PART_TIME"
  | "TEMPORARY"
  | "CONTRACTUAL"
  | "PROJECT_BASED"
  | "SEASONAL"
  | "CASUAL"
  | "TRAINEE"
  | "OJT"
  | "INTERN"
  | "APPRENTICE"
  | "FREELANCE"
  | "SUB_CONTRACTOR"
  | "SUBCONTRACTOR"
  | "CONSULTANT"
  | "RETAINER"
  | "VOLUNTEER"
  | "DIRECTOR"
  | "OFFICER"
  | "INCORPORATOR"
  | "BOARD_MEMBER"
  | "CORPORATE_SECRETARY"
  // ── Specialized Field, Tech & Office Roles ──
  | "NETWORK_CABLING"
  | "CCTV_SECURITY"
  | "WIFI_TELECOM"
  | "CONSTRUCTION_INFRA"
  | "PROGRAMMER_REMOTE"
  | "PROGRAMMER_OFFICE"
  | "OFFICE_STAFF"
  // ── Department & Custom Presets ──
  | "SOFTWARE_ENGINEER"
  | "NETWORK_INFRA"
  | "EXECUTIVE"
  | "FIELD_OPERATIONS"
  | "SALES_MARKETING"
  | "FINANCE_ADMIN"
  | "JOB_DESCRIPTION_ADDENDUM"
  | "CUSTOM_UPLOAD";

export type TemplateDefinition = {
  name: string;
  category: "EMPLOYMENT" | "SUBCONTRACTING" | "PRACTICUM_TRAINING" | "GOVERNANCE" | "SPECIALIZED_FIELD";
  description: string;
  defaultPosition: string;
  defaultDepartment: string;
  jobDescription: string[];
  template: string;
};

// ─────────────────────────────────────────────────────────────────────────────
// MASTER CORPORATE SHIELD, IP ASSIGNMENT, COVENANT NOT TO SUE & JURAT
// ─────────────────────────────────────────────────────────────────────────────
const MASTER_LEGAL_PROTECTION_BODY = `
ARTICLE V: INTELLECTUAL PROPERTY & WORK-FOR-HIRE ASSIGNMENT
Section 5.1. Absolute Assignment: In accordance with the Intellectual Property Code of the Philippines (Republic Act No. 8293), all works of authorship, source codes, repositories, algorithms, computer programs, inventions, designs, network topology schematics, structured cabling layouts, CCTV architecture blueprints, operational workflows, databases, and technical documentation created, authored, or developed by the Individual, solely or jointly, during the course of engagement or with the use of the COMPANY's assets, shall be deemed "Works Made for Hire" and shall be the sole and exclusive property of the COMPANY in perpetuity.
Section 5.2. Waiver of Moral Rights: To the maximum extent permitted by law, the Individual unconditionally waives all moral rights, including paternity and integrity rights, in favor of the COMPANY and its successors and assigns.

ARTICLE VI: CONFIDENTIALITY, NON-DISCLOSURE & DATA PRIVACY
Section 6.1. Proprietary Information: The Individual agrees to maintain strict, inviolable confidentiality regarding all proprietary information, trade secrets, software architecture, technical credentials, encryption keys, pricing methodologies, customer lists, and financial records of the COMPANY.
Section 6.2. Data Privacy Compliance: The Individual shall strictly observe the Data Privacy Act of 2012 (Republic Act No. 10173) and corporate security protocols. Unauthorized dissemination, downloading, transfer, or disclosure of corporate or personal data is strictly prohibited and constitutes a criminal offense and gross breach of trust.
Section 6.3. Survival: The confidentiality covenants under this Article shall survive the termination, expiration, or separation of this Agreement indefinitely.

ARTICLE VII: RESTRICTIVE COVENANTS, NON-COMPETITION & LIQUIDATED DAMAGES
Section 7.1. Non-Competition Period: The Individual covenants that for a period of two (2) years following the termination of engagement for any reason, they shall not, directly or indirectly, whether as proprietor, partner, director, officer, employee, consultant, or shareholder, engage in, advise, or perform services for any business enterprise that competes directly or indirectly with the business of the COMPANY within the territorial boundaries of the Philippines.
Section 7.2. Non-Solicitation: The Individual shall not directly or indirectly solicit, induce, or encourage any client, vendor, partner, or employee of the COMPANY to terminate or reduce their business or employment relationship with the COMPANY.
Section 7.3. Liquidated Damages: In the event of a breach of Sections 7.1 or 7.2, the Individual shall immediately pay to the COMPANY the sum of FIVE HUNDRED THOUSAND PESOS (₱500,000.00) as stipulated liquidated damages, without prejudice to the right of the COMPANY to obtain injunctive relief, actual damages, and prosecute criminal charges under Republic Act No. 10175 (Cybercrime Prevention Act) and the Revised Penal Code.

ARTICLE VIII: CUSTODIAL LIABILITY FOR HARDWARE, EQUIPMENT & TOOLS
Section 8.1. Care of Corporate Property: The Individual acknowledges receipt of, and assumes absolute fiduciary and financial accountability for, all laptops, test gear, fusion splicers, OTDR testers, vehicles, power tools, biometric devices, ID credentials, and technical equipment entrusted to their custody.
Section 8.2. Return of Assets & Wage Offset: Upon separation or upon immediate written demand, all issued equipment shall be surrendered in good operational condition, normal wear and tear excepted. The Individual expressly authorizes the COMPANY to deduct the full replacement cost of any lost, damaged, or unreturned equipment from any pending compensation, commissions, or settlement funds.

ARTICLE IX: OCCUPATIONAL SAFETY, HEALTH STANDARDS & DRUG-FREE WORKPLACE
Section 9.1. Safety Compliance: The Individual shall strictly comply with Republic Act No. 11058 (Occupational Safety and Health Standards Act) and DOLE Department Order No. 198-18. Mandatory Personal Protective Equipment (PPE) including hard hats, safety boots, and harnesses must be worn at all project job sites.
Section 9.2. Drug-Free Workplace: In compliance with Republic Act No. 9165 (Comprehensive Dangerous Drugs Act of 2002), the COMPANY enforces a strict zero-tolerance policy. Submission to random drug screening is a mandatory condition of ongoing engagement.

ARTICLE X: CODE OF CONDUCT, DISCIPLINE & JUST CAUSES FOR DISMISSAL
Section 10.1. Just Causes: Engagement may be terminated immediately for any of the just causes under Article 297 of the Labor Code of the Philippines, including serious misconduct, willful disobedience of lawful orders, gross and habitual neglect of duties, fraud, willful breach of trust, or commission of a crime against the COMPANY or its officers.
Section 10.2. Forfeiture of Separation Benefits: In accordance with established Supreme Court jurisprudence (Toyota Motor Phils. Corp. Workers Association v. NLRC, G.R. No. 158786), dismissal for just cause strictly forfeits any entitlement to separation pay, severance allowance, or financial assistance.
Section 10.3. Procedural Due Process: The COMPANY shall observe the statutory Two-Notice Rule pursuant to DOLE Department Order No. 147-15, providing a written Notice to Explain with an ample opportunity to be heard (120-hour window) and a subsequent formal written Notice of Decision.

ARTICLE XI: MANDATORY DISPUTE RESOLUTION & BINDING ARBITRATION
Section 11.1. Internal Conciliation: Any controversy, claim, or grievance arising out of or relating to this Agreement, its validity, interpretation, performance, or termination shall first be submitted to mandatory confidential internal conciliation administered by corporate HR or executive leadership.
Section 11.2. Binding Arbitration: If the dispute is not amicably resolved within thirty (30) calendar days from receipt of written notice, it shall be finally and exclusively settled by binding voluntary arbitration in accordance with the Alternative Dispute Resolution Act of 2004 (Republic Act No. 9285). The arbitration proceedings shall be conducted in General Trias, Cavite, Philippines, in the English language.

ARTICLE XII: IRREVOCABLE COVENANT NOT TO SUE & INDEMNIFICATION
Section 12.1. Covenant Not to Sue: The Individual irrevocably covenants and agrees that they shall not commence, maintain, or prosecute any action, suit, or legal proceeding against the COMPANY, its stockholders, directors, officers, agents, or affiliates before any judicial court, administrative agency, or labor tribunal for any matter covered by this Agreement.
Section 12.2. Indemnity: The Individual shall defend, indemnify, and hold harmless the COMPANY, its stockholders, directors, and officers from and against any and all claims, liabilities, losses, damages, costs, and expenses (including attorney's fees of not less than twenty-five percent (25%) of the total sum involved) arising from any breach of this Agreement by the Individual.

ARTICLE XIII: SEVERABILITY, WAIVER & ENTIRE AGREEMENT
Section 13.1. Severability: If any provision of this Agreement is declared invalid or unenforceable by competent authority, such invalidity shall not affect the remaining provisions, which shall continue in full force and effect.
Section 13.2. Entire Agreement: This Agreement constitutes the entire understanding between the parties with respect to the subject matter hereof and supersedes all prior contracts, understandings, or representations.

ARTICLE XIV: GOVERNING LAW & EXCLUSIVE VENUE
Section 14.1. Governing Law: This Agreement shall be construed, interpreted, and governed in accordance with the laws of the Republic of the Philippines.
Section 14.2. Exclusive Venue: The parties irrevocably agree that any judicial action permitted hereunder or any action to enforce an arbitral award shall be instituted exclusively in the proper courts of General Trias, Province of Cavite, Philippines, to the exclusion of all other courts.

IN WITNESS WHEREOF, the parties have executed this Agreement on this {{date_today}}, at General Trias, Cavite, Philippines.

FOR THE COMPANY:                           THE INDIVIDUAL:

_____________________________________      _____________________________________
{{company_representative}}                  {{employee_name}}
{{representative_title}}                   {{position}}
TIN: ________________________________      TIN: ________________________________

SIGNED IN THE PRESENCE OF:

_____________________________________      _____________________________________
Witness                                    Witness

ACKNOWLEDGMENT

REPUBLIC OF THE PHILIPPINES )
PROVINCE OF CAVITE          ) S.S.
CITY OF GENERAL TRIAS       )

BEFORE ME, a Notary Public for and in the City of General Trias, Province of Cavite, on this {{date_today}}, personally appeared:

Name: {{company_representative}}
Competent Evidence of Identity: ________________________ Issued on/at: ________________________

Name: {{employee_name}}
Competent Evidence of Identity: ________________________ Issued on/at: ________________________

Known to me and to me known to be the same persons who executed the foregoing Agreement consisting of several pages, including this page whereon the acknowledgment is written, and they acknowledged to me that the same is their free and voluntary act and deed and that of the entity herein represented.

WITNESS MY HAND AND NOTARIAL SEAL on the date and at the place first above written.

Doc. No. ______;
Page No. ______;
Book No. ______;
Series of 2026.
`;

// Helper to assemble full formal contract
function makeFormalContract(params: {
  title: string;
  category: TemplateDefinition["category"];
  description: string;
  defaultPosition: string;
  defaultDepartment: string;
  jobDescription: string[];
  classificationArticle: string;
  compensationArticle: string;
  scheduleArticle: string;
}): TemplateDefinition {
  const template = `CONTRACT OF EMPLOYMENT AND PROFESSIONAL ENGAGEMENT
(${params.title.toUpperCase()})

KNOW ALL MEN BY THESE PRESENTS:

This CONTRACT OF EMPLOYMENT AND PROFESSIONAL ENGAGEMENT is made and entered into this {{date_today}}, in the City of General Trias, Province of Cavite, Republic of the Philippines, by and between:

{{company_name}}, a domestic corporation duly organized and existing under and by virtue of the laws of the Republic of the Philippines, with principal office address at {{address}}, represented herein by its authorized representative {{company_representative}}, {{representative_title}}, hereinafter referred to as the "COMPANY";

- and -

{{employee_name}}, of legal age, Filipino, single/married, residing at {{employee_address}}, with Taxpayer Identification Number / Employee No. {{employee_no}}, hereinafter referred to as the "ENGAGED INDIVIDUAL".

WITNESSETH: That

WHEREAS, the COMPANY is engaged in high-technology systems, infrastructure engineering, software engineering, and corporate operations requiring skilled, reliable, and trustworthy personnel;

WHEREAS, the ENGAGED INDIVIDUAL has represented and warranted that they possess the necessary education, technical competence, moral integrity, and professional qualifications required for the position of {{position}};

WHEREAS, relying on the said representations, the COMPANY has agreed to engage the services of the ENGAGED INDIVIDUAL, and the latter has accepted such engagement subject to the terms, conditions, and stipulations hereinafter set forth;

NOW, THEREFORE, for and in consideration of the foregoing premises and of the mutual covenants and agreements herein contained, the parties hereto agree as follows:

ARTICLE I: DESIGNATION, APPOINTMENT & TENURE
${params.classificationArticle}

ARTICLE II: DETAILED SCOPE OF DUTIES & OPERATIONAL RESPONSIBILITIES
Section 2.1. The ENGAGED INDIVIDUAL shall faithfully, efficiently, and diligently discharge the duties inherent to the position of {{position}} under the {{department}} Department, including but not limited to the following:
{{job_description_list}}
Section 2.2. The ENGAGED INDIVIDUAL shall report directly to the designated Department Head or Corporate Supervisor and shall comply with all directives, SOPs, and operational circulars issued by management.
Section 2.3. Explicit Scope & Job Description Acknowledgment: The ENGAGED INDIVIDUAL hereby warrants, represents, and covenants that they have meticulously read, understood, and received a full explanation of each and every specific job duty, technical specification, and operational responsibility set forth in Section 2.1 above. The ENGAGED INDIVIDUAL confirms their full legal and technical competence to execute all specified duties, accepts them as essential conditions of this engagement, and acknowledges that failure or refusal to perform these responsibilities constitutes gross insubordination and willful breach of contract under Article 297 of the Labor Code of the Philippines.

ARTICLE III: COMPENSATION, REMUNERATION & STATUTORY BENEFITS
${params.compensationArticle}

ARTICLE IV: HOURS OF WORK, SHIFT ADHERENCE & STRICT OVERTIME POLICY
${params.scheduleArticle}
${MASTER_LEGAL_PROTECTION_BODY}`;

  return {
    name: params.title,
    category: params.category,
    description: params.description,
    defaultPosition: params.defaultPosition,
    defaultDepartment: params.defaultDepartment,
    jobDescription: params.jobDescription,
    template,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// ALL 23 CORE STATUTORY DESIGNATIONS + 7 SPECIALIZED TECHNICAL PRESETS
// ─────────────────────────────────────────────────────────────────────────────
export const CONTRACT_TEMPLATES: Record<ContractTemplateKey, TemplateDefinition> = {
  // 1. REGULAR
  REGULAR: makeFormalContract({
    title: "Regular Permanent Employment Contract",
    category: "EMPLOYMENT",
    description: "Standard permanent employment contract under Labor Code Art. 295 with security of tenure and full corporate indemnities.",
    defaultPosition: "Regular Corporate Specialist",
    defaultDepartment: "Operations",
    jobDescription: [
      "Faithfully and diligently perform assigned technical, operational, or administrative tasks.",
      "Achieve 95%+ shift attendance adherence and log accurate daily timestamps in Quantum Cloud H.R.M.S. DTR.",
      "Comply with all Company Employee Handbook rules, safety directives, and statutory mandates.",
      "Safeguard company property, client records, and proprietary operational secrets.",
      "Execute specialized project assignments directed by the Department Head.",
    ],
    classificationArticle: `The COMPANY hereby appoints the ENGAGED INDIVIDUAL as a Regular Permanent Employee in the position of {{position}} under the {{department}} Department, commencing on {{start_date}}. The Employee shall enjoy security of tenure under Article 295 of the Labor Code of the Philippines and may only be terminated for just or authorized causes upon strict compliance with procedural due process.`,
    compensationArticle: `The Employee shall receive a gross monthly basic salary of {{salary}}, payable semi-monthly on regular company cutoffs. The compensation is subject to mandatory statutory contributions (SSS, PhilHealth, Pag-IBIG), withholding tax pursuant to the TRAIN Law, and annual 13th Month Pay pursuant to Presidential Decree No. 851. Upon completion of one (1) year of continuous service, the Employee shall be entitled to five (5) days of Service Incentive Leave (Labor Code Art. 95), which is integrated into the company leave policy.`,
    scheduleArticle: `The Employee shall render forty-eight (48) regular working hours per week, with an unpaid one-hour meal interval daily pursuant to Article 85 of the Labor Code. Strict No-Unauthorized Overtime Policy: In accordance with Article 87 and Cagampan v. NLRC (G.R. No. 85122-24), no overtime work shall be performed or compensated without prior written authorization from the Department Head. Mere presence on company premises after hours does not constitute compensable overtime.`,
  }),

  // 2. PROBATIONARY
  PROBATIONARY: makeFormalContract({
    title: "Probationary Employment Agreement (6-Month Tenure)",
    category: "EMPLOYMENT",
    description: "Probationary agreement pursuant to Article 296 with explicit performance standards, monthly evaluations, and regularization criteria.",
    defaultPosition: "Probationary Associate",
    defaultDepartment: "Operations",
    jobDescription: [
      "Undergo comprehensive probationary training and achieve satisfactory ratings on monthly KPI evaluations.",
      "Achieve minimum 95% punctuality and attendance adherence with zero unauthorized absences.",
      "Demonstrate thorough mastery of operational SOPs, safety guidelines, and corporate quality benchmarks.",
      "Pass the 3rd-month mid-probation appraisal and 5th-month final regularization review.",
    ],
    classificationArticle: `The ENGAGED INDIVIDUAL is engaged on a PROBATIONARY status for a period of six (6) months starting on {{start_date}} pursuant to Article 296 of the Labor Code. Regularization Standards: The Employee acknowledges that regularization is contingent upon satisfying the published reasonable standards of performance made known at the time of engagement: (a) 90%+ score on key performance indicators, (b) 95%+ attendance adherence, (c) zero disciplinary infractions, and (d) endorsement of the Department Head. Failure to meet these standards shall result in the termination of probationary employment without liability for separation pay.`,
    compensationArticle: `The Probationary Employee shall receive a monthly basic rate of {{salary}}, subject to statutory deductions (SSS, PhilHealth, Pag-IBIG, Withholding Tax) and prorated 13th Month Pay under P.D. 851. Statutory Service Incentive Leave (SIL) does not accrue during the probationary period until one full year of service is completed.`,
    scheduleArticle: `The Employee shall work the assigned operational shift. Timekeeping must be logged through the official digital Quantum Cloud H.R.M.S. biometric system. Any overtime must be approved in writing prior to work being rendered.`,
  }),

  // 3. FULL-TIME EMPLOYEE
  FULL_TIME: makeFormalContract({
    title: "Full-Time Corporate Employment Agreement",
    category: "EMPLOYMENT",
    description: "Full-time standard contract with dedicated 48-hour schedule and full corporate benefit coverage.",
    defaultPosition: "Full-Time Professional",
    defaultDepartment: "Operations",
    jobDescription: [
      "Devote entire working time, professional attention, and skills exclusively to the business of the COMPANY.",
      "Execute complex departmental workflows, operational deadlines, and cross-functional deliverables.",
      "Maintain active communication and participate in daily operational standups.",
    ],
    classificationArticle: `The ENGAGED INDIVIDUAL is appointed as a Full-Time Employee in the position of {{position}} starting {{start_date}}. The Employee agrees to devote their full working capacity exclusively to the COMPANY and shall not engage in secondary employment (moonlighting) without prior written executive approval.`,
    compensationArticle: `Gross monthly salary: {{salary}}, subject to standard statutory deductions and statutory benefits pursuant to Philippine Labor Code mandates.`,
    scheduleArticle: `Regular work schedule shall consist of 8 hours per day, 6 days per week (48 hours weekly), adhering to official company shift rosters and attendance policies.`,
  }),

  // 4. PART-TIME EMPLOYEE
  PART_TIME: makeFormalContract({
    title: "Part-Time Employment Agreement",
    category: "EMPLOYMENT",
    description: "Prorated hourly/daily part-time contract with flexible hours and proportional statutory entitlements.",
    defaultPosition: "Part-Time Associate",
    defaultDepartment: "Support Services",
    jobDescription: [
      "Render scheduled part-time operational hours as agreed with the Department Supervisor.",
      "Accurately record working hours via digital timekeeping system.",
      "Execute designated tasks within scheduled shift windows with high fidelity.",
    ],
    classificationArticle: `The ENGAGED INDIVIDUAL is engaged as a Part-Time Employee starting {{start_date}}. This engagement is characterized by reduced operational hours not exceeding twenty-four (24) hours per week.`,
    compensationArticle: `Hourly/Daily rate: {{salary}}, payable semi-monthly based on verified hours rendered. Prorated statutory contributions and 13th month pay shall be computed in accordance with DOLE Advisory guidelines.`,
    scheduleArticle: `Part-time hours shall be mutually scheduled in advance. Hours rendered beyond the agreed part-time shift shall require prior written authorization.`,
  }),

  // 5. TEMPORARY EMPLOYEE
  TEMPORARY: makeFormalContract({
    title: "Temporary Employment Agreement",
    category: "EMPLOYMENT",
    description: "Fixed short-term engagement to cover seasonal workload surges, employee leaves, or emergency requirements.",
    defaultPosition: "Temporary Project Assistant",
    defaultDepartment: "Operations Support",
    jobDescription: [
      "Provide immediate operational reinforcement during peak business cycles or staff leave coverage.",
      "Adhere strictly to standard operating procedures and site guidelines.",
    ],
    classificationArticle: `The ENGAGED INDIVIDUAL is engaged on a TEMPORARY basis starting {{start_date}} and concluding on or before the cessation of the temporary surge. This temporary arrangement automatically terminates upon expiry of the stated duration.`,
    compensationArticle: `Compensation of {{salary}} per day/month, inclusive of statutory entitlements applicable for the duration of engagement.`,
    scheduleArticle: `Shift assignments shall follow the immediate operational requirements of the department.`,
  }),

  // 6. CONTRACTUAL EMPLOYEE
  CONTRACTUAL: makeFormalContract({
    title: "Fixed-Term Contractual Employment Agreement",
    category: "EMPLOYMENT",
    description: "Fixed-term contractual employment under Brent School doctrine with definite start and end dates knowingly agreed upon.",
    defaultPosition: "Contractual Specialist",
    defaultDepartment: "Technical Projects",
    jobDescription: [
      "Fulfill specific contractual deliverables defined for the agreed contractual engagement window.",
      "Observe corporate technical and documentation benchmarks.",
    ],
    classificationArticle: `Pursuant to the Supreme Court doctrine in Brent School, Inc. v. Zamora (G.R. No. 48494), the parties knowingly, voluntarily, and willingly enter into this Fixed-Term Contractual Agreement starting {{start_date}} and terminating automatically without need of notice on {{start_date}} + agreed term. The Employee acknowledges that security of tenure applies solely for the duration of the term.`,
    compensationArticle: `Contractual salary: {{salary}} per month, subject to mandatory statutory withholdings and prorated 13th Month Pay.`,
    scheduleArticle: `Working hours shall conform to project requirements as monitored by the project team.`,
  }),

  // 7. PROJECT-BASED EMPLOYEE
  PROJECT_BASED: makeFormalContract({
    title: "Project-Based Employment Agreement (Labor Code Art. 295)",
    category: "EMPLOYMENT",
    description: "Project employment contract tied to a specific identified project phase, with automatic termination upon project completion pursuant to DOLE D.O. 19.",
    defaultPosition: "Project Engineering Specialist",
    defaultDepartment: "Project Engineering",
    jobDescription: [
      "Execute assigned civil, telecom, cabling, or software project phases with strict technical adherence.",
      "Deliver milestone turn-over documents, site test sign-offs, and quality inspection checklists.",
      "Observe all construction and data center occupational health and safety protocols.",
    ],
    classificationArticle: `The ENGAGED INDIVIDUAL is engaged as a PROJECT EMPLOYEE pursuant to Article 295 of the Labor Code of the Philippines and DOLE Department Order No. 19, Series of 1993. This engagement is co-terminus with the specific phase/scope of the assigned commercial project starting {{start_date}}. Automatic Termination: The Employee acknowledges that employment terminates automatically and without severance pay upon completion of the specific project phase or client turnover, which shall be reported to the DOLE Regional Office.`,
    compensationArticle: `Project compensation: {{salary}} per month, with project per diems and mobilization allowances where authorized. Statutory contributions (SSS, PhilHealth, Pag-IBIG) and prorated 13th Month Pay apply.`,
    scheduleArticle: `Working hours follow the project site deployment schedule. Overtime work requires prior written approval from the Project Manager.`,
  }),

  // 8. SEASONAL EMPLOYEE
  SEASONAL: makeFormalContract({
    title: "Seasonal Employment Agreement",
    category: "EMPLOYMENT",
    description: "Seasonal employment contract active only during recurring commercial high-volume seasons.",
    defaultPosition: "Seasonal Operations Staff",
    defaultDepartment: "Field Logistics",
    jobDescription: [
      "Execute operational fulfillment tasks during seasonal high-volume commercial periods.",
      "Safeguard inventory and maintain accurate shipping and turnover logs.",
    ],
    classificationArticle: `The ENGAGED INDIVIDUAL is engaged as a Seasonal Employee pursuant to Article 295 of the Labor Code. Employment is active exclusively during the designated commercial season starting {{start_date}} and ceases automatically upon the close of the season.`,
    compensationArticle: `Seasonal rate of {{salary}}, payable semi-monthly with prorated statutory contributions.`,
    scheduleArticle: `Working hours shall be aligned with seasonal demand schedules.`,
  }),

  // 9. CASUAL EMPLOYEE
  CASUAL: makeFormalContract({
    title: "Casual Employment Agreement",
    category: "EMPLOYMENT",
    description: "Casual employment for incidental, non-core operational needs not exceeding statutory 12-month tenure.",
    defaultPosition: "Casual General Aide",
    defaultDepartment: "Facilities & Maintenance",
    jobDescription: [
      "Perform incidental facilities maintenance, cleaning, warehouse logistics, and ad-hoc physical tasks.",
      "Adhere to safety procedures and equipment handling instructions.",
    ],
    classificationArticle: `The ENGAGED INDIVIDUAL is engaged on a CASUAL status pursuant to Article 295 of the Labor Code for incidental tasks not directly related to the core business of the COMPANY, commencing {{start_date}}.`,
    compensationArticle: `Daily wage rate: {{salary}} complying with Regional Wage Board orders, with statutory withholdings.`,
    scheduleArticle: `Working hours scheduled based on daily facility requirements.`,
  }),

  // 10. CORPORATE TRAINEE
  TRAINEE: makeFormalContract({
    title: "Corporate Trainee Development Agreement",
    category: "PRACTICUM_TRAINING",
    description: "Structured corporate training agreement focusing on skills acquisition, practical mentorship, and skill assessments.",
    defaultPosition: "Technical Trainee",
    defaultDepartment: "Engineering Academy",
    jobDescription: [
      "Participate actively in technical workshops, lab simulations, and supervised field exercises.",
      "Maintain training logs and complete practical qualification examinations.",
      "Observe all company safety protocols and workplace discipline.",
    ],
    classificationArticle: `The ENGAGED INDIVIDUAL is admitted into the Corporate Training Program starting {{start_date}}. This relationship is educational and developmental; completion of training does not guarantee permanent appointment unless a formal offer of employment is executed.`,
    compensationArticle: `Monthly training allowance: {{salary}} to defray transport, meal, and study incidentals.`,
    scheduleArticle: `Training hours shall not exceed 40 hours per week in classroom and guided lab environments.`,
  }),

  // 11. OJT (ON-THE-JOB TRAINING)
  OJT: makeFormalContract({
    title: "On-the-Job Training (OJT) Practicum Agreement",
    category: "PRACTICUM_TRAINING",
    description: "Tripartite academic practicum agreement compliant with CHED/TESDA guidelines with complete waiver of employer-employee relationship.",
    defaultPosition: "Student Intern / OJT Trainee",
    defaultDepartment: "Technical Services",
    jobDescription: [
      "Complete required academic practicum hours under the direct supervision of an assigned corporate mentor.",
      "Submit weekly accomplishment reports and signed attendance logs to the academic coordinator.",
      "Observe corporate data confidentiality and client privacy at all times.",
    ],
    classificationArticle: `Pursuant to CHED and TESDA guidelines, this Agreement governs the academic practicum of the STUDENT TRAINEE starting {{start_date}}. Absence of Employment Relationship: The parties explicitly stipulate that no employer-employee relationship exists between the COMPANY and the Student Trainee under Philippine labor laws.`,
    compensationArticle: `Discretionary practicum stipend: {{salary}} to assist with transport and meal expenses. No statutory labor deductions apply.`,
    scheduleArticle: `Practicum hours shall be scheduled strictly in coordination with the academic institution's prescribed curriculum.`,
  }),

  // 12. ACADEMIC INTERN
  INTERN: makeFormalContract({
    title: "Academic Internship Agreement",
    category: "PRACTICUM_TRAINING",
    description: "Institutional internship agreement focusing on university curriculum requirements, research, and technical immersion.",
    defaultPosition: "Academic Research Intern",
    defaultDepartment: "Research & Development",
    jobDescription: [
      "Conduct supervised research, technical documentation, and prototype testing under corporate mentorship.",
      "Safeguard company intellectual property and sign non-disclosure undertakings.",
    ],
    classificationArticle: `Academic internship engagement commencing {{start_date}} for educational credit fulfillment. Purely academic immersion with zero employment claims.`,
    compensationArticle: `Stipendiary allowance: {{salary}} for transportation and research materials.`,
    scheduleArticle: `Internship hours conform to university memorandum of agreement guidelines.`,
  }),

  // 13. APPRENTICE
  APPRENTICE: makeFormalContract({
    title: "DOLE Apprenticeship Contract",
    category: "PRACTICUM_TRAINING",
    description: "Statutory apprenticeship agreement under Articles 58-72 of the Labor Code for DOLE-registered apprenticeable technical trades.",
    defaultPosition: "Registered Technical Apprentice",
    defaultDepartment: "Telecommunications & Cabling",
    jobDescription: [
      "Acquire theoretical and on-the-job mastery of approved technical apprenticeable trades.",
      "Complete designated competency modules supervised by certified corporate instructors.",
    ],
    classificationArticle: `Apprenticeship Agreement entered into pursuant to Title II, Book II (Articles 58 to 72) of the Labor Code of the Philippines and approved DOLE Apprenticeship Programs starting {{start_date}}.`,
    compensationArticle: `Apprenticeship wage: {{salary}} (not less than 75% of statutory minimum wage pursuant to Article 61).`,
    scheduleArticle: `Practical and theoretical training hours following approved DOLE curriculum.`,
  }),

  // 14. FREELANCER
  FREELANCE: makeFormalContract({
    title: "Independent Freelancer Agreement",
    category: "SUBCONTRACTING",
    description: "Pure civil-law service contract with independent deliverable milestones, BIR 2307 withholding, and zero employment claims.",
    defaultPosition: "Freelance Creative / Technical Contractor",
    defaultDepartment: "External Deliverables",
    jobDescription: [
      "Deliver completed project milestones in accordance with written client specifications.",
      "Utilize own computer hardware, software licenses, and independent work environment.",
      "Issue official BIR receipts/invoices for all professional billings.",
    ],
    classificationArticle: `Civil service contract under the Civil Code of the Philippines. Independent Status: The FREELANCER is an independent contractor and not an employee. The COMPANY exercises control solely over the final deliverable results and not over the means, methods, or working hours employed.`,
    compensationArticle: `Professional fee: {{salary}} per approved milestone, subject to Expanded Withholding Tax (EWT) with BIR Form 2307 issuance.`,
    scheduleArticle: `The FREELANCER determines their own working schedule and location without employer supervision.`,
  }),

  // 15. SUB-CONTRACTOR (D.O. 174-17)
  SUB_CONTRACTOR: makeFormalContract({
    title: "Independent Technical Subcontracting Agreement (DOLE D.O. 174-17)",
    category: "SUBCONTRACTING",
    description: "Legitimate subcontracting agreement with strict Four-Fold Test defenses, substantial capital warranties, and hold-harmless indemnities.",
    defaultPosition: "Subcontractor Principal Lead",
    defaultDepartment: "Field Infrastructure",
    jobDescription: [
      "Deploy qualified technical personnel, specialized tools, vehicles, and optical equipment to execute contracted scopes.",
      "Supervise own workforce in complete independence from client principal supervision.",
      "Maintain active DOLE D.O. 174-17 registration and statutory social insurance compliance for all deployed personnel.",
      "Defend and indemnify the Principal against any labor or third-party complaints filed by subcontractor workers.",
    ],
    classificationArticle: `Independent Subcontracting Agreement pursuant to DOLE Department Order No. 174, Series of 2017. The SUBCONTRACTOR warrants that it possesses substantial capital, registered DOLE accreditation, independent equipment, and exercises exclusive supervisory control over its workforce.`,
    compensationArticle: `Contract sum of {{salary}}, payable upon progressive accomplishment billing and client turnover sign-off, subject to applicable tax withholdings.`,
    scheduleArticle: `The SUBCONTRACTOR independently establishes the work schedules, shifts, and deployment rotations of its own personnel.`,
  }),

  // 15b. SUBCONTRACTOR (Alias)
  SUBCONTRACTOR: makeFormalContract({
    title: "Independent Technical Subcontracting Agreement (DOLE D.O. 174-17)",
    category: "SUBCONTRACTING",
    description: "Legitimate subcontracting agreement with strict Four-Fold Test defenses, substantial capital warranties, and hold-harmless indemnities.",
    defaultPosition: "Subcontractor Principal Lead",
    defaultDepartment: "Field Infrastructure",
    jobDescription: [
      "Deploy qualified technical personnel, specialized tools, vehicles, and optical equipment to execute contracted scopes.",
      "Supervise own workforce in complete independence from client principal supervision.",
      "Maintain active DOLE D.O. 174-17 registration and statutory social insurance compliance for all deployed personnel.",
      "Defend and indemnify the Principal against any labor or third-party complaints filed by subcontractor workers.",
    ],
    classificationArticle: `Independent Subcontracting Agreement pursuant to DOLE Department Order No. 174, Series of 2017. The SUBCONTRACTOR warrants that it possesses substantial capital, registered DOLE accreditation, independent equipment, and exercises exclusive supervisory control over its workforce.`,
    compensationArticle: `Contract sum of {{salary}}, payable upon progressive accomplishment billing and client turnover sign-off, subject to applicable tax withholdings.`,
    scheduleArticle: `The SUBCONTRACTOR independently establishes the work schedules, shifts, and deployment rotations of its own personnel.`,
  }),

  // 16. CONSULTANT
  CONSULTANT: makeFormalContract({
    title: "Professional Consultancy & Advisory Agreement",
    category: "SUBCONTRACTING",
    description: "Professional services agreement with tax withholding (EWT), high-level executive advisory scope, and zero labor claims.",
    defaultPosition: "Senior Technical / Strategic Consultant",
    defaultDepartment: "Executive Advisory",
    jobDescription: [
      "Provide high-level strategic, technical, architecture, or regulatory advisory opinions to executive management.",
      "Review enterprise design documents and recommend engineering, infrastructure, and commercial optimizations.",
      "Attend periodic board advisory sessions and executive strategy summits.",
    ],
    classificationArticle: `Civil contract for professional consultancy services. Independent Expert: The CONSULTANT acts as an independent expert professional taxpayer and not an employee.`,
    compensationArticle: `Consultancy fee: {{salary}} per month/engagement, subject to Expanded Withholding Tax (EWT). The CONSULTANT is responsible for their own professional tax returns.`,
    scheduleArticle: `Autonomous consultative schedule based on agreed advisory deliverables.`,
  }),

  // 17. RETAINER
  RETAINER: makeFormalContract({
    title: "Professional Retainer Services Agreement",
    category: "SUBCONTRACTING",
    description: "Periodic professional retainer contract with dedicated on-call advisory hours and professional legal/compliance scope.",
    defaultPosition: "Retained Corporate Specialist",
    defaultDepartment: "Legal & Regulatory Affairs",
    jobDescription: [
      "Render dedicated monthly advisory hours, document reviews, regulatory opinions, and compliance audits.",
      "Represent the COMPANY in strategic negotiations, vendor contract structuring, and statutory filings.",
    ],
    classificationArticle: `Professional Retainer Agreement starting {{start_date}}. Retained expert services with independent professional status.`,
    compensationArticle: `Monthly retainer fee: {{salary}}, payable semi-monthly subject to EWT withholding and 2307 certificate issuance.`,
    scheduleArticle: `Dedicated on-call advisory availability during corporate business hours.`,
  }),

  // 18. VOLUNTEER
  VOLUNTEER: makeFormalContract({
    title: "Corporate Volunteer & Non-Employee Release Agreement",
    category: "PRACTICUM_TRAINING",
    description: "Voluntary participation agreement with complete waiver of compensation, mutual release, and zero employment relationship.",
    defaultPosition: "Corporate Community Volunteer",
    defaultDepartment: "CSR & Community Outreach",
    jobDescription: [
      "Participate voluntarily in corporate social responsibility initiatives, community development, and humanitarian programs.",
      "Abide by corporate safety directives and represent the company with honor.",
    ],
    classificationArticle: `Voluntary engagement without monetary compensation or employer-employee relationship starting {{start_date}}. Complete release of all labor claims.`,
    compensationArticle: `Pure volunteer participation; zero monetary salary. Voluntary meals and transport allowances provided on activity days.`,
    scheduleArticle: `Event-based volunteer schedule determined by CSR program agendas.`,
  }),

  // 19. DIRECTOR
  DIRECTOR: makeFormalContract({
    title: "Corporate Director Service & Governance Agreement",
    category: "GOVERNANCE",
    description: "Fiduciary agreement for members of the Board of Directors under the Revised Corporation Code (R.A. 11232).",
    defaultPosition: "Member of the Board of Directors",
    defaultDepartment: "Board Governance",
    jobDescription: [
      "Exercise fiduciary duties of care, loyalty, and obedience to the Corporation and its stockholders.",
      "Attend regular and special meetings of the Board of Directors and participate in strategic voting.",
      "Oversee enterprise risk management, capital expenditures, and executive appointments.",
    ],
    classificationArticle: `Corporate Directorship governed by the Revised Corporation Code of the Philippines (R.A. 11232) and Corporate By-Laws. Non-Labor Status: Directorship is a corporate office, not an employment relationship under the Labor Code.`,
    compensationArticle: `Director's per diem of {{salary}} per meeting attended, plus authorized committee honoraria.`,
    scheduleArticle: `Board meetings as scheduled in the Corporate By-Laws.`,
  }),

  // 20. OFFICER
  OFFICER: makeFormalContract({
    title: "Corporate Officer Appointment & Fiduciary Agreement",
    category: "GOVERNANCE",
    description: "Corporate officer appointment (President, VP, Treasurer, GM) with executive fiduciary accountability under R.A. 11232.",
    defaultPosition: "Corporate Executive Officer",
    defaultDepartment: "Executive Leadership",
    jobDescription: [
      "Direct and manage the overall business operations, financial solvency, and strategic vision of the Corporation.",
      "Sign contracts, corporate instruments, and bank authorizations as delegated by the Board of Directors.",
      "Ensure strict compliance with all statutory, tax, labor, and regulatory authorities.",
    ],
    classificationArticle: `Appointment as a Corporate Officer pursuant to Section 24 of the Revised Corporation Code (R.A. 11232). Article 82 Labor Code Exclusion: The Officer is an executive managerial officer completely exempt from Title I of Book III of the Labor Code (Overtime, Night Differential, Holiday Pay).`,
    compensationArticle: `Executive compensation package of {{salary}} per month, inclusive of all operational hours and executive allowances.`,
    scheduleArticle: `Full executive availability commensurate with corporate leadership requirements.`,
  }),

  // 21. INCORPORATOR
  INCORPORATOR: makeFormalContract({
    title: "Founding Incorporator Equity & Governance Agreement",
    category: "GOVERNANCE",
    description: "Founding incorporator covenant establishing equity shareholdings, governance, non-compete, and corporate rights under R.A. 11232.",
    defaultPosition: "Founding Incorporator & Shareholder",
    defaultDepartment: "Board of Incorporators",
    jobDescription: [
      "Fulfill corporate founding subscriptions and capital contributions required by the Articles of Incorporation.",
      "Uphold founding corporate vision and preserve capitalization covenants.",
    ],
    classificationArticle: `Shareholder and Incorporator covenant pursuant to the Articles of Incorporation filed with the Securities and Exchange Commission (SEC).`,
    compensationArticle: `Dividends and equity returns declared by the Board of Directors in accordance with share capital.`,
    scheduleArticle: `Founding shareholder assemblies and annual stockholders' meetings.`,
  }),

  // 22. BOARD MEMBER
  BOARD_MEMBER: makeFormalContract({
    title: "Board Member Fiduciary Governance Agreement",
    category: "GOVERNANCE",
    description: "Fiduciary agreement for elected members of the Board of Directors with corporate oversight responsibilities.",
    defaultPosition: "Elected Board Member",
    defaultDepartment: "Board of Directors",
    jobDescription: [
      "Formulate corporate policies, approve capital investments, and audit executive leadership performance.",
      "Serve on governance, audit, compensation, and risk management committees.",
    ],
    classificationArticle: `Elected corporate governance role under the By-Laws and R.A. 11232.`,
    compensationArticle: `Director per diems of {{salary}} and board governance allowances.`,
    scheduleArticle: `Quarterly board meetings and executive committee sessions.`,
  }),

  // 23. CORPORATE SECRETARY
  CORPORATE_SECRETARY: makeFormalContract({
    title: "Corporate Secretary Appointment & Governance Agreement",
    category: "GOVERNANCE",
    description: "Statutory Corporate Officer agreement under Section 24 of R.A. 11232 with custody of corporate records and minutes.",
    defaultPosition: "Corporate Secretary",
    defaultDepartment: "Office of the Corporate Secretary",
    jobDescription: [
      "Prepare and maintain accurate minutes of all meetings of the Board of Directors and Stockholders.",
      "Maintain the Stock and Transfer Book, issue stock certificates, and certify corporate board resolutions.",
      "Ensure timely annual filings of the General Information Sheet (GIS) with the SEC.",
    ],
    classificationArticle: `Statutory Officer appointment under Section 24 of the Revised Corporation Code (R.A. 11232). Must be a Filipino citizen and resident.`,
    compensationArticle: `Secretarial honorarium and executive retainer of {{salary}} per month.`,
    scheduleArticle: `Secretarial administration for all corporate proceedings and regulatory filings.`,
  }),

  // ───────────────────────────────────────────────────────────────────────────
  // SPECIALIZED FIELD, ENGINEERING & TECHNICAL PRESETS
  // ───────────────────────────────────────────────────────────────────────────

  // 24. NETWORK CABLING SPECIALIST
  NETWORK_CABLING: makeFormalContract({
    title: "Structured Network Cabling & Infrastructure Specialist Contract",
    category: "SPECIALIZED_FIELD",
    description: "Comprehensive technical field contract for structured cabling, fiber fusion splicing, conduit, rack layout, and OTDR certification.",
    defaultPosition: "Structured Cabling & Fiber Optics Lead",
    defaultDepartment: "Field Operations & Cabling",
    jobDescription: [
      "Install, terminate, test, and label structured horizontal CAT6/CAT6A UTP cabling and patch panels.",
      "Execute single-mode and multi-mode optical fiber fusion splicing with loss below 0.05 dB per splice.",
      "Conduct Optical Time-Domain Reflectometer (OTDR) and Fluke DSX-8000 certification tests on all links.",
      "Install EMT/PVC electrical conduits, cable trays, wireways, and server rack ladder racks per BICSI standards.",
      "Assemble server equipment racks, patch panels, horizontal wire managers, and PDU power distribution.",
      "Maintain strict custody and calibration for issued fusion splicers, cleavers, power meters, and power tools.",
      "Comply with R.A. 11058 occupational safety standards; wear hard hats, safety boots, and harnesses on all sites.",
    ],
    classificationArticle: `The ENGAGED INDIVIDUAL is appointed as a Structured Cabling & Fiber Optics Specialist starting {{start_date}}. Field Site Deployment: The Specialist shall be mobilized to enterprise data centers, commercial high-rises, and industrial client project sites across the Philippines.`,
    compensationArticle: `Basic monthly rate of {{salary}}, with site per diems, transportation reimbursements, hazard pay where applicable, and statutory benefits (SSS, PhilHealth, Pag-IBIG, 13th Month Pay).`,
    scheduleArticle: `Working hours shall conform to project mobilization schedules. Strict overtime pre-approval rules apply pursuant to Article 87 of the Labor Code.`,
  }),

  // 25. CCTV SECURITY SPECIALIST
  CCTV_SECURITY: makeFormalContract({
    title: "CCTV, Surveillance & Physical Security Specialist Contract",
    category: "SPECIALIZED_FIELD",
    description: "High-security technical agreement for IP cameras, NVRs, door access control, and strict surveillance footage secrecy.",
    defaultPosition: "CCTV & Security Systems Field Engineer",
    defaultDepartment: "Electronic Security & Surveillance",
    jobDescription: [
      "Mount, aim, focus, and commission high-definition IP surveillance cameras (dome, bullet, PTZ).",
      "Configure Network Video Recorders (NVRs), PoE network switches, storage arrays, and RAID failover volumes.",
      "Install and integrate biometric fingerprint, facial recognition, and RFID electromagnetic door access locks.",
      "Maintain unbreakable confidentiality regarding all client security layouts, camera blindspots, and root credentials.",
      "Troubleshoot video packet loss, bandwidth bottlenecks, and nighttime infrared illumination performance.",
      "Deliver client user training and maintain signed hardware turnover inspection certificates.",
    ],
    classificationArticle: `Appointment as CCTV & Electronic Security Systems Specialist starting {{start_date}}. Strict Security Clearances: The Specialist is entrusted with mission-critical physical security assets and is subject to comprehensive background vetting.`,
    compensationArticle: `Basic monthly rate of {{salary}}, subject to statutory deductions, site hazard allowances, and mandatory 13th Month Pay.`,
    scheduleArticle: `Standard technical field hours. Emergency on-call response for surveillance system downtime subject to authorized standby protocols.`,
  }),

  // 26. WIFI TELECOM ENGINEER
  WIFI_TELECOM: makeFormalContract({
    title: "Wi-Fi & Wireless Telecom Network Engineer Contract",
    category: "SPECIALIZED_FIELD",
    description: "Wireless network engineering contract for enterprise access points, RF surveys, spectrum analysis, and controller management.",
    defaultPosition: "Wireless Network Systems Engineer",
    defaultDepartment: "Wireless Telecom & Networking",
    jobDescription: [
      "Conduct RF site surveys, spectrum analysis, and predictive wireless heatmaps using professional survey software.",
      "Deploy, mount, and optimize enterprise wireless access points (UniFi, Cisco Catalyst, Aruba, Ruckus).",
      "Configure cloud/hardware network controllers, VLAN segmentation, 802.1X enterprise authentication, and guest portals.",
      "Analyze and resolve RF interference, co-channel contention, and client roaming latency.",
      "Terminate and test outdoor UV-rated Ethernet cabling, lightning surge suppressors, and PoE injectors.",
    ],
    classificationArticle: `Appointment as Wireless Network Systems Engineer starting {{start_date}} under the {{department}} Department.`,
    compensationArticle: `Basic monthly salary of {{salary}}, with statutory benefits and technical certification development incentives.`,
    scheduleArticle: `Regular work schedule with authorized maintenance windows scheduled during off-peak client hours.`,
  }),

  // 27. CONSTRUCTION & INFRASTRUCTURE
  CONSTRUCTION_INFRA: makeFormalContract({
    title: "Construction & Civil Infrastructure Field Specialist Contract",
    category: "SPECIALIZED_FIELD",
    description: "Civil infrastructure and field engineering contract covering civil works, trenching, structural cabling paths, and site safety.",
    defaultPosition: "Civil & Infrastructure Field Specialist",
    defaultDepartment: "Civil Infrastructure & Construction",
    jobDescription: [
      "Execute civil infrastructure works including trenching, manhole placement, and underground conduit encasement.",
      "Mount structural telecom poles, cable ladders, exterior antenna masts, and equipment concrete pads.",
      "Perform wall coring, concrete anchoring, firestopping penetrations, and cable pathway restorations.",
      "Enforce zero-accident occupational safety protocols under DOLE D.O. 13 (Guidelines Governing Safety in the Construction Industry).",
      "Manage site tool trailers, heavy-duty rotary hammers, conduit benders, and safety barricades.",
    ],
    classificationArticle: `Civil Infrastructure Field Specialist appointment starting {{start_date}}. Construction Safety Compliance: Subject to DOLE D.O. 198-18 and D.O. 13 construction industry standards.`,
    compensationArticle: `Monthly basic compensation: {{salary}}, with site per diems, mobilization provisions, and statutory labor coverage.`,
    scheduleArticle: `Site working hours aligned with local government construction permits and weather conditions.`,
  }),

  // 28. PROGRAMMER (HOME-BASED REMOTE)
  PROGRAMMER_REMOTE: makeFormalContract({
    title: "Software Engineer Contract (Home-Based Remote · RA 11165)",
    category: "SPECIALIZED_FIELD",
    description: "Telecommuting employment contract under R.A. 11165 with strict Cybercrime R.A. 10175 code security, data privacy, and deliverables.",
    defaultPosition: "Full-Stack Software Engineer (Remote)",
    defaultDepartment: "Software Engineering & Cloud R&D",
    jobDescription: [
      "Architect, develop, test, and maintain robust, scalable software applications and RESTful/GraphQL APIs.",
      "Write clean, self-documenting code with comprehensive unit test coverage and high performance.",
      "Participate in daily remote agile standups, sprint planning, and asynchronous pull request code reviews.",
      "Enforce zero-leak source code protocols: Never download, copy, or mirror corporate repositories onto unauthorized media.",
      "Comply with the Cybercrime Prevention Act of 2012 (R.A. 10175) and corporate git commit signature standards.",
      "Maintain active telecommuting equipment security, disk encryption (BitLocker/FileVault), and multi-factor authentication.",
    ],
    classificationArticle: `Telecommuting Employment Agreement entered into pursuant to Republic Act No. 11165 (The Telecommuting Act of 2018) starting {{start_date}}. Equal Treatment: The Remote Engineer enjoys identical statutory rights, minimum labor standards, leave entitlements, and career opportunities as on-site personnel.`,
    compensationArticle: `Gross monthly salary: {{salary}}, subject to statutory contributions (SSS, PhilHealth, Pag-IBIG, Withholding Tax) and 13th Month Pay. Discretionary telecommuting internet and electricity allowance included.`,
    scheduleArticle: `Flexible telecommuting schedule based on sprint deliverables and core collaboration hours. Attendance and milestone progress logged digitally in Quantum Cloud H.R.M.S. WorkSync.`,
  }),

  // 29. PROGRAMMER (OFFICE-BASED)
  PROGRAMMER_OFFICE: makeFormalContract({
    title: "Software Engineer Contract (Office-Based · Corporate HQ)",
    category: "SPECIALIZED_FIELD",
    description: "On-premise software engineering agreement with physical workstation security, peer programming, and strict IP protection.",
    defaultPosition: "Software Engineer (Office-Based)",
    defaultDepartment: "Software Engineering & Technology",
    jobDescription: [
      "Develop enterprise software modules, microservices, and user interfaces on corporate-issued development workstations.",
      "Conduct in-person architectural design sessions, whiteboarding, and collaborative sprint retrospectives.",
      "Perform code reviews, vulnerability remediations, and database optimization.",
      "Maintain physical clean-desk security; never export proprietary codebases onto unverified USB flash drives.",
    ],
    classificationArticle: `Office-Based Software Engineer appointment at Corporate Headquarters starting {{start_date}}.`,
    compensationArticle: `Gross monthly salary: {{salary}}, with full statutory coverage, health insurance (HMO), and 13th Month Pay.`,
    scheduleArticle: `Standard corporate office hours (40 hours weekly) at Corporate Headquarters.`,
  }),

  // 30. OFFICE STAFF
  OFFICE_STAFF: makeFormalContract({
    title: "Corporate Office Staff Employment Agreement",
    category: "SPECIALIZED_FIELD",
    description: "Employment agreement for corporate office staff in accounting, finance, HR, compliance, and administration.",
    defaultPosition: "Corporate Office Associate",
    defaultDepartment: "Finance & People Operations",
    jobDescription: [
      "Manage day-to-day corporate administrative records, billing invoices, accounting entries, or HR documents.",
      "Maintain absolute confidentiality over employee payroll data, bank accounts, and management decisions.",
      "Coordinate vendor procurement, office logistics, and statutory government reportorial filings.",
      "Achieve 95%+ attendance adherence and log accurate daily timestamps in Quantum Cloud H.R.M.S. DTR.",
    ],
    classificationArticle: `Corporate Office Staff appointment under the {{department}} Department starting {{start_date}}.`,
    compensationArticle: `Monthly basic salary: {{salary}}, subject to statutory benefits (SSS, PhilHealth, Pag-IBIG, 13th Month Pay, SIL).`,
    scheduleArticle: `Standard corporate office hours: 8:00 AM to 5:00 PM, Monday through Friday, with a one-hour lunch break.`,
  }),

  // 31. SOFTWARE ENGINEER (Legacy Preset)
  SOFTWARE_ENGINEER: makeFormalContract({
    title: "Software & Technology Engineering Contract",
    category: "SPECIALIZED_FIELD",
    description: "Technology engineering contract for developers, systems analysts, and architects.",
    defaultPosition: "Senior Systems Engineer",
    defaultDepartment: "Technology & Engineering",
    jobDescription: [
      "Design and deploy enterprise software architectures and scalable database systems.",
      "Ensure robust security, test coverage, and documentation across all technology stacks.",
    ],
    classificationArticle: `Technology Engineering appointment starting {{start_date}}.`,
    compensationArticle: `Monthly compensation: {{salary}}, with statutory benefits and performance incentives.`,
    scheduleArticle: `Standard technology engineering schedule with sprint delivery targets.`,
  }),

  // 32. NETWORK INFRA (Legacy Preset)
  NETWORK_INFRA: makeFormalContract({
    title: "Cloud & Network Infrastructure Specialist Contract",
    category: "SPECIALIZED_FIELD",
    description: "Contract for cloud administrators, network engineers, and DevOps specialists.",
    defaultPosition: "Cloud Infrastructure Specialist",
    defaultDepartment: "Cloud Infrastructure",
    jobDescription: [
      "Administer enterprise cloud infrastructure, server virtualization, and perimeter firewalls.",
      "Ensure 99.9% uptime for core network services and database clusters.",
    ],
    classificationArticle: `Cloud Infrastructure Specialist appointment starting {{start_date}}.`,
    compensationArticle: `Monthly rate: {{salary}}, with statutory benefits and critical uptime incentives.`,
    scheduleArticle: `Standard operational schedule with scheduled maintenance window coverage.`,
  }),

  // 33. EXECUTIVE (Legacy Preset)
  EXECUTIVE: makeFormalContract({
    title: "Executive & Department Leadership Agreement",
    category: "GOVERNANCE",
    description: "Leadership contract for Vice Presidents, General Managers, and Department Directors.",
    defaultPosition: "Vice President & General Manager",
    defaultDepartment: "Executive Management",
    jobDescription: [
      "Direct departmental strategy, enterprise budget allocation, and executive personnel decisions.",
      "Represent the Corporation in top-tier commercial negotiations and stakeholder presentations.",
    ],
    classificationArticle: `Executive Management appointment pursuant to Article 82 Labor Code managerial exemptions starting {{start_date}}.`,
    compensationArticle: `Executive compensation: {{salary}} per month, inclusive of all leadership hours.`,
    scheduleArticle: `Autonomous executive leadership hours.`,
  }),

  // 34. FIELD OPERATIONS (Legacy Preset)
  FIELD_OPERATIONS: makeFormalContract({
    title: "Field Operations & Technical Services Contract",
    category: "SPECIALIZED_FIELD",
    description: "Contract for mobile field technicians, site leads, and customer deployment engineers.",
    defaultPosition: "Field Operations Supervisor",
    defaultDepartment: "Field Engineering",
    jobDescription: [
      "Lead field deployment teams across client facilities and project installations.",
      "Enforce technical quality standards and site turnover sign-offs.",
    ],
    classificationArticle: `Field Operations appointment starting {{start_date}}.`,
    compensationArticle: `Monthly rate: {{salary}}, with site per diems and mobilization allowances.`,
    scheduleArticle: `Field mobilization schedules adhering to client operational windows.`,
  }),

  // 35. SALES & MARKETING (Legacy Preset)
  SALES_MARKETING: makeFormalContract({
    title: "Sales, Business Development & Marketing Contract",
    category: "EMPLOYMENT",
    description: "Commercial contract for sales managers, account executives, and business development leads.",
    defaultPosition: "Senior Account Executive",
    defaultDepartment: "Sales & Commercial Growth",
    jobDescription: [
      "Generate enterprise client pipelines and negotiate commercial technology contracts.",
      "Meet or exceed assigned quarterly revenue quotas and customer acquisition targets.",
    ],
    classificationArticle: `Sales and Commercial Growth appointment starting {{start_date}}.`,
    compensationArticle: `Basic salary: {{salary}} plus performance commissions pursuant to Sales Incentive Policy.`,
    scheduleArticle: `Commercial business development schedule with client site visits.`,
  }),

  // 36. FINANCE & ADMIN (Legacy Preset)
  FINANCE_ADMIN: makeFormalContract({
    title: "Finance, Legal & People Operations Contract",
    category: "EMPLOYMENT",
    description: "Contract for corporate comptrollers, finance officers, and people operations leads.",
    defaultPosition: "Finance & Accounting Lead",
    defaultDepartment: "Finance & Corporate Affairs",
    jobDescription: [
      "Oversee corporate financial books, taxation, BIR filings, and financial statements.",
      "Administer payroll disbursements, treasury management, and audit reconciliations.",
    ],
    classificationArticle: `Corporate Finance & Administration appointment starting {{start_date}}.`,
    compensationArticle: `Monthly basic salary of {{salary}}, with full statutory benefits and fiduciary coverage.`,
    scheduleArticle: `Standard corporate business hours.`,
  }),

  // 37. JOB DESCRIPTION & SCOPE ADDENDUM
  JOB_DESCRIPTION_ADDENDUM: makeFormalContract({
    title: "Supplemental Scope of Work & Job Description Addendum",
    category: "EMPLOYMENT",
    description: "Formal legal contract addendum amending and supplementing an existing contract with newly added, specialized, or expanded job descriptions.",
    defaultPosition: "Assigned Corporate Specialist (Expanded Scope)",
    defaultDepartment: "Operations & Technical Services",
    jobDescription: [
      "Faithfully and diligently execute the supplemental duties and operational scopes enumerated in this Addendum.",
      "Integrate supplemental responsibilities seamlessly with the primary employment contract covenants.",
      "Achieve performance KPIs established for newly assigned operational domains.",
    ],
    classificationArticle: `This Supplemental Scope of Work and Job Description Addendum ("ADDENDUM") supplements, amends, and forms an integral part of the Primary Contract of Employment previously executed between the parties. The ENGAGED INDIVIDUAL affirms their appointment to the expanded responsibilities of {{position}} under the {{department}} Department commencing on {{start_date}}.`,
    compensationArticle: `Compensation and benefits shall continue in accordance with the Primary Contract of Employment as modified by any authorized supplemental allowance or adjusted rate of {{salary}}.`,
    scheduleArticle: `Working hours and shift schedules shall accommodate the operational demands of the supplemental scope of work as authorized by the Department Head.`,
  }),

  // 38. CUSTOM DRAFT
  CUSTOM_UPLOAD: {
    name: "Custom Contract Draft",
    category: "EMPLOYMENT",
    description: "Custom contract uploaded by HR with automatic placeholder replacement.",
    defaultPosition: "Corporate Appointee",
    defaultDepartment: "General Administration",
    jobDescription: [
      "Perform assigned duties in accordance with the uploaded custom contract draft.",
    ],
    template: `CONTRACT OF ENGAGEMENT
(Custom Uploaded Draft)

This Agreement is entered into this {{date_today}} between {{company_name}} and {{employee_name}}, residing at {{employee_address}}, engaged as {{position}} in the {{department}} Department.

1. SCOPE OF SERVICES:
{{job_description_list}}

2. REMUNERATION:
Agreed fee/salary: {{salary}}.
${MASTER_LEGAL_PROTECTION_BODY}`,
  },
};

export type EmployeeContractData = {
  name: string;
  address: string;
  position: string;
  department: string;
  salary: string;
  startDate: string;
  employeeNo: string;
  companyName: string;
  representativeName?: string;
  representativeTitle?: string;
  customJobDescription?: string[];
};

/**
 * Suggest best template based on designation, position, or department
 */
export function suggestTemplateFor(departmentName?: string, positionLevel?: string, designation?: string): ContractTemplateKey {
  const d = (designation ?? "").toUpperCase();
  if (d === "REGULAR") return "REGULAR";
  if (d === "PROBATIONARY") return "PROBATIONARY";
  if (d === "FULL_TIME" || d === "FULL-TIME" || d === "FULL TIME" || d === "FULL-TIME EMPLOYEE") return "FULL_TIME";
  if (d === "PART_TIME" || d === "PART-TIME" || d === "PART TIME") return "PART_TIME";
  if (d === "TEMPORARY" || d === "TEMPORARY EMPLOYEE") return "TEMPORARY";
  if (d === "CONTRACTUAL" || d === "CONTRACTUAL EMPLOYEE") return "CONTRACTUAL";
  if (d === "PROJECT_BASED" || d === "PROJECT-BASED" || d === "PROJECT BASED") return "PROJECT_BASED";
  if (d === "SEASONAL") return "SEASONAL";
  if (d === "CASUAL") return "CASUAL";
  if (d === "TRAINEE") return "TRAINEE";
  if (d === "OJT") return "OJT";
  if (d === "INTERN") return "INTERN";
  if (d === "APPRENTICE") return "APPRENTICE";
  if (d === "FREELANCE") return "FREELANCE";
  if (d === "SUB_CONTRACTOR" || d === "SUB-CONTRACTOR" || d === "SUBCONTRACTOR") return "SUB_CONTRACTOR";
  if (d === "CONSULTANT") return "CONSULTANT";
  if (d === "RETAINER") return "RETAINER";
  if (d === "VOLUNTEER") return "VOLUNTEER";
  if (d === "DIRECTOR") return "DIRECTOR";
  if (d === "OFFICER") return "OFFICER";
  if (d === "INCORPORATOR") return "INCORPORATOR";
  if (d === "BOARD_MEMBER" || d === "BOARD MEMBER") return "BOARD_MEMBER";
  if (d === "CORPORATE_SECRETARY" || d === "CORPORATE SECRETARY") return "CORPORATE_SECRETARY";

  const dept = (departmentName ?? "").toLowerCase();
  const pos = (positionLevel ?? "").toLowerCase();

  if (pos.includes("cctv") || dept.includes("cctv") || pos.includes("surveillance")) return "CCTV_SECURITY";
  if (pos.includes("cabling") || pos.includes("fiber") || dept.includes("cabling")) return "NETWORK_CABLING";
  if (pos.includes("wifi") || pos.includes("wireless") || pos.includes("telecom")) return "WIFI_TELECOM";
  if (pos.includes("construction") || pos.includes("civil") || pos.includes("trenching")) return "CONSTRUCTION_INFRA";
  if (pos.includes("remote") || pos.includes("home") || pos.includes("telecommuting")) return "PROGRAMMER_REMOTE";
  if (dept.includes("software") || dept.includes("tech") || pos.includes("developer") || pos.includes("programmer")) return "PROGRAMMER_OFFICE";
  if (dept.includes("finance") || dept.includes("hr") || dept.includes("admin") || dept.includes("accounting")) return "OFFICE_STAFF";

  return "REGULAR";
}

/**
 * Interpolate all template placeholders with employee & corporate data
 */
export function interpolateContract(template: string, data: EmployeeContractData, customDuties?: string[]): string {
  const today = formatDay(keyOfDbDate(new Date()), { month: "long", day: "numeric", year: "numeric" });
  const duties = (customDuties && customDuties.length > 0)
    ? customDuties.map((d) => `• ${d}`).join("\n")
    : "• Faithfully and efficiently execute all operational duties assigned by the Department Head.";

  return template
    .replace(/\{\{employee_name\}\}/g, data.name || "____________________")
    .replace(/\{\{employee_address\}\}/g, data.address || "____________________")
    .replace(/\{\{address\}\}/g, data.address || "General Trias, Cavite, Philippines")
    .replace(/\{\{position\}\}/g, data.position || "Staff")
    .replace(/\{\{department\}\}/g, data.department || "Operations")
    .replace(/\{\{salary\}\}/g, data.salary || "As evaluated")
    .replace(/\{\{start_date\}\}/g, data.startDate || today)
    .replace(/\{\{employee_no\}\}/g, data.employeeNo || "N/A")
    .replace(/\{\{company_name\}\}/g, data.companyName || "Quantum Cloud Corporation")
    .replace(/\{\{company_representative\}\}/g, data.representativeName || "Authorized Corporate Officer")
    .replace(/\{\{representative_title\}\}/g, data.representativeTitle || "Managing Representative")
    .replace(/\{\{job_description_list\}\}/g, duties)
    .replace(/\{\{date_today\}\}/g, today);
}
