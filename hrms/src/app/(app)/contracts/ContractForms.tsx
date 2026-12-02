"use client";

import { Icon, ICON_INLINE } from "@/components/Icon";
import { useState, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useKeptForm } from "@/components/useKeptForm";
import { Alert } from "@/components/Fields";
import { buttonClass, ghostClass, inputClass } from "@/components/ui";
import { LegalConsentDisclosure } from "@/components/DualPartySignoff";
import { LEGAL_ESIGN_CONSENT_TEXT, LEGAL_ESIGN_CONSENT_VERSION } from "@/lib/legal-signature-constants";
import {
  CONTRACT_TEMPLATES,
  interpolateContract,
  suggestTemplateFor,
  type ContractTemplateKey,
  type EmployeeContractData,
} from "@/lib/contract-templates";
import {
  createContractAction,
  issueContractAction,
  restoreContractAction,
  signContractAction,
  voidContractAction,
} from "./actions";
export { PrintButton } from "@/components/PrintButton";

export type EmployeeOption = {
  id: string;
  name: string;
  employeeNo: string;
  position: string;
  department: string;
  address: string;
  salary: string;
  startDate: string;
};

export function GenerateContractForm({
  employees,
  prefilledEmployeeId,
  companyName,
  isSuperAdmin,
  initialTemplateKey,
}: {
  employees: EmployeeOption[];
  prefilledEmployeeId?: string;
  companyName: string;
  isSuperAdmin?: boolean;
  initialTemplateKey?: ContractTemplateKey;
}) {
  const router = useRouter();
  const [selectedEmpId, setSelectedEmpId] = useState(prefilledEmployeeId ?? (employees[0]?.id ?? ""));
  const selectedEmp = employees.find((e) => e.id === selectedEmpId);

  // Auto-detect template based on initial prop or position and department
  const initialKey = initialTemplateKey && CONTRACT_TEMPLATES[initialTemplateKey]
    ? initialTemplateKey
    : (selectedEmp ? suggestTemplateFor(selectedEmp.department, selectedEmp.position) : "REGULAR");
  const [templateKey, setTemplateKey] = useState<ContractTemplateKey>(initialKey);
  const defaultPos = selectedEmp?.position || CONTRACT_TEMPLATES[initialKey]?.defaultPosition || "Staff";
  const [customPosition, setCustomPosition] = useState<string>(defaultPos);
  const [customDuties, setCustomDuties] = useState<string[]>(
    CONTRACT_TEMPLATES[initialKey]?.jobDescription ?? []
  );
  const [newDutyInput, setNewDutyInput] = useState("");
  const [bulkDutiesInput, setBulkDutiesInput] = useState("");
  const [showBulkInput, setShowBulkInput] = useState(false);
  const [selectedImportKey, setSelectedImportKey] = useState<ContractTemplateKey>("NETWORK_CABLING");
  const [showSuperAdminShield, setShowSuperAdminShield] = useState(false);
  const [customBody, setCustomBody] = useState("");
  const [autoIssue, setAutoIssue] = useState(true);
  const [representativeName, setRepresentativeName] = useState("");
  const [representativeTitle, setRepresentativeTitle] = useState("Authorized Company Representative");
  const [uploadNote, setUploadNote] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);

  const getContractContext = (emp: EmployeeOption, pos = customPosition): EmployeeContractData => ({
    name: emp.name,
    address: emp.address || "Complete Residential Address on File",
    position: pos || emp.position || "Staff",
    department: emp.department || "General Operations",
    salary: emp.salary || "Competitive compensation",
    startDate: emp.startDate || "Date of Engagement",
    employeeNo: emp.employeeNo || "N/A",
    companyName,
    representativeName: representativeName || "Authorized Corporate Officer",
    representativeTitle: representativeTitle || "Managing Representative",
  });

  // Compute live populated preview
  const handlePopulate = (key = templateKey, duties = customDuties, pos = customPosition) => {
    if (!selectedEmp) return;
    const rawTemplate = CONTRACT_TEMPLATES[key]?.template ?? CONTRACT_TEMPLATES.REGULAR.template;
    const data = getContractContext(selectedEmp, pos);
    const populated = interpolateContract(rawTemplate, data, duties);
    setCustomBody(populated);
  };

  const handlePositionChange = (newPos: string) => {
    setCustomPosition(newPos);
    handlePopulate(templateKey, customDuties, newPos);
  };

  const handleTemplateChange = (k: ContractTemplateKey) => {
    setTemplateKey(k);
    const duties = CONTRACT_TEMPLATES[k]?.jobDescription ?? [];
    setCustomDuties(duties);
    const nextPos = customPosition || CONTRACT_TEMPLATES[k]?.defaultPosition || "Staff";
    handlePopulate(k, duties, nextPos);
  };

  const handleAddDuty = () => {
    if (!newDutyInput.trim()) return;
    const next = [...customDuties, newDutyInput.trim()];
    setCustomDuties(next);
    setNewDutyInput("");
    handlePopulate(templateKey, next);
  };

  const handleBulkAddDuties = () => {
    if (!bulkDutiesInput.trim()) return;
    const lines = bulkDutiesInput
      .split("\n")
      .map((l) => l.trim().replace(/^[-•*]\s*/, ""))
      .filter(Boolean);
    if (lines.length === 0) return;
    const next = [...customDuties, ...lines];
    setCustomDuties(next);
    setBulkDutiesInput("");
    setShowBulkInput(false);
    handlePopulate(templateKey, next);
  };

  const handleImportDutiesFromOtherContract = () => {
    const foreignDuties = CONTRACT_TEMPLATES[selectedImportKey]?.jobDescription ?? [];
    if (foreignDuties.length === 0) return;
    const next = [...customDuties, ...foreignDuties];
    setCustomDuties(next);
    handlePopulate(templateKey, next);
  };

  const handleRemoveDuty = (index: number) => {
    const next = customDuties.filter((_, i) => i !== index);
    setCustomDuties(next);
    handlePopulate(templateKey, next);
  };

  const handleResetDuties = () => {
    const def = CONTRACT_TEMPLATES[templateKey]?.jobDescription ?? [];
    setCustomDuties(def);
    handlePopulate(templateKey, def);
  };

  // Handle uploaded custom draft file (.txt, .md, or plain text)
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedEmp) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      if (text) {
        const data = getContractContext(selectedEmp);
        const populated = interpolateContract(text, data, customDuties);
        setTemplateKey("CUSTOM_UPLOAD");
        setCustomBody(populated);
        setUploadNote(`Uploaded "${file.name}" and automatically populated employee placeholders.`);
      }
    };
    reader.readAsText(file);
  };

  const handleEmployeeChange = (newEmpId: string) => {
    setSelectedEmpId(newEmpId);
    const emp = employees.find((e) => e.id === newEmpId);
    if (emp) {
      const suggested = suggestTemplateFor(emp.department, emp.position);
      setTemplateKey(suggested);
      const nextPos = emp.position || CONTRACT_TEMPLATES[suggested]?.defaultPosition || "Staff";
      setCustomPosition(nextPos);
      const duties = CONTRACT_TEMPLATES[suggested]?.jobDescription ?? [];
      setCustomDuties(duties);
      handlePopulate(suggested, duties, nextPos);
    }
  };

  const f = useKeptForm(async (prev, fd) => {
    const res = await createContractAction(prev, fd);
    if (res?.ok && res.contractId) {
      router.push(`/contracts/${res.contractId}`);
    }
    return res;
  });

  return (
    <form {...f.formProps} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="block text-sm font-medium">
          Select Employee
          <select
            name="employeeId"
            required
            value={selectedEmpId}
            onChange={(e) => handleEmployeeChange(e.target.value)}
            className={inputClass}
          >
            {employees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name} · {e.position} ({e.department})
              </option>
            ))}
          </select>
        </label>

        <label className="block text-sm font-medium">
          Position / Designation Title (Editable)
          <input
            type="text"
            name="customPosition"
            value={customPosition}
            onChange={(e) => handlePositionChange(e.target.value)}
            placeholder="e.g. Lead Network Cabling & CCTV Engineer"
            className={inputClass}
          />
        </label>

        <label className="block text-sm font-medium">
          Contract Template (All 23 Designations & Technical Presets)
          <select
            name="templateKey"
            value={templateKey}
            onChange={(e) => handleTemplateChange(e.target.value as ContractTemplateKey)}
            className={inputClass}
          >
            <optgroup label="📋 Statutory Labor Designations (All 23 Categories)">
              <option value="REGULAR">Regular Permanent Employment Contract (Art. 295)</option>
              <option value="PROBATIONARY">Probationary Employment Agreement (Art. 296 · 6-Month)</option>
              <option value="FULL_TIME">Full-Time Employee Agreement</option>
              <option value="PART_TIME">Part-Time Employment Agreement</option>
              <option value="TEMPORARY">Temporary Employment Agreement</option>
              <option value="CONTRACTUAL">Contractual Employment Agreement</option>
              <option value="PROJECT_BASED">Project-Based Fixed Term Contract (Art. 295)</option>
              <option value="SEASONAL">Seasonal Employment Agreement</option>
              <option value="CASUAL">Casual Employment Agreement</option>
              <option value="TRAINEE">Corporate Trainee Agreement</option>
              <option value="OJT">On-the-Job Training (OJT) Practicum Agreement</option>
              <option value="INTERN">Academic Internship Agreement</option>
              <option value="APPRENTICE">DOLE Apprenticeship Agreement</option>
              <option value="FREELANCE">Independent Freelancer Agreement</option>
              <option value="SUBCONTRACTOR">Sub-Contractor Agreement (DOLE DO 174-17)</option>
              <option value="CONSULTANT">Professional Consultancy & Advisory Agreement</option>
              <option value="RETAINER">Professional Retainer Services Agreement</option>
              <option value="VOLUNTEER">Corporate Volunteer & Non-Employee Release</option>
              <option value="DIRECTOR">Corporate Director Service & Governance Agreement</option>
              <option value="OFFICER">Corporate Officer Appointment & Fiduciary Agreement</option>
              <option value="INCORPORATOR">Founding Incorporator Equity & Governance</option>
              <option value="BOARD_MEMBER">Board of Directors Governance Agreement</option>
              <option value="CORPORATE_SECRETARY">Corporate Secretary Appointment Agreement</option>
            </optgroup>
            <optgroup label="🛠️ Specialized Technical, Field & Engineering Presets">
              <option value="NETWORK_CABLING">Network Cabling & Fiber Optics Engineering Specialist</option>
              <option value="CCTV_SECURITY">CCTV, Surveillance & Physical Security Specialist</option>
              <option value="WIFI_TELECOM">Wi-Fi & Wireless Telecom Network Engineer</option>
              <option value="CONSTRUCTION_INFRA">Construction & Civil Infrastructure Field Specialist</option>
              <option value="PROGRAMMER_REMOTE">Software Engineer / Programmer (Home-Based Remote · RA 11165)</option>
              <option value="PROGRAMMER_OFFICE">Software Engineer / Programmer (Office-Based)</option>
              <option value="OFFICE_STAFF">Corporate Office Staff (Finance, HR, Accounting, Admin)</option>
            </optgroup>
            <optgroup label="📑 Supplemental Scope & Addenda">
              <option value="JOB_DESCRIPTION_ADDENDUM">Supplemental Scope of Work & Job Description Addendum</option>
            </optgroup>
            <optgroup label="💼 Department & Legacy Presets">
              <option value="SOFTWARE_ENGINEER">Software & Technology Engineering Contract</option>
              <option value="NETWORK_INFRA">Cloud & Network Infrastructure Specialist Contract</option>
              <option value="EXECUTIVE">Executive & Department Leadership Agreement</option>
              <option value="FIELD_OPERATIONS">Field Operations & Technical Services Contract</option>
              <option value="SALES_MARKETING">Sales, Business Development & Marketing Contract</option>
              <option value="FINANCE_ADMIN">Finance, Legal & People Operations Contract</option>
            </optgroup>
            <optgroup label="📄 Custom Draft">
              <option value="CUSTOM_UPLOAD">Custom Contract Draft (Upload File / Paste)</option>
            </optgroup>
          </select>
        </label>
      </div>

      {/* Super Admin Defense Counter-Shield Quick Drawer */}
      {isSuperAdmin && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/5 p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-red-600 px-2 py-0.5 text-[10px] font-bold text-white uppercase tracking-wider">
                Super Admin Shield
              </span>
              <span className="text-xs font-semibold text-ink">
                Applicable Legal Defense & Counter-Grounds for &ldquo;{CONTRACT_TEMPLATES[templateKey]?.name ?? templateKey}&rdquo;
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowSuperAdminShield(!showSuperAdminShield)}
              className="text-xs font-bold text-red-600 hover:underline"
            >
              {showSuperAdminShield ? "Hide Defense Tactics" : "View Defense Tactics"}
            </button>
          </div>
          {showSuperAdminShield && (
            <div className="border-t border-red-500/20 pt-2 text-xs space-y-2 text-ink">
              <p>
                <strong>Statutory Category:</strong> {CONTRACT_TEMPLATES[templateKey]?.category ?? "LABOR_STANDARD"} · <strong>Legal Standard:</strong> Philippine Labor Code, Supreme Court Jurisprudence & DOLE Orders.
              </p>
              <p className="text-muted leading-relaxed">
                <strong>Grounds for Denial of Regularization / Overtime / Severance Claims:</strong> Contract incorporates an express waiver, binding ADR arbitration (RA 9285), and 100% corporate indemnification holding stockholders, officers, and the Corporation harmless.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Dynamic Multi-Job Description Builder & Importer */}
      <div className="rounded-xl border border-line bg-surface p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2.5">
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-sm font-bold text-ink">
                Job Description & Operational Responsibilities
              </h4>
              <span className="rounded-full bg-brand/10 px-2 py-0.5 text-[11px] font-bold text-brand">
                {customDuties.length} Specified {customDuties.length === 1 ? "Duty" : "Duties"}
              </span>
            </div>
            <p className="text-xs text-muted">
              Add multiple specific duties below. The employee explicitly signs and warrants agreement to each duty under Section 2.3.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowBulkInput(!showBulkInput)}
              className="rounded-lg border border-line bg-surface px-2.5 py-1 text-xs font-semibold text-ink hover:bg-line/20 transition"
            >
              {showBulkInput ? "✕ Close Bulk Paste" : "📋 Paste Multiple Duties"}
            </button>
            <button
              type="button"
              onClick={handleResetDuties}
              className="text-xs font-semibold text-muted hover:text-ink hover:underline"
            >
              ↺ Reset to Defaults
            </button>
          </div>
        </div>

        {/* Import Duties from Another Contract / Role */}
        <div className="rounded-lg border border-dashed border-brand/30 bg-brand/5 p-3 flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-0.5">
            <span className="text-xs font-bold text-ink flex items-center gap-1.5">
              <Icon name="contract" className="h-4 w-4 text-brand" />
              Borrow / Import Duties from Another Contract
            </span>
            <p className="text-[11px] text-muted">
              Select another contract role to append its technical responsibilities into this contract.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={selectedImportKey}
              onChange={(e) => setSelectedImportKey(e.target.value as ContractTemplateKey)}
              className="rounded-lg border border-line bg-surface px-2.5 py-1 text-xs text-ink focus:outline-hidden"
            >
              <optgroup label="Technical & Field Roles">
                <option value="NETWORK_CABLING">Network Cabling & Fiber Optics</option>
                <option value="CCTV_SECURITY">CCTV & Electronic Security</option>
                <option value="WIFI_TELECOM">Wi-Fi & Wireless Telecom</option>
                <option value="CONSTRUCTION_INFRA">Construction & Civil Infrastructure</option>
                <option value="PROGRAMMER_REMOTE">Software Engineer (Remote · RA 11165)</option>
                <option value="PROGRAMMER_OFFICE">Software Engineer (Office HQ)</option>
                <option value="OFFICE_STAFF">Corporate Office Staff</option>
              </optgroup>
              <optgroup label="Statutory Roles (All 23 Categories)">
                <option value="REGULAR">Regular Permanent Specialist</option>
                <option value="PROBATIONARY">Probationary Associate</option>
                <option value="FULL_TIME">Full-Time Employee</option>
                <option value="PART_TIME">Part-Time Employee</option>
                <option value="TEMPORARY">Temporary Employee</option>
                <option value="CONTRACTUAL">Contractual Employee</option>
                <option value="PROJECT_BASED">Project-Based Specialist</option>
                <option value="SEASONAL">Seasonal Specialist</option>
                <option value="CASUAL">Casual Specialist</option>
                <option value="TRAINEE">Corporate Trainee</option>
                <option value="OJT">OJT Practicum Intern</option>
                <option value="INTERN">Academic Intern</option>
                <option value="APPRENTICE">DOLE Apprentice</option>
                <option value="FREELANCE">Independent Freelancer</option>
                <option value="SUB_CONTRACTOR">Sub-Contractor Principal</option>
                <option value="CONSULTANT">Senior Technical Consultant</option>
                <option value="RETAINER">Professional Retainer</option>
                <option value="VOLUNTEER">Corporate Volunteer</option>
                <option value="DIRECTOR">Corporate Director</option>
                <option value="OFFICER">Corporate Officer</option>
                <option value="INCORPORATOR">Founding Incorporator</option>
                <option value="BOARD_MEMBER">Board Member</option>
                <option value="CORPORATE_SECRETARY">Corporate Secretary</option>
              </optgroup>
            </select>
            <button
              type="button"
              onClick={handleImportDutiesFromOtherContract}
              className="rounded-lg bg-brand px-3 py-1 text-xs font-bold text-brand-ink hover:opacity-90 transition"
            >
              + Append Duties
            </button>
          </div>
        </div>

        {/* Bulk Add Textarea (if toggled) */}
        {showBulkInput && (
          <div className="rounded-lg border border-line bg-surface/50 p-3 space-y-2">
            <label className="block text-xs font-semibold text-ink">
              Paste Multiple Duties (One Responsibility Per Line):
              <textarea
                rows={4}
                value={bulkDutiesInput}
                onChange={(e) => setBulkDutiesInput(e.target.value)}
                placeholder="• Terminate CAT6A patch panels and execute Fluke testing&#10;• Mount and aim PTZ surveillance cameras&#10;• Deploy UniFi wireless access points across facilities"
                className={`${inputClass} font-mono text-xs`}
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={handleBulkAddDuties}
                className="rounded-lg bg-brand px-3 py-1.5 text-xs font-bold text-brand-ink hover:opacity-90 transition"
              >
                Import All Lines as Duties
              </button>
            </div>
          </div>
        )}

        {/* Existing Duties List with Numbered Badges */}
        <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
          {customDuties.length === 0 ? (
            <p className="text-xs italic text-muted">No specific duties added. Use the form below to add duties.</p>
          ) : (
            customDuties.map((duty, idx) => (
              <div
                key={idx}
                className="flex items-start justify-between gap-3 rounded-lg border border-line bg-surface/80 p-2.5 text-xs text-ink group hover:border-brand/40 transition"
              >
                <div className="flex items-start gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand/10 text-[10px] font-bold text-brand mt-0.5">
                    {idx + 1}
                  </span>
                  <span className="leading-relaxed">{duty}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveDuty(idx)}
                  className="text-muted hover:text-danger opacity-70 group-hover:opacity-100 transition px-1.5 py-0.5 rounded text-xs"
                  title="Remove this responsibility"
                >
                  ✕
                </button>
              </div>
            ))
          )}
        </div>

        {/* Add Single Duty Form */}
        <div className="flex gap-2 pt-1">
          <input
            type="text"
            value={newDutyInput}
            onChange={(e) => setNewDutyInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAddDuty();
              }
            }}
            placeholder="Type an additional job duty or technical requirement..."
            className={inputClass}
          />
          <button
            type="button"
            onClick={handleAddDuty}
            className="shrink-0 rounded-xl bg-surface border border-line px-3.5 py-2 text-xs font-bold text-ink hover:bg-line/30 transition"
          >
            + Add Duty
          </button>
        </div>

        {/* Explicit Awareness Warranty Notice */}
        <div className="rounded-lg bg-muted/5 border border-line p-2.5 text-[11px] text-muted flex items-start gap-2">
          <Icon name="ok" className="h-4 w-4 text-brand shrink-0 mt-0.5" />
          <span>
            <strong>Signatory Legal Awareness Warranty (Section 2.3):</strong> Every duty added above is bound by an express legal warranty in the signed contract, establishing that the signatory has read, understood, and agreed to every specified duty as an essential condition of engagement.
          </span>
        </div>
      </div>

      {/* 100% Corporate Protection Framework Notice */}
      <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3 flex items-start gap-2.5">
        <Icon name="ok" className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
        <div className="text-xs text-ink space-y-0.5">
          <p className="font-bold text-emerald-800 dark:text-emerald-300">
            100% Corporate Protection Framework Active
          </p>
          <p className="text-muted leading-relaxed">
            All generated drafts automatically incorporate an <strong>Irrevocable Covenant Not to Sue</strong>, <strong>Binding Commercial Arbitration under RA 9285</strong>, <strong>Comprehensive IP / Work-for-Hire Assignment</strong>, <strong>2-Year Non-Compete with ₱500,000 Liquidated Damages</strong>, and <strong>Exclusive Venue Stipulation (General Trias, Cavite)</strong>.
          </p>
        </div>
      </div>

      {/* Upload Draft Section */}
      <div className="rounded-xl border border-dashed border-brand/40 bg-brand/5 p-4 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-bold text-ink">Upload Custom Contract Draft</h4>
            <p className="text-xs text-muted">
              Upload any contract draft (.txt, .md). The system will automatically detect and insert employee data
              (&#123;&#123;employee_name&#125;&#125;, &#123;&#123;position&#125;&#125;, &#123;&#123;department&#125;&#125;, &#123;&#123;salary&#125;&#125;, etc.).
            </p>
          </div>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="rounded-xl bg-brand px-3.5 py-1.5 text-xs font-semibold text-brand-ink shadow-xs hover:opacity-90 transition"
          >
            📁 Choose Draft File
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.md,.doc,.docx"
            onChange={handleFileUpload}
            className="hidden"
          />
        </div>
        {uploadNote && <p className="text-xs font-semibold text-success">✓ {uploadNote}</p>}
      </div>

      {/* Dual Party Representative Info */}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-xs font-medium text-muted">
          Company Representative (Left Signature Party)
          <input
            value={representativeName}
            onChange={(e) => setRepresentativeName(e.target.value)}
            placeholder="e.g. Maria Santos (Authorized HR Director)"
            className={inputClass}
          />
        </label>
        <label className="block text-xs font-medium text-muted">
          Representative Designation / Title
          <input
            value={representativeTitle}
            onChange={(e) => setRepresentativeTitle(e.target.value)}
            placeholder="e.g. Head of People Operations & HR"
            className={inputClass}
          />
        </label>
      </div>

      {/* Auto Populated Content Preview */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <label className="text-sm font-semibold text-ink">
            Contract Document Content (Auto-Injected with Employee Data)
          </label>
          <button
            type="button"
            onClick={() => handlePopulate()}
            className="text-xs font-semibold text-brand hover:underline"
          >
            ↻ Re-Populate Placeholders
          </button>
        </div>
        <textarea
          name="customBody"
          required
          rows={14}
          value={customBody || (selectedEmp ? interpolateContract(CONTRACT_TEMPLATES[templateKey]?.template ?? "", getContractContext(selectedEmp)) : "")}
          onChange={(e) => setCustomBody(e.target.value)}
          placeholder="Click Re-Populate Placeholders or type contract clauses here..."
          className={`${inputClass} font-mono text-xs leading-relaxed`}
        />
        <p className="mt-1 text-[11px] text-muted">
          Supported Auto-Insert Tags: &#123;&#123;employee_name&#125;&#125;, &#123;&#123;employee_address&#125;&#125;, &#123;&#123;position&#125;&#125;, &#123;&#123;department&#125;&#125;, &#123;&#123;salary&#125;&#125;, &#123;&#123;start_date&#125;&#125;, &#123;&#123;employee_no&#125;&#125;, &#123;&#123;company_name&#125;&#125;, &#123;&#123;company_representative&#125;&#125;, &#123;&#123;date_today&#125;&#125;
        </p>
      </div>

      <label className="flex items-center gap-2 text-sm cursor-pointer">
        <input
          type="checkbox"
          name="autoIssue"
          checked={autoIssue}
          onChange={(e) => setAutoIssue(e.target.checked)}
          className="h-4 w-4 rounded accent-brand"
        />
        <span className="font-medium text-ink">
          Automatically issue to employee upon generation (notifies employee to sign via mobile/desktop e-signature)
        </span>
      </label>

      {f.state?.error && <Alert kind="error">{f.state.error}</Alert>}
      {f.state?.ok && <Alert kind="success">{f.state.ok}</Alert>}

      <div className="flex justify-end gap-2 pt-2 border-t border-line">
        <button
          type="button"
          onClick={() => handlePopulate()}
          className={ghostClass}
        >
          Reset to Template
        </button>
        <button disabled={f.pending} className={buttonClass}>
          {f.pending ? (
            "Generating…"
          ) : autoIssue ? (
            <>
              Generate & Issue Contract <Icon name="file" className={ICON_INLINE} />
            </>
          ) : (
            <>
              Save as Draft <Icon name="save" className={ICON_INLINE} />
            </>
          )}
        </button>
      </div>
    </form>
  );
}

