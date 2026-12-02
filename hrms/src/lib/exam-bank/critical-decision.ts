import type { PsychQ } from "./psych";

/**
 * Universal High-Pressure & Strategic Decision Making Exam.
 * Evaluates an applicant's decision-making mindset under extreme pressure, crisis, ambiguity, and high stakes.
 * Specifically measures whether the candidate prioritizes the corporation's long-term benefit, institutional well-being,
 * risk governance, ethical integrity, and asset/reputation protection over personal panic, quick cover-ups, or short-sighted compromises.
 *
 * Structure: 10 Traits x 3 Scenarios = 30 Complicated & Realistic Scenarios.
 * Scored 4, 3, 1, 0:
 * - 4 pts: Optimal Corporate Stewardship & Crisis Composure
 * - 3 pts: Cautious Operational Compliance
 * - 1 pt: Pressure-Compromised / Expedient Compromise
 * - 0 pts: Self-Preservation / Detrimental to the Corporation
 */

export const CRITICAL_DECISION_TITLE = "Critical Mindset & Strategic Decision Under Pressure Exam";
export const CRITICAL_DECISION_INSTRUCTIONS =
  "This examination presents high-stakes operational crises, conflicting priorities, and critical dilemmas. Every situation involves intense pressure, incomplete information, and difficult trade-offs. Your task is to make decisions that safeguard the corporation's long-term benefit, institutional well-being, lawful governance, and core stability above short-term convenience or panic. Choose what you would realistically and decisively execute.";

