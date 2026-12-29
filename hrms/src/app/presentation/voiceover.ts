// Authoritative, urgent voice-over narration scripts aligned 1-to-1 with deck.json (17 slides).
export const VOICEOVER_SCRIPTS: readonly string[] = [
  // 1. Cover: One system for your people, time and pay
  "Stop running your company on disconnected tools and guesswork. Quantum Cloud H.R.M.S. puts your recruitment, attendance, project execution, payroll, and Philippine compliance into one decisive command center. If you want total control over your workforce and payroll starting this cut-off, this is the system you need right now.",

  // 2. Separate tools cost money and trust
  "Every day you rely on spreadsheets, standalone biometric boxes, and chat apps, money walks out the door. Proxy time-ins, forgotten log-outs, and unapproved overtime quietly inflate payroll. Re-typing hours into Excel creates costly tax and deduction errors. Managers fly blind, and when an inspection or dispute hits, your proof is scattered. End the leakage now.",

  // 3. One record from application to payslip
  "Look at what happens when one record flows cleanly from start to finish. You hire through your careers portal and screen with online exams. You onboard with digital contracts, handbooks, and 201 files. You track GPS-verified time, deliver projects on WorkSync, run cut-off payroll, and lock everything behind a forensic audit log. Nothing is encoded twice. Every peso is accounted for.",

  // 4. How it helps the business grow
  "Growth stalls when HR is buried in paperwork. Quantum Cloud H.R.M.S. accelerates your hiring pipeline with automated exam screening before you spend a single peso onboarding. Clear departments, positions, and supervisor chains let you scale headcount without chaos. Project boards expose bottlenecks early, and one-click Tagalog support aligns every worker immediately.",

  // 5. How it saves money every cut-off
  "This system pays for itself on your very first payroll run. Password-checked punches, GPS verification, and desktop phone checks crush buddy punching. Forgotten log-outs auto-close so you never pay for endless phantom shifts. Overtime requires two-tier approval, breaks stay unpaid, attendance penalties deduct from the actual record, and six separate software bills drop to one.",

  // 6. Estimate your own savings
  "Do not guess what time leakage is costing you—calculate it right here. Adjust the sliders for your headcount, your daily overstated minutes, and your hourly rate. Even ten unverified minutes a day across fifty staff quietly drains tens of thousands of pesos every month. Lock down your timekeeping now and keep that money inside your business.",

  // 7. How the data stays accurate
  "Inaccurate payroll destroys trust and triggers disputes. Quantum Cloud H.R.M.S. runs one authoritative calculation engine across your dashboard, DTR, payslips, and reports. Every rate change and correction keeps full dated history. Two-person maker-checker approval ensures whoever calculates cannot approve—and once finalized, the database locks the numbers permanently.",

  // 8. Philippine labor and tax rules
  "Built specifically for Philippine operations from day one. SSS with WISP and EC, PhilHealth, Pag-IBIG, and BIR withholding brackets live in dated, editable tables. Regular and special holidays, 13th month pay, wage orders, statutory leaves, and BIR Form 2316 reports are ready out of the box. Stop scrambling before every deadline.",

  // 9. Security and privacy
  "Your employee and payroll data is too sensitive for weak controls. Accounts lock automatically after repeated wrong passwords. Payroll and access administrators require two-factor authenticator codes. Database isolation separates every company, and every e-signature, document hash, and 201 file view is logged with timestamp and IP proof.",

  // 10. Everyone sees only their part
  "Total visibility for leadership, strict privacy for everyone else. Super Admins govern setup and access. HR and Finance control records and payroll. Department heads and team leaders manage only their own teams. Employees see only their own time, payslips, and tasks—plus you can tailor custom roles down to the exact permission.",

  // 11. Home and your own records
  "Here is where your entire organization starts the day. From Home, employees clock in with live status, managers view attendance in real time, and everyone handles their profile, government numbers, and memos. The DTR tab gives day, week, and month logs with instant PDF and CSV exports, while Daily Reports keep work visible.",

  // 12. People
  "Take complete command of your workforce lifecycle under People. Onboard employees with daily and hourly rates, map your entire reporting chain in Organization, run jobs, exams, and contracts in Recruitment, enforce e-signed handbooks, policies, and 201 files in Documents, and issue print-ready Digital IDs in minutes.",

  // 13. Time
  "Control every shift and every field check-in under Time. Plan weekly and monthly schedules in seconds and monitor your live roster. Verify exact stamp locations on the Live GPS Map, or send an instant check-in request. Enforce strict two-tier approvals for every overtime and leave request before it ever touches payroll.",

  // 14. Work and pay
  "Connect execution directly to compensation. Track every deliverable across WorkSync's project views, then run Payroll with total confidence—calculate, approve, finalize, and mark every unpaid employee Paid in one click with uploaded proof. Employees view their payslips, confirm receipt, file cash advances, and accept performance incentives transparently.",

  // 15. Growth and support
  "High-performing companies develop their people and communicate without friction. Run structured self, manager, and final performance reviews tied to clear goals. Track training courses and completions in Learning. Keep teams aligned with built-in company chat, voice and video calls, HR requests, and pinned announcements.",

  // 16. Reports and control
  "Give executives answers in seconds, not days. Pull attendance, 201 compliance, payroll, and WorkSync project reports with one-click CSV exports. Configure time zones, GPS policies, shifts, and stamps in Settings, control user access and roles in seconds, and inspect every critical action in the Audit Log.",

  // 17. See it in 15 minutes
  "You have seen how Quantum Cloud H.R.M.S. stops payroll leakage, enforces compliance, and unifies your entire operation. Every cut-off you wait is another cut-off exposed to manual errors and unverified time. Book your 15-minute live walkthrough right now—load your own departments, shifts, and pay rates, and put your company in control today.",
];

export function pickAuthoritativeVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  const preferred = [
    /Microsoft Guy|Microsoft Christopher|Microsoft Eric|Microsoft Steffan|Microsoft Ryan|Microsoft George|Microsoft David/i,
    /Google UK English Male|Google US English/i,
    /Daniel|Alex|Samantha|Microsoft Aria|Microsoft Jenny/i,
    /^en(-|_)(US|GB|PH|AU)/i,
    /^en/i,
  ];
  for (const rx of preferred) {
    const found = voices.find((v) => rx.test(v.name) || rx.test(v.lang));
    if (found) return found;
  }
  return voices[0];
}