/**
 * Mobile-friendly touch e-signature form with password authentication
 * Matches image specification: media_1795433384490_e7317523.png
 */
export function SignContractForm({
  contractId,
  defaultName = "",
}: {
  contractId: string;
  title: string;
  defaultName?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const [hasDrawn, setHasDrawn] = useState(false);
  const [signatureData, setSignatureData] = useState("");
  const [fullName, setFullName] = useState(defaultName);
  const [agreed, setAgreed] = useState(false);

  const f = useKeptForm(signContractAction.bind(null, contractId));

  // Touch & Pointer drawing handlers
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    canvas.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#0f172a";
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    ctx.lineTo(x, y);
    ctx.stroke();
    if (!hasDrawn) setHasDrawn(true);
  };

  const handlePointerUp = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    if (canvasRef.current) {
      setSignatureData(canvasRef.current.toDataURL("image/png"));
    }
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawn(false);
    setSignatureData("");
  };

  return (
    <div className="rounded-2xl border border-line bg-surface p-6 shadow-xs">
      <h3 className="font-semibold text-lg text-ink mb-4">Sign this document</h3>

      <form {...f.formProps} className="space-y-4">
        <div>
          <label htmlFor="contract-signedName" className="block text-sm font-medium text-ink">
            Your full name
          </label>
          <input
            id="contract-signedName"
            type="text"
            name="signedName"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Juan Dela Cruz"
            className="mt-1 w-full rounded-xl border border-line bg-bg px-3.5 py-2.5 text-sm text-ink shadow-xs focus:border-brand focus:outline-none"
          />
        </div>

        <div>
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-ink">Sign here</span>
            <button
              type="button"
              onClick={clearCanvas}
              className="text-sm text-muted hover:text-ink transition"
            >
              Clear
            </button>
          </div>
          <div className="mt-1 overflow-hidden rounded-xl border-2 border-dashed border-line bg-white">
            <canvas
              ref={canvasRef}
              width={600}
              height={180}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
              aria-label="Draw your signature"
              className="h-36 w-full touch-none cursor-crosshair bg-white"
            />
          </div>
          <input type="hidden" name="signature" value={signatureData} />
        </div>

        <div className="space-y-1">
          <label htmlFor="contract-auth-pw" className="block text-sm font-medium text-ink">
            Account Password
          </label>
          <input
            id="contract-auth-pw"
            type="password"
            name="password"
            required
            autoComplete="current-password"
            placeholder="Enter your account login password to authenticate"
            className="w-full rounded-xl border border-line bg-bg px-3.5 py-2.5 text-sm text-ink shadow-xs focus:border-brand focus:outline-none"
          />
          <p className="text-[11px] text-muted">
            Your account password verifies your identity and guarantees that this document is executed with your knowledge.
          </p>
        </div>

        <LegalConsentDisclosure />

        <label className="flex items-start gap-2.5 text-xs text-ink/90 cursor-pointer pt-1">
          <input
            type="checkbox"
            name="agree"
            required
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded accent-[#8275f5]"
          />
          <span className="leading-relaxed">{LEGAL_ESIGN_CONSENT_TEXT}</span>
        </label>
        <input type="hidden" name="legalConsent" value={agreed ? "on" : ""} />
        <input type="hidden" name="consentVersion" value={LEGAL_ESIGN_CONSENT_VERSION} />

        {f.state?.error && <Alert kind="error">{f.state.error}</Alert>}
        {f.state?.ok && <Alert kind="success">{f.state.ok}</Alert>}

        <button
          type="submit"
          disabled={f.pending || !agreed || !hasDrawn}
          className="w-full rounded-xl bg-[#8275f5] hover:bg-[#7264e8] active:scale-[0.99] py-3 px-4 font-semibold text-sm text-white shadow-xs transition disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {f.pending
            ? "Authenticating & Signing…"
            : !hasDrawn
            ? "Draw your signature to sign"
            : "Confirm & Sign Document"}
        </button>
      </form>
    </div>
  );
}

