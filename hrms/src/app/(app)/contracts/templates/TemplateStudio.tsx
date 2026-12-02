"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { Icon, ICON_INLINE } from "@/components/Icon";
import { Badge, buttonClass } from "@/components/ui";
import {
  CONTRACT_TEMPLATES,
  interpolateContract,
  type ContractTemplateKey,
  type EmployeeContractData,
} from "@/lib/contract-templates";
import { LEGAL_DEFENSE_SHIELD } from "@/lib/ph/legal-counter-shield";

const SAMPLE_EMPLOYEE_DATA: EmployeeContractData = {
  name: "Engr. Juan Dela Cruz, REE",
  address: "Block 14 Lot 8, Governor's Drive, Lancaster City, General Trias, Cavite 4107",
  position: "Senior Infrastructure & Field Systems Specialist",
  department: "Field Engineering & Telecommunications",
  salary: "₱55,000.00 (Fifty-Five Thousand Pesos, Philippine Currency)",
  startDate: "December 1, 2026",
  employeeNo: "QC-2026-0881",
  companyName: "Quantum Cloud Corporation",
  representativeName: "Atty. Roberto C. Mendoza",
  representativeTitle: "Vice President & General Counsel",
};

const CATEGORY_NAMES: Record<string, string> = {
  ALL: "All Templates",
  EMPLOYMENT: "Core Labor Designations",
  SPECIALIZED_FIELD: "Field & Engineering Presets",
  GOVERNANCE: "Corporate Governance & Officers",
  SUBCONTRACTING: "Subcontracting & Freelance",
  PRACTICUM_TRAINING: "Practicum & Trainees",
};

