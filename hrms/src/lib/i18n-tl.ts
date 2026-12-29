// Pure, client-safe English -> Tagalog dictionary and text classification helpers for the HRMS UI.
// Exact matches (and trimmed case-insensitive matches) translate instantaneously without network round-trips.

export type SystemLang = "en" | "tl";

const EXACT_TL: Record<string, string> = {
  // Brand & App Shell
  "Quantum Cloud H.R.M.S.": "Quantum Cloud H.R.M.S.",
  "My profile": "Aking Profile",
  "Change password": "Palitan ang password",
  "Sign out": "Mag-sign out",
  "More": "Iba pa",
  "Close menu": "Isara ang menu",
  "All pages": "Lahat ng pahina",
  "Your 201 file is incomplete.": "Hindi kumpleto ang iyong 201 file.",
  "Upload now": "Mag-upload ngayon",
  "Open policies": "Buksan ang mga patakaran",
  "Open Memos & Discipline": "Buksan ang mga Memo at Disiplina",

  // Sidebar Navigation
  "Home": "Tahanan",
  "People": "Mga Tao",
  "Employees": "Mga Empleyado",
  "Organization": "Organisasyon",
  "Recruitment": "Pagre-recruit",
  "Documents": "Mga Dokumento",
  "Digital ID": "Digital na ID",
  "Time": "Oras",
  "Schedule": "Iskedyul",
  "DTR": "DTR",
  "Live GPS Map": "Live na Mapa ng GPS",
  "Overtime": "Overtime",
  "Leave": "Bakasyon / Leave",
  "Daily report": "Araw-araw na Ulat",
  "Work": "Trabaho",
  "WorkSync": "WorkSync",
  "Pay": "Sahod",
  "Payroll": "Payroll",
  "My payslips": "Aking mga Payslip",
  "Cash advance": "Cash Advance",
  "Incentives": "Mga Insentibo",
  "Talent": "Talento",
  "Performance": "Pagganap",
  "Learning": "Pagkatuto",
  "Support": "Suporta",
  "Chat": "Chat",
  "HR requests": "Mga Hiling sa HR",
  "Announcements": "Mga Anunsyo",
  "Reports": "Mga Ulat",
  "Activity analytics": "Analitika ng Aktibidad",
  "Manage": "Pamahalaan",
  "Settings": "Mga Setting",
  "Users": "Mga Gumagamit",
  "Audit log": "Tala ng Audit",

  // Language Controls
  "Translate to Tagalog": "Isalin sa Tagalog",
  "Show English": "Ipakita sa Ingles",
  "Translating…": "Nagsasalin…",
  "English": "Ingles",
  "Tagalog": "Tagalog",
  "Language": "Wika",

  // Documents Command Center
  "Documents Command Center": "Sentro ng mga Dokumento",
  "Unified repository for Company Handbook, Employment Contracts, Corporate Policies, and 201 Personnel Records.":
    "Pinag-isang imbakan para sa Handbook ng Kumpanya, mga Kontrata sa Trabaho, mga Patakaran ng Kumpanya, at mga Tala ng 201 File.",
  "Company Handbook": "Handbook ng Kumpanya",
  "Employment Contracts": "Mga Kontrata sa Trabaho",
  "Corporate Policies": "Mga Patakaran ng Kumpanya",
  "201 Files & Records": "Mga 201 File at Tala",
  "Handbook Signed": "Nilagdaan na ang Handbook",
  "Handbook Acknowledgment Pending": "Naghihintay ng Paglagda sa Handbook",
  "Signed": "Nilagdaan",
  "Pending": "Nakabinbin",
  "All signed": "Lahat ay nilagdaan",
  "Employee Acknowledgment Tracking": "Pagsubaybay sa Paglagda ng Empleyado",
  "Employee Handbook & Code of Discipline": "Handbook ng Empleyado at Kodigo ng Disiplina",
  "Interactive Official Corporate Handbook": "Interaktibong Opisyal na Handbook ng Kumpanya",
  "Acknowledge & Sign All Pages": "Kilalanin at Lagdaan ang Lahat ng Pahina",
  "Total Contracts": "Kabuuang mga Kontrata",
  "Signed & Authenticated": "Nilagdaan at Napatunayan",
  "Issued & Pending Sign": "Inilabas at Naghihintay ng Lagda",
  "Drafts": "Mga Burador",
  "Employment Agreements": "Mga Kasunduan sa Trabaho",
  "Your active and historical employment agreements.": "Ang iyong mga aktibo at nakaraang kasunduan sa trabaho.",
  "All generated and signed corporate agreements with dual-party authentication.":
    "Lahat ng ginawa at nilagdaang kasunduan ng kumpanya na may pagpapatunay ng dalawang partido.",
  "No employment contracts on file": "Walang kontrata sa trabaho na nakatala",
  "View Contract": "Tingnan ang Kontrata",
  "Generate New Employment Contract": "Gumawa ng Bagong Kontrata sa Trabaho",
  "Official Policies & Guidelines": "Mga Opisyal na Patakaran at Gabay",
  "User agreement, security regulations, code of conduct, and corporate privacy.":
    "Kasunduan ng gumagamit, mga tuntunin sa seguridad, kodigo ng asal, at pagkapribado ng kumpanya.",
  "Current": "Kasalukuyan",
  "Archived": "Naka-archive",
  "No archived policies": "Walang naka-archive na patakaran",
  "No policies yet": "Wala pang mga patakaran",
  "For reading": "Para sa pagbabasa",
  "Not signed": "Hindi pa nilagdaan",
  "Publish a policy": "Maglathala ng patakaran",
  "Whose 201 file": "Kaninong 201 file",
  "Other uploaded documents": "Iba pang na-upload na dokumento",
  "No documents yet": "Wala pang mga dokumento",
  "Upload one below.": "Mag-upload ng isa sa ibaba.",
  "Upload a document": "Mag-upload ng dokumento",
  "The personnel record every employee keeps with HR: IDs, clearances and government numbers.":
    "Ang talaan ng tauhan na iniingatan ng bawat empleyado sa HR: mga ID, clearance, at numero sa gobyerno.",
  "All required documents are uploaded.": "Lahat ng kinakailangang dokumento ay na-upload na.",
  "PDF, PNG or JPEG, up to 10 MB each. Replacing a file keeps the older version.":
    "PDF, PNG o JPEG, hanggang 10 MB bawat isa. Ang pagpapalit ng file ay nagpapanatili ng lumang bersyon.",
  "Uploaded": "Na-upload na",
  "Required": "Kinakailangan",
  "If applicable": "Kung naaangkop",
  "Uploading…": "Ina-upload…",
  "Replace": "Palitan",
  "Upload": "I-upload",
  "Open": "Buksan",
  "Archive": "I-archive",
  "Restore": "Ibalik",
  "Expired": "Paso na",
  "Expires soon": "Malapit nang mapaso",
  "Soon": "Malapit na",
  "Open file": "Buksan ang file",
  "Category": "Kategorya",
  "Title": "Pamagat",
  "Expires on (optional)": "Petsa ng pagkapaso (opsyonal)",
  "Choose…": "Pumili…",

  // 201 File Requirements & Hints
  "Resume / Curriculum Vitae": "Resume / Curriculum Vitae",
  "Latest copy": "Pinakabagong kopya",
  "Personal Data Sheet": "Personal Data Sheet",
  "Filled-out employee information sheet": "Nasagutang papel ng impormasyon ng empleyado",
  "2x2 ID Photo": "2x2 ID na Larawan",
  "White background, recent": "Puting background, bago",
  "PSA Birth Certificate": "PSA Birth Certificate",
  "PSA-issued copy": "Kopyang inilabas ng PSA",
  "Valid Government IDs": "Mga Balidong ID ng Gobyerno",
  "Two IDs, front and back, in one file": "Dalawang ID, harap at likod, sa isang file",
  "NBI Clearance": "NBI Clearance",
  "Issued within the last 6 months": "Inilabas sa loob ng nakaraang 6 na buwan",
  "Barangay Clearance": "Barangay Clearance",
  "From your current barangay": "Mula sa iyong kasalukuyang barangay",
  "SSS Number (E-1 / ID / UMID)": "Numero ng SSS (E-1 / ID / UMID)",
  "Proof of your SSS number": "Patunay ng iyong numero sa SSS",
  "PhilHealth ID / MDR": "PhilHealth ID / MDR",
  "Member Data Record or ID": "Member Data Record o ID",
  "Pag-IBIG MID Number": "Numero ng Pag-IBIG MID",
  "Member's Data Form or ID": "Member's Data Form o ID",
  "TIN (BIR Form 1902 / 1905 / TIN ID)": "TIN (BIR Form 1902 / 1905 / TIN ID)",
  "Proof of your Tax Identification Number": "Patunay ng iyong Tax Identification Number",
  "Transcript of Records / Diploma": "Transcript of Records / Diploma",
  "Highest education attained": "Pinakamataas na edukasyong natapos",
  "Medical / Pre-employment Exam": "Medikal / Pre-employment Exam",
  "Results and fit-to-work certificate": "Mga resulta at sertipiko ng fit-to-work",
  "Police Clearance": "Police Clearance",
  "If the company asks for it": "Kung hinihingi ng kumpanya",
  "Certificate of Employment (previous employer)": "Certificate of Employment (nakaraang employer)",
  "If you worked before": "Kung nagtrabaho ka na dati",
  "BIR Form 2316 (previous employer, this year)": "BIR Form 2316 (nakaraang employer, ngayong taon)",
  "If you worked elsewhere this year": "Kung nagtrabaho ka sa iba ngayong taon",
  "PSA Marriage Certificate": "PSA Marriage Certificate",
  "If married": "Kung kasal",
  "Birth Certificates of Dependents": "Mga Birth Certificate ng mga Dependent",
  "If you have dependents": "Kung may mga dependent ka",
  "PRC License / Certificates": "Lisensya sa PRC / Mga Sertipiko",
  "Licensed professions and trainings": "Mga lisensyadong propesyon at pagsasanay",
  "Signed Employment Contract": "Nilagdaang Kontrata sa Trabaho",
  "Uploaded by HR": "In-upload ng HR",

  // BookReader & Signing
  "Prev Page": "Nakaraang Pahina",
  "Next Page": "Susunod na Pahina",
  "Previous Chapter": "Nakaraang Kabanata",
  "Next Chapter": "Susunod na Kabanata",
  "Draft / Reading Mode": "Burador / Mode ng Pagbabasa",
  "Fully Signed & Authenticated": "Ganap na Nilagdaan at Napatunayan",
  "Company Authorized Representative": "Awtorisadong Kinatawan ng Kumpanya",
  "Official Corporate Seal": "Opisyal na Selyo ng Kumpanya",
  "Employee Signatory": "Lumagda na Empleyado",
  "Legally Signed": "Legal na Nilagdaan",
  "Pending Sign-off": "Naghihintay ng Paglagda",
  "Sign this document": "Lagdaan ang dokumentong ito",
  "Your full name": "Iyong buong pangalan",
  "Sign here": "Lumagda rito",
  "Clear": "Burahin",
  "Account Password": "Password ng Account",
  "Confirm & Sign Document": "Kumpirmahin at Lagdaan ang Dokumento",
  "Awaiting digital signature & password authentication": "Naghihintay ng digital na lagda at pagpapatunay ng password",
  "Signature applies to all pages upon completion": "Ang lagda ay ilalapat sa lahat ng pahina kapag natapos",
  "Password-Verified & Authenticated": "Napatunayan sa Password at Awtorisado",

  // Common Statuses & Actions
  "Active": "Aktibo",
  "On leave": "Naka-leave",
  "Suspended": "Suspendido",
  "Separated": "Umalis na",
  "Draft": "Burador",
  "Calculated": "Nakalkula",
  "Approved": "Inaprubahan",
  "Finalized": "Pinal na",
  "Issued (Awaiting Signature)": "Inilabas (Naghihintay ng Lagda)",
  "Cancelled": "Kinansela",
  "All": "Lahat",
  "Save": "I-save",
  "Cancel": "Kanselahin",
  "Submit": "Ipasa",
  "Delete": "Tanggalin",
  "Edit": "I-edit",
  "Add": "Magdagdag",
  "Search": "Maghanap",
  "Show": "Ipakita",
  "Close": "Isara",
  "Copy": "Kopyahin",
  "Copied!": "Nakopya na!",
  "Print": "I-print",
  "Back": "Bumalik",
  "View": "Tingnan",
  "Details": "Mga Detalye",
  "Actions": "Mga Aksyon",
  "Status": "Katayuan",
  "Date": "Petsa",
  "Notes": "Mga Tala",
  "Description": "Paglalarawan",
  "Loading…": "Naglo-load…",
};