export const CRITICAL_DECISION: PsychQ[] = [
  // 1. Crisis Composure & Panic Resistance
  [
    "Crisis Composure & Panic Resistance",
    "A mission-critical database corruption occurs at 2:00 PM on the busiest retail sales day of the quarter. Executive channels are flooded with frantic messages demanding immediate ad-hoc writes directly to the corrupt table. What would you do?",
    "Halt incoming writes immediately to prevent catastrophic data pollution, trigger the verified read-only failover cluster, and establish a disciplined war-room broadcast with hourly updates to executives",
    "Isolate the corrupt partition, attempt a standard rollback from the last snapshot, and notify engineering leads to inspect logs",
    "Allow partial live traffic while attempting untested manual hot-fixes directly on the production database to stop immediate revenue loss",
    "Restart all database servers repeatedly without checking transaction logs, and tell executive management that third-party cloud hosting is entirely to blame"
  ],
  [
    "Crisis Composure & Panic Resistance",
    "A sudden fire alarm activates in a multi-story operational facility during an active product deployment. A senior lead insists on staying behind in the server room to finish pressing a critical push. What would you do?",
    "Enforce complete physical evacuation following safety protocols, cut power or isolate deployment safely via emergency remote access outside the hazard zone, and prioritize human life as the foundation of corporate well-being",
    "Enforce evacuation of the entire floor, accept that deployment will fail mid-way, and report to the designated assembly officer",
    "Hesitate and spend five minutes debating whether the alarm is a false drill while trying to complete the deployment",
    "Ignore the fire alarm and encourage the team to keep coding because missing the deployment deadline carries financial penalties"
  ],
  [
    "Crisis Composure & Panic Resistance",
    "A power surge knocks out primary and secondary biometric servers simultaneously on a morning with 1,500 employees queuing up. Employees are agitated, and supervisors are shouting. What would you do?",
    "Immediately deploy physical paper manifest sign-ins with supervisory witnessing, route foot traffic through open turnstiles to eliminate hazardous crowding, and mobilize IT to verify surge protection logs",
    "Instruct guards to manually check employee IDs and log names into an offline spreadsheet on a backup laptop",
    "Keep employees waiting outside in the heat until IT can run diagnostics on the server hardware",
    "Wave everyone in without any verification or manual record, creating an unverifiable security and payroll liability for the corporation"
  ],

  // 2. Corporate Stewardship Under Extortion & Bullying
  [
    "Corporate Stewardship Under Extortion",
    "A client generating 30% of your unit's revenue threatens to terminate their contract immediately and smear the company on social media unless you deliver an unvetted feature that violates system security standards. What would you do?",
    "Stand firm on the corporation's security architecture, immediately brief executive management and legal counsel, and present the client with a secure, approved roadmap alternative",
    "Refuse the insecure feature, explain the technical risks diplomatically to the client, and request an emergency escalation meeting with your director",
    "Quietly grant temporary exceptions to the client's request to prevent them from leaving before your quarterly performance review",
    "Deploy the insecure code immediately to pacify the client, hiding the architectural bypass from company auditors"
  ],
  [
    "Corporate Stewardship Under Extortion",
    "An aggressive enterprise vendor threatens to revoke critical enterprise software licenses within 24 hours over a disputed invoice that their account team miscalculated. What would you do?",
    "Maintain contractual composure, instruct finance and legal to issue an immediate formal dispute standstill under the contract terms, and prepare an contingency continuity workaround",
    "Review the vendor contract and dispute clauses, compile payment proof, and escalate to the procurement committee",
    "Authorize an emergency payment of the disputed invoice from team contingency funds without verification just to avoid service disruption",
    "Threaten the vendor angrily over phone and social channels, inflaming the dispute into an open operational lawsuit"
  ],
  [
    "Corporate Stewardship Under Extortion",
    "A regulatory inspector implies during an informal audit walk-through that an unfavorable report can be avoided if the company hires their relative's consultancy firm. What would you do?",
    "Politely decline the solicitation, document the exact date, time, statements, and witnesses, and immediately report the extortion attempt to the Chief Compliance Officer and corporate legal counsel",
    "Decline the offer firmly, adhere strictly to the formal written checklist, and request that all future inspector requests be submitted in writing",
    "Ignore the inspector's remark and hope they forget about it when drafting the final compliance report",
    "Agree to contract the relative's consultancy to guarantee an effortless passing grade for the facility"
  ],

  // 3. Regulatory Integrity vs. Expediency
  [
    "Regulatory Integrity vs. Expediency",
    "A multi-million peso commercial contract has a hard 5:00 PM signing deadline. A required environmental and safety certification is missing one final government stamp due to an administrative backlog at the agency. What would you do?",
    "Refuse to execute the contract without the mandatory lawful certification, immediately notify leadership with a risk-adjusted extension request to the client, and protect the corporation from criminal and regulatory penalties",
    "Contact the government agency head for an expedited formal letter of pending issuance, and disclose the condition precedent in the contract addendum",
    "Sign the contract anyway and backdate the certification once the agency stamp arrives next week",
    "Digitally forge the agency stamp on the document so the company does not lose the deal"
  ],
  [
    "Regulatory Integrity vs. Expediency",
    "Your supervisor instructs you to record several full-time operational employees as independent subcontractors to reduce company SSS, PhilHealth, and tax withholding costs during a severe budget deficit. What would you do?",
    "Refuse the illegal misclassification, provide your supervisor and HR with the statutory labor guidelines, and escalate to compliance if instructed to break the law",
    "Request that the directive be given in writing, consult the HR compliance officer, and withhold action until a formal legal review is provided",
    "Reclassify the workers as requested, telling yourself that you are merely following managerial orders",
    "Help your supervisor falsify contractor agreements and advise the workers not to report the arrangement to the government"
  ],
  [
    "Regulatory Integrity vs. Expediency",
    "An urgent patch must be deployed to fix a billing glitch. Company governance requires a mandatory 4-eye code review and QA sign-off, which would take two hours while customers continue to experience incorrect balances. What would you do?",
    "Execute an emergency protocol with designated on-call QA and engineering leads to fulfill the 4-eye verification in 20 minutes, preserving both speed and governance",
    "Temporarily disable the billing charge module to stop incorrect customer charges while completing the mandatory QA testing",
    "Push the patch straight to production without QA review, planning to run tests retrospectively",
    "Disable all system validation checks and let automated scripts adjust customer accounts without an audit trail"
  ],

  // 4. Confidentiality & Information Defense Under Fire
  [
    "Confidentiality & Information Defense",
    "Investigative reporters contact you on your personal mobile phone claiming an internal whistleblower leaked rumors of an impending corporate merger, asking you for confirmation or comment off-the-record. What would you do?",
    "State strictly: 'I have no comment. All corporate communications must be directed to our official Public Relations and Legal Department,' disconnect immediately, and alert the corporate communications head",
    "Decline to comment, state that you know nothing about the matter, and notify your direct manager about the reporter's inquiry",
    "Answer off-the-record to correct their factual misunderstandings so the company doesn't look as bad in the morning headlines",
    "Confirm the merger details to the reporter in exchange for keeping your name anonymous in the news story"
  ],
  [
    "Confidentiality & Information Defense",
    "A close friend who works at a competitor is in the room when you open your laptop to handle an urgent company incident, and they catch sight of a confidential client pricing matrix on your screen. What would you do?",
    "Immediately lock your screen, move to a private secure location, change your access credentials, and report the potential exposure incident to the information security team",
    "Close the laptop immediately, politely ask your friend to respect confidential information, and continue your work elsewhere",
    "Ask your friend to promise not to tell anyone what they saw, and continue working next to them",
    "Joke about the prices with your friend and explain the profit margins behind the numbers"
  ],
  [
    "Confidentiality & Information Defense",
    "You are terminated from a department during an emergency restructuring. While packing, you realize you still have administrative access to corporate files containing trade secrets and customer databases. What would you do?",
    "Immediately notify IT security to revoke all your credentials and tokens, ensure zero corporate data remains on your personal devices, and uphold your non-disclosure agreement",
    "Leave all credentials untouched, hand over all company equipment, and sign the formal exit clearance",
    "Download a few templates and reports you created personally, believing you own your work",
    "Copy client contact lists and proprietary source code to a flash drive to use as leverage in your next job search"
  ],

  // 5. Resource Triage & Core Continuity
  [
    "Resource Triage & Core Continuity",
    "A severe flood cuts off physical access to your main headquarters while internet bandwidth drops to 10% on the backup cellular link. Only essential services can operate. What would you do?",
    "Prioritize core revenue-generating systems and payroll/safety communications, cut non-essential streaming, internal video calls, and marketing uploads, and establish a lean crisis roster",
    "Follow the disaster recovery plan, switch critical personnel to mobile hot-spots, and notify clients of reduced operational bandwidth",
    "Let all departments fight over bandwidth on a first-come first-served basis, resulting in intermittent failures across all systems",
    "Shut down all company operations and tell leadership that work is impossible until the flood recedes"
  ],
  [
    "Resource Triage & Core Continuity",
    "Half of your core operational team catches severe influenza during the peak delivery week of the year. Backlogs are threatening client service-level agreements. What would you do?",
    "Reallocate cross-trained personnel from non-urgent administrative initiatives, renegotiate secondary delivery deadlines with clients proactively, and enforce health protocols to protect remaining staff",
    "Offer overtime incentives to healthy team members, prioritize high-value client deliveries, and update management daily on capacity",
    "Force sick employees to work remotely while ill, ignoring their recovery needs to meet delivery targets",
    "Hide the staffing deficit from clients and managers, letting deliveries fail quietly without advance warning"
  ],
  [
    "Resource Triage & Core Continuity",
    "The company's monthly cloud hosting budget is exceeded by 300% on day 15 due to a runaway batch computing job. The cloud provider threatens to suspend all instances in 48 hours. What would you do?",
    "Terminate the runaway process immediately, analyze resource telemetry, shut down idle development and staging instances to reduce burn rate by 60%, and present an actionable mitigation plan to the CFO",
    "Kill the runaway job, open an emergency support ticket with the cloud provider for a billing waiver, and request a temporary budget increase",
    "Ignore the warning and hope the financial controller will approve the cloud invoice when it arrives next month",
    "Transfer the runaway jobs to a personal credit card or spin up unauthorized free trials to hide the cost overrun"
  ],

  // 6. Accountability & Transparent Escalation
  [
    "Accountability & Transparent Escalation",
    "You accidentally execute a command that deletes an unbacked-up customer feedback archive covering the last two months. Nobody else has noticed yet. What would you do?",
    "Immediately notify your manager and IT lead with the exact time, command executed, affected scope, and a proposed recovery and reconstruction strategy",
    "Report the deletion to your direct supervisor within the hour and ask for help to see if disk recovery tools can restore any data",
    "Spend three days trying to secretly write scripts to reconstruct fake feedback logs to cover the gap",
    "Delete the system access logs and pretend the database corrupted itself naturally"
  ],
  [
    "Accountability & Transparent Escalation",
    "You discover that a project you championed and received praise for six months ago has a fundamental structural flaw that will cost the corporation ₱2,000,000 to rectify next year. What would you do?",
    "Prepare a comprehensive diagnostic audit detailing the flaw, its financial impact, and a staged rectification roadmap, and present it openly to executive leadership",
    "Inform your direct department head of the flaw and work with senior engineers on a containment budget for the next fiscal year",
    "Wait until the end of the fiscal year before mentioning the flaw so your current annual appraisal is not affected",
    "Alter performance metrics and reports to mask the flaw, planning to transfer to another department before the system breaks"
  ],
  [
    "Accountability & Transparent Escalation",
    "During an internal financial review, you notice your team has been overbilling a long-term enterprise partner by 5% for the past four months due to an automated currency conversion misconfiguration. What would you do?",
    "Report the overbilling immediately to finance and leadership, calculate the exact reimbursement, and draft a transparent reconciliation memorandum for the partner to reinforce long-term corporate integrity",
    "Correct the currency algorithm immediately, alert your finance director, and let leadership determine how to handle the past balance",
    "Fix the algorithm quietly going forward, leaving the past overbilled funds in company accounts to maintain this quarter's revenue",
    "Keep the overbilling in place because the client has not noticed and the extra revenue helps your team hit its targets"
  ],

  // 7. Refusing Toxic Compromises & Short-Term Appeasement
  [
    "Refusing Toxic Compromises",
    "A prospective high-net-worth investor offers immediate capital to save the company from a cash crunch, on the secret condition that they receive personal veto power over ethical governance decisions. What would you do?",
    "Advise executive leadership and the board to reject the toxic condition, and help structure alternative emergency financing through verified institutional channels, bridge loans, or asset restructuring",
    "Flag the veto condition as an existential governance risk to the corporate secretary and recommend negotiating standard non-voting preferred shares instead",
    "Recommend accepting the deal temporarily to get through payroll, intending to dispute the veto power later in court",
    "Advocate for accepting the investor's terms without telling other shareholders, putting personal survival over corporate governance"
  ],
  [
    "Refusing Toxic Compromises",
    "A major client's procurement director hints that your company will win a 5-year supplier contract if you hire their underqualified son at an executive salary. What would you do?",
    "Refuse the corrupt quid-pro-quo politely and firmly, document the interaction in the procurement audit log, and compete strictly on the commercial and technical merits of your company's proposal",
    "Report the conversation to your corporate legal counsel and request that client communications be transitioned to a senior committee",
    "Create a temporary entry-level consulting role for the son to secure the contract while minimizing internal friction",
    "Hire the son at the demanded executive salary immediately to lock in the multi-million peso contract"
  ],
  [
    "Refusing Toxic Compromises",
    "To hit an aggressive quarterly EBITDA target, your vice president asks you to delay recognizing legitimate vendor invoices until the first day of next quarter. What would you do?",
    "Stand on proper accounting principles and corporate compliance: explain that revenue and expense matching must follow statutory accounting standards, and escalate to internal audit if pressured",
    "Provide the vice president with the audit guidelines showing why delaying invoices violates financial regulations, and request written confirmation from the CFO",
    "Delay processing the invoices as requested by your executive, viewing it as standard corporate financial maneuvering",
    "Hide the physical invoices in a drawer and tell vendors that their checks are processing, falsifying company records"
  ],

  // 8. Conflict Resolution & Enterprise Harmony Under Pressure
  [
    "Conflict Resolution & Enterprise Harmony",
    "During a high-stakes meeting with board members, two department heads begin screaming accusations at each other over whose team caused a product launch delay, paralyzing the meeting. What would you do?",
    "Step in with composure, re-anchor the room to the shared corporate mission: 'Let us table the post-mortem analysis for tomorrow; right now our fiduciary duty is to agree on the go-live remediation plan for our customers.'",
    "Request a 10-minute recess so both leaders can calm down, and prepare an objective timeline of facts during the break",
    "Stay completely quiet to avoid making enemies with either department head, letting the board witness the dysfunction",
    "Take sides publicly with your favorite department head and fuel the argument to weaken the opposing team's standing"
  ],
  [
    "Conflict Resolution & Enterprise Harmony",
    "An influential sales executive insists on public credit for a major product breakthrough, insulting the engineering team that worked 80-hour weeks to build it. The engineers threaten to quit en masse. What would you do?",
    "Convene an urgent meeting with leadership and HR: establish undeniable, documented proof of the engineering team's contributions, secure executive recognition and compensation for them, and defuse the retention crisis",
    "Speak privately to both the sales executive and lead engineers, de-escalating tensions and arranging joint recognition in the company-wide announcement",
    "Advise the engineers to swallow their pride because 'sales brings in the money that pays their salaries'",
    "Encourage the engineers to stage a sick-out to teach the sales executive a lesson, halting company operations"
  ],
  [
    "Conflict Resolution & Enterprise Harmony",
    "Rumors spread across the floor that the company is planning layoffs. Employees are demoralized, productivity drops by 40%, and key staff are quietly interviewing with competitors. What would you do?",
    "Urge executive management to hold an immediate, transparent town hall addressing the rumors with verified facts, actionable operational goals, and reassurance, ending destructive speculation",
    "Hold a team huddle with your direct reports, dispel unverified gossip, and focus team attention on deliverables within your control",
    "Fuel the rumor mill by sharing unconfirmed executive corridor chatter with your close colleagues",
    "Stop working, start applying to competitor firms, and tell your teammates that the company is doomed"
  ],

  // 9. Fiduciary Prudence & Asset Protection
  [
    "Fiduciary Prudence & Asset Protection",
    "A project budget has an unspent ₱500,000 at the end of the fiscal year. Company tradition says: 'Spend it on extravagant team gadgets or you'll lose the budget next year.' What would you do?",
    "Return the unspent capital to the corporate treasury, and submit a well-reasoned, data-backed budget proposal for the next year based on actual operational needs and return on investment",
    "Reallocate the funds into legitimate business investments such as team technical certifications, equipment maintenance, or software licenses",
    "Spend the money on lavish dinners and luxury accessories for the team so the line item hits zero",
    "Conspire with a friendly supplier to create fake invoices so you can withdraw the cash for a private team slush fund"
  ],
  [
    "Fiduciary Prudence & Asset Protection",
    "You notice an expensive piece of corporate testing hardware (worth ₱350,000) has been sitting unlocked in a common hallway for two days. It belongs to another department that has been hostile to yours. What would you do?",
    "Secure the equipment immediately, move it to a safe designated inventory room, and send a professional notification to the equipment custodian and facilities manager",
    "Inform the department head responsible for the equipment immediately so their team can retrieve and secure it",
    "Walk past it and ignore it, rationalizing that if it gets stolen, it is their department's problem",
    "Take the equipment to your department's private storage and claim you found it abandoned, hoping to keep it permanently"
  ],
  [
    "Fiduciary Prudence & Asset Protection",
    "A company delivery van is involved in a minor scrape with an unmanned parked vehicle while your team is on an urgent client run. Nobody saw the incident. What would you do?",
    "Stop the vehicle safely, leave an official company contact card with insurance details on the parked vehicle's windshield, photograph the damage, and immediately inform your fleet coordinator and management",
    "Take photographs, report the incident immediately to your manager by phone, and ask how to proceed regarding the parked vehicle",
    "Drive away, complete the client delivery, and report only the scratch on the company van when returning to the depot",
    "Speed away from the scene and pay a local roadside shop to buff out the scratch before returning the van so nobody discovers it"
  ],

  // 10. Sustainable Well-Being & Operational Resilience
  [
    "Sustainable Well-Being & Resilience",
    "Your team has been working 14-hour days for three consecutive weeks on a critical enterprise release. The team's error rate is skyrocketing, people are falling ill, and management is demanding another weekend sprint. What would you do?",
    "Present objective error rate and velocity data to management demonstrating that cognitive exhaustion is actively endangering the release, and institute a mandatory rest rotation paired with smart scope prioritization",
    "Request a 24-hour complete stand-down for the team before the final sprint to reset mental clarity and catch critical defects",
    "Push the team through the weekend with caffeinated drinks and food, hoping people survive until the launch date",
    "Tell management everything is fine while privately yelling at your exhausted team members when they make mistakes"
  ],
  [
    "Sustainable Well-Being & Resilience",
    "You are leading a hazardous technical installation. You realize you are experiencing extreme sleep deprivation and dizziness, which impairs your reaction time and judgment. What would you do?",
    "Hand over command immediately to a qualified second-in-command, notify the safety director, and step down from hazardous operations until mentally and physically restored, protecting the company from severe liability",
    "Stop physical operations, take a mandatory rest break in the staging area, and re-evaluate your capacity before resuming work",
    "Continue operating while trying to mask your fatigue, hoping luck carries you through the shift",
    "Take stimulants to force yourself to stay awake and operate heavy or dangerous machinery without telling anyone"
  ],
  [
    "Sustainable Well-Being & Resilience",
    "When confronted with an enterprise crisis where personal pride, peer approval, personal convenience, and corporate survival clash simultaneously, what is your governing operational philosophy?",
    "I act as a faithful fiduciary and steward of the corporation: I protect its legal standing, long-term health, people, and assets with composed discipline, truthfulness, and decisive action",
    "I follow established standard operating procedures and organizational hierarchy, ensuring my responsibilities are met conscientiously",
    "I try to keep everyone happy and minimize conflict, balancing company requests with personal relationships",
    "I look out for my own career and survival first, because corporations will always replace an individual"
  ]
];