export function TemplateStudio({ isSuperAdmin }: { isSuperAdmin: boolean }) {
  const [selectedKey, setSelectedKey] = useState<ContractTemplateKey>("REGULAR");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<"RAW" | "POPULATED">("POPULATED");
  const [copied, setCopied] = useState(false);

  const activeTemplate = CONTRACT_TEMPLATES[selectedKey] ?? CONTRACT_TEMPLATES.REGULAR;
  const [studioPosition, setStudioPosition] = useState<string>(activeTemplate.defaultPosition);
  const [studioDuties, setStudioDuties] = useState<string[]>(activeTemplate.jobDescription);
  const [newStudioDuty, setNewStudioDuty] = useState("");
  const [importKey, setImportKey] = useState<ContractTemplateKey>("NETWORK_CABLING");
  const [showBulkAdd, setShowBulkAdd] = useState(false);
  const [bulkInput, setBulkInput] = useState("");

  // When selected template changes, update studio duties and position
  const handleSelectTemplate = (key: ContractTemplateKey) => {
    setSelectedKey(key);
    const def = CONTRACT_TEMPLATES[key] ?? CONTRACT_TEMPLATES.REGULAR;
    setStudioPosition(def.defaultPosition);
    setStudioDuties(def.jobDescription);
  };

  const handleAddStudioDuty = () => {
    if (!newStudioDuty.trim()) return;
    setStudioDuties((prev) => [...prev, newStudioDuty.trim()]);
    setNewStudioDuty("");
  };

  const handleRemoveStudioDuty = (idx: number) => {
    setStudioDuties((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleResetStudioDuties = () => {
    setStudioDuties(activeTemplate.jobDescription);
    setStudioPosition(activeTemplate.defaultPosition);
  };

  const handleImportDuties = () => {
    const foreign = CONTRACT_TEMPLATES[importKey]?.jobDescription ?? [];
    if (foreign.length === 0) return;
    setStudioDuties((prev) => [...prev, ...foreign]);
  };

  const handleBulkAddDuties = () => {
    if (!bulkInput.trim()) return;
    const lines = bulkInput
      .split("\n")
      .map((l) => l.trim().replace(/^[-•*]\s*/, ""))
      .filter(Boolean);
    if (lines.length === 0) return;
    setStudioDuties((prev) => [...prev, ...lines]);
    setBulkInput("");
    setShowBulkAdd(false);
  };

  // Template list filtering
  const templateList = useMemo(() => {
    return Object.entries(CONTRACT_TEMPLATES).map(([key, def]) => ({
      key: key as ContractTemplateKey,
      ...def,
    }));
  }, []);

  const filteredTemplates = useMemo(() => {
    return templateList.filter((t) => {
      const matchesCat = categoryFilter === "ALL" || t.category === categoryFilter;
      const q = searchQuery.toLowerCase().trim();
      if (!q) return matchesCat;
      const matchesQuery =
        t.name.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.defaultPosition.toLowerCase().includes(q) ||
        t.defaultDepartment.toLowerCase().includes(q) ||
        t.key.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [templateList, categoryFilter, searchQuery]);

  // Formatted displayed contract body
  const displayedBody = useMemo(() => {
    if (viewMode === "POPULATED") {
      const data: EmployeeContractData = {
        ...SAMPLE_EMPLOYEE_DATA,
        position: studioPosition || activeTemplate.defaultPosition,
        department: activeTemplate.defaultDepartment,
      };
      return interpolateContract(activeTemplate.template, data, studioDuties);
    }
    return activeTemplate.template;
  }, [activeTemplate, viewMode, studioPosition, studioDuties]);

  const handleCopy = () => {
    navigator.clipboard.writeText(displayedBody);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handlePrint = () => {
    window.print();
  };

  // Find relevant legal shield topic
  const relevantShield = useMemo(() => {
    if (!isSuperAdmin) return null;
    const cat = activeTemplate.category;
    if (cat === "SUBCONTRACTING") {
      return LEGAL_DEFENSE_SHIELD.find((s) => s.id === "dole-do-174-contracting");
    }
    if (selectedKey === "PROBATIONARY") {
      return LEGAL_DEFENSE_SHIELD.find((s) => s.id === "art-296-probationary-standards");
    }
    if (selectedKey === "PROGRAMMER_REMOTE") {
      return LEGAL_DEFENSE_SHIELD.find((s) => s.id === "ra-11165-telecommuting");
    }
    if (selectedKey === "DIRECTOR" || selectedKey === "OFFICER") {
      return LEGAL_DEFENSE_SHIELD.find((s) => s.id === "art-82-coverage-exemption");
    }
    return LEGAL_DEFENSE_SHIELD.find((s) => s.id === "art-297-due-process-two-notice");
  }, [activeTemplate, selectedKey, isSuperAdmin]);

  return (
    <div className="space-y-4">
      {/* Navigation & Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Link href="/contracts" className="text-xs font-semibold text-muted hover:text-ink">
              ← Contracts Dashboard
            </Link>
            <span className="text-xs text-muted">/</span>
            <span className="text-xs font-bold text-ink">Contract Template Studio & Legal Inspector</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-ink mt-1">
            Enterprise Contract Template Studio
          </h1>
          <p className="text-xs text-muted max-w-3xl">
            Inspect, read, verify, and copy all 30+ Philippine Labor Code contracts, technical infrastructure agreements, and corporate governance covenants. Every template incorporates 100% corporate protection, binding arbitration (R.A. 9285), and covenants not to sue.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/contracts"
            className="rounded-xl border border-line bg-surface px-3.5 py-2 text-xs font-semibold text-ink shadow-xs hover:bg-line/30 transition flex items-center gap-1.5"
          >
            <Icon name="sign" className={ICON_INLINE} /> Issue to Employee
          </Link>
          <button
            type="button"
            onClick={handleCopy}
            className="rounded-xl bg-brand px-4 py-2 text-xs font-bold text-brand-ink shadow-xs hover:opacity-90 transition flex items-center gap-1.5"
          >
            {copied ? "✓ Copied to Clipboard!" : "📋 Copy Full Contract"}
          </button>
        </div>
      </div>

      {/* Main Studio Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Column: Template Navigator (4 cols) */}
        <div className="lg:col-span-4 space-y-3">
          {/* Search Input */}
          <div className="relative">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search 30+ templates by role, title, code..."
              className="w-full rounded-xl border border-line bg-surface px-3.5 py-2 text-xs text-ink placeholder:text-muted focus:border-brand focus:outline-hidden"
            />
          </div>

          {/* Category Filter Pills */}
          <div className="flex flex-wrap gap-1">
            {Object.entries(CATEGORY_NAMES).map(([catKey, label]) => {
              const isSelected = categoryFilter === catKey;
              return (
                <button
                  key={catKey}
                  type="button"
                  onClick={() => setCategoryFilter(catKey)}
                  className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                    isSelected
                      ? "bg-brand text-brand-ink shadow-2xs"
                      : "bg-surface border border-line text-muted hover:text-ink hover:bg-line/20"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {/* Scrollable Templates List */}
          <div className="rounded-2xl border border-line bg-surface divide-y divide-line max-h-[calc(100vh-280px)] overflow-y-auto shadow-2xs">
            {filteredTemplates.length === 0 ? (
              <div className="p-6 text-center text-xs text-muted">
                No contract templates match your search query.
              </div>
            ) : (
              filteredTemplates.map((item) => {
                const isActive = item.key === selectedKey;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handleSelectTemplate(item.key)}
                    className={`w-full text-left p-3.5 transition flex items-start justify-between gap-2 ${
                      isActive
                        ? "bg-brand/10 border-l-4 border-brand text-ink"
                        : "hover:bg-line/20 text-ink/80"
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-bold text-ink truncate">{item.name}</span>
                      </div>
                      <p className="text-[11px] text-muted line-clamp-1">{item.description}</p>
                      <div className="flex items-center gap-2 pt-0.5">
                        <span className="text-[10px] font-mono font-medium text-brand bg-brand/10 px-1.5 py-0.5 rounded-sm">
                          {item.defaultPosition}
                        </span>
                        <span className="text-[10px] text-muted">
                          {item.defaultDepartment}
                        </span>
                      </div>
                    </div>
                    {isActive && (
                      <span className="shrink-0 text-brand font-bold text-xs mt-1">▶</span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Legal Manuscript Studio & Inspection (8 cols) */}
        <div className="lg:col-span-8 space-y-4">
          {/* Header Controls for Active Template */}
          <div className="rounded-2xl border border-line bg-surface p-4 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Badge tone="brand">{activeTemplate.category}</Badge>
                  <h2 className="text-lg font-bold text-ink">{activeTemplate.name}</h2>
                </div>
                <p className="text-xs text-muted mt-0.5">{activeTemplate.description}</p>
              </div>

              {/* View Mode Toggle */}
              <div className="flex items-center rounded-xl border border-line bg-surface/50 p-1">
                <button
                  type="button"
                  onClick={() => setViewMode("POPULATED")}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    viewMode === "POPULATED"
                      ? "bg-brand text-brand-ink shadow-2xs"
                      : "text-muted hover:text-ink"
                  }`}
                >
                  👤 Live Sample Preview
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("RAW")}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    viewMode === "RAW"
                      ? "bg-brand text-brand-ink shadow-2xs"
                      : "text-muted hover:text-ink"
                  }`}
                >
                  📄 Raw Template (&#123;&#123;Tags&#125;&#125;)
                </button>
              </div>
            </div>

            {/* Position Title Editor & Quick Actions */}
            <div className="grid gap-3 sm:grid-cols-2 pt-2 border-t border-line">
              <label className="block text-xs font-semibold text-ink">
                Position / Designation Title in Manuscript (Editable):
                <input
                  type="text"
                  value={studioPosition}
                  onChange={(e) => setStudioPosition(e.target.value)}
                  placeholder="e.g. Lead Network Infrastructure & CCTV Engineer"
                  className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-1.5 text-xs text-ink focus:border-brand focus:outline-hidden"
                />
              </label>

              <div className="flex items-end justify-between sm:justify-end gap-2 text-xs">
                <button
                  type="button"
                  onClick={handlePrint}
                  className="rounded-xl border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-muted hover:text-ink hover:bg-line/30 transition flex items-center gap-1"
                >
                  <Icon name="print" className="h-3.5 w-3.5" /> Print
                </button>
                <Link
                  href={`/contracts?template=${selectedKey}`}
                  className={buttonClass}
                >
                  Apply in Generator →
                </Link>
              </div>
            </div>
          </div>

          {/* Super Admin Defense Insights (If applicable) */}
          {isSuperAdmin && relevantShield && (
            <div className="rounded-xl border border-red-500/40 bg-red-500/5 p-3.5 space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white uppercase tracking-wider">
                  Super Admin Legal Defense Shield
                </span>
                <span className="text-xs font-bold text-ink">
                  {relevantShield.statutoryBasis} · {relevantShield.title}
                </span>
              </div>
              <p className="text-xs text-muted leading-relaxed">
                <strong>Grounds for Denial of Labor Claims:</strong> {relevantShield.denialGrounds[0]}
              </p>
              <p className="text-[11px] text-muted italic">
                Binding Precedent: {relevantShield.supremeCourtPrecedents[0]}
              </p>
            </div>
          )}

          {/* Interactive Multi-Job Description Manager */}
          <div className="rounded-2xl border border-line bg-surface p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2.5">
              <div className="flex items-center gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-ink flex items-center gap-1.5">
                  <Icon name="checked" className="h-4 w-4 text-brand" />
                  Specified Job Descriptions & Responsibilities:
                </h3>
                <span className="rounded-full bg-brand/10 px-2 py-0.5 text-[11px] font-bold text-brand">
                  {studioDuties.length} {studioDuties.length === 1 ? "Duty" : "Duties"}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowBulkAdd(!showBulkAdd)}
                  className="rounded-lg border border-line bg-surface px-2.5 py-1 text-xs font-semibold text-ink hover:bg-line/20 transition"
                >
                  {showBulkAdd ? "✕ Close Bulk Paste" : "📋 Paste Multiple Duties"}
                </button>
                <button
                  type="button"
                  onClick={handleResetStudioDuties}
                  className="text-xs font-semibold text-muted hover:text-ink hover:underline"
                >
                  ↺ Reset Defaults
                </button>
              </div>
            </div>

            {/* Import Duties from Another Contract */}
            <div className="rounded-lg border border-dashed border-brand/30 bg-brand/5 p-2.5 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-ink flex items-center gap-1.5">
                <Icon name="contract" className="h-4 w-4 text-brand" />
                Borrow / Import Duties from Another Contract:
              </span>
              <div className="flex items-center gap-2">
                <select
                  value={importKey}
                  onChange={(e) => setImportKey(e.target.value as ContractTemplateKey)}
                  className="rounded-lg border border-line bg-surface px-2 py-1 text-xs text-ink focus:outline-hidden"
                >
                  <optgroup label="Technical & Field Roles">
                    <option value="NETWORK_CABLING">Network Cabling & Fiber</option>
                    <option value="CCTV_SECURITY">CCTV & Electronic Security</option>
                    <option value="WIFI_TELECOM">Wi-Fi & Telecom</option>
                    <option value="CONSTRUCTION_INFRA">Construction & Infra</option>
                    <option value="PROGRAMMER_REMOTE">Software Engineer (Remote)</option>
                    <option value="PROGRAMMER_OFFICE">Software Engineer (Office)</option>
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
                    <option value="CONSULTANT">Senior Consultant</option>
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
                  onClick={handleImportDuties}
                  className="rounded-lg bg-brand px-2.5 py-1 text-xs font-bold text-brand-ink hover:opacity-90 transition"
                >
                  + Append Duties
                </button>
              </div>
            </div>

            {/* Bulk Paste Textarea (if toggled) */}
            {showBulkAdd && (
              <div className="rounded-lg border border-line bg-surface/50 p-3 space-y-2">
                <label className="block text-xs font-semibold text-ink">
                  Paste Multiple Duties (One Responsibility Per Line):
                  <textarea
                    rows={4}
                    value={bulkInput}
                    onChange={(e) => setBulkInput(e.target.value)}
                    placeholder="• Terminate CAT6A patch panels and execute Fluke testing&#10;• Mount and aim PTZ surveillance cameras&#10;• Deploy UniFi wireless access points across facilities"
                    className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs font-mono text-ink placeholder:text-muted focus:border-brand focus:outline-hidden"
                  />
                </label>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleBulkAddDuties}
                    className="rounded-lg bg-brand px-3 py-1 text-xs font-bold text-brand-ink hover:opacity-90 transition"
                  >
                    Import All Lines as Duties
                  </button>
                </div>
              </div>
            )}

            {/* Existing Duties List with Numbered Badges */}
            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
              {studioDuties.length === 0 ? (
                <p className="text-xs italic text-muted">No specific duties added.</p>
              ) : (
                studioDuties.map((duty, idx) => (
                  <div
                    key={idx}
                    className="flex items-start justify-between gap-2.5 rounded-lg border border-line bg-surface/80 p-2 text-xs text-ink group hover:border-brand/40 transition"
                  >
                    <div className="flex items-start gap-2">
                      <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-brand/10 text-[9px] font-bold text-brand mt-0.5">
                        {idx + 1}
                      </span>
                      <span className="leading-relaxed">{duty}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveStudioDuty(idx)}
                      className="text-muted hover:text-danger opacity-70 group-hover:opacity-100 transition px-1 text-xs"
                      title="Remove responsibility"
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
                value={newStudioDuty}
                onChange={(e) => setNewStudioDuty(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddStudioDuty();
                  }
                }}
                placeholder="Type an additional job duty or technical requirement..."
                className="w-full rounded-xl border border-line bg-surface px-3 py-1.5 text-xs text-ink placeholder:text-muted focus:border-brand focus:outline-hidden"
              />
              <button
                type="button"
                onClick={handleAddStudioDuty}
                className="shrink-0 rounded-xl bg-surface border border-line px-3 py-1.5 text-xs font-bold text-ink hover:bg-line/30 transition"
              >
                + Add Duty
              </button>
            </div>

            {/* Legal Awareness Warranty Note */}
            <div className="rounded-lg bg-muted/5 border border-line p-2 text-[11px] text-muted flex items-start gap-2">
              <Icon name="ok" className="h-3.5 w-3.5 text-brand shrink-0 mt-0.5" />
              <span>
                <strong>Signatory Legal Awareness Warranty (Section 2.3):</strong> All responsibilities above are bound by Section 2.3 of the contract, creating a legal warranty that the person signing has read, understood, and agreed to every specific duty.
              </span>
            </div>
          </div>

          {/* Full Legal Manuscript Document Container */}
          <div className="rounded-2xl border border-line bg-surface p-6 shadow-sm space-y-4 font-mono text-xs leading-relaxed overflow-x-auto">
            <div className="border-b border-line pb-3 text-center space-y-1">
              <p className="text-[10px] uppercase tracking-widest text-muted">
                Republic of the Philippines · City of General Trias, Province of Cavite
              </p>
              <h2 className="text-sm font-bold text-ink uppercase tracking-wide">
                {activeTemplate.name}
              </h2>
              <p className="text-[11px] text-muted">
                Governed by the Philippine Labor Code, Revised Corporation Code & Special Statutory Acts
              </p>
            </div>

            {/* Formatted Legal Manuscript Output */}
            <div className="whitespace-pre-wrap select-text leading-relaxed text-ink/90 font-mono bg-surface p-4 rounded-xl border border-line/80 max-h-[600px] overflow-y-auto">
              {displayedBody}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