const LOWER_TL: Record<string, string> = Object.fromEntries(
  Object.entries(EXACT_TL).map(([k, v]) => [k.toLowerCase(), v]),
);

/**
 * Looks up a known UI phrase in the Tagalog dictionary, preserving leading/trailing whitespace.
 */
export function lookupTagalog(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const hit = EXACT_TL[trimmed] ?? LOWER_TL[trimmed.toLowerCase()];
  if (!hit) return null;
  const lead = raw.slice(0, raw.length - raw.trimStart().length);
  const trail = raw.slice(raw.trimEnd().length);
  return `${lead}${hit}${trail}`;
}

/**
 * Returns true if a string is purely numeric, a date/time, currency, hash, URL, email, or symbol-only
 * and therefore should NOT be sent for translation.
 */
export function shouldSkipTranslation(raw: string): boolean {
  const t = raw.trim();
  if (t.length < 2) return true;
  // Must contain at least two ASCII letters to be English prose/label
  if (!/[a-zA-Z]{2,}/.test(t)) return true;
  // Pure timestamps/dates like "2026-12-10", "08:30 AM", "10:00 PM"
  if (/^\d{1,4}[-/:.]\d{1,2}(?:[-/:.]\d{1,4})?(?:\s*(?:AM|PM|am|pm))?$/.test(t)) return true;
  if (/^\d{1,2}:\d{2}(?::\d{2})?\s*(?:AM|PM|am|pm)?$/.test(t)) return true;
  // Emails, URLs, SHA-256 hashes, UUIDs
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t)) return true;
  if (/^https?:\/\/\S+$/i.test(t)) return true;
  if (/^[0-9a-f]{32,}$/i.test(t)) return true;
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(t)) return true;
  // Employee numbers or short codes like EMP-001, ID: 123
  if (/^[A-Z0-9_-]{2,16}$/.test(t) && /\d/.test(t)) return true;
  return false;
}