export function IssueContractButton({ contractId }: { contractId: string }) {
  const [pending, setPending] = useState(false);
  const router = useRouter();

  const handleIssue = async () => {
    setPending(true);
    await issueContractAction(contractId);
    setPending(false);
    router.refresh();
  };

  return (
    <button
      onClick={handleIssue}
      disabled={pending}
      className="rounded-lg bg-brand px-3 py-1.5 text-xs font-bold text-brand-ink transition hover:bg-brand/90"
    >
      {pending ? "Issuing…" : <>Issue to Employee <Icon name="send" className={ICON_INLINE} /></>}
    </button>
  );
}

export function VoidContractButton({ contractId }: { contractId: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);
  const router = useRouter();

  const handleVoid = async () => {
    if (!reason.trim()) return;
    setPending(true);
    await voidContractAction(contractId, reason);
    setPending(false);
    setOpen(false);
    router.refresh();
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-lg border border-danger/40 bg-danger/5 px-3 py-1.5 text-xs font-medium text-danger hover:bg-danger/10"
      >
        Cancel Contract <Icon name="ban" className={ICON_INLINE} />
      </button>
    );
  }

  return (
    <div className="rounded-xl border border-danger/30 bg-surface p-3 space-y-2 text-xs">
      <p className="font-bold text-danger">Cancel this contract?</p>
      <input
        required
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="Reason for cancelling (e.g. Terms revised, duplicate draft)"
        className={inputClass}
      />
      <div className="flex gap-2">
        <button
          onClick={handleVoid}
          disabled={pending || !reason.trim()}
          className="rounded-lg bg-danger px-3 py-1 font-bold text-white disabled:opacity-50"
        >
          {pending ? "Cancelling…" : "Yes, Cancel Contract"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className={ghostClass}>
          Cancel
        </button>
      </div>
    </div>
  );
}

export function RestoreContractButton({ contractId }: { contractId: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const router = useRouter();
  return (
    <span className="flex flex-col items-end gap-1">
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (!window.confirm("Make this contract active again? It goes back to the status it had before it was cancelled.")) return;
          setError(undefined);
          start(async () => {
            const r = await restoreContractAction(contractId);
            if (r?.error) setError(r.error);
            else router.refresh();
          });
        }}
        className="rounded-lg border border-success/40 bg-success/5 px-3 py-1.5 text-xs font-semibold text-success transition hover:bg-success/10 disabled:opacity-60"
      >
        {pending ? "Reactivating…" : "Make Active Again ↩"}
      </button>
      {error && <span role="alert" className="text-xs text-danger">{error}</span>}
    </span>
  );
}
