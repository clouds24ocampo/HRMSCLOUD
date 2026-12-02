"use client";

/* eslint-disable @next/next/no-img-element -- dynamic SVG/PNG asset */
import React, { useState, useTransition } from "react";
import { Card, Badge } from "@/components/ui";
import { Alert, SubmitButton } from "@/components/Fields";
import { uploadCompanyLogo, saveCompanyProfile, removeCompanyLogo } from "./actions";
import type { FormState } from "@/app/login/actions";
import type { Category } from "@/lib/industries";

export type CompanyProfileData = {
  id: string;
  name: string;
  categoryKey: string;
  industryKey: string;
  sizeKey: string;
  companyType: string;
  address: string;
  tagline: string;
  phone: string;
  email: string;
  website: string;
  secRegNo: string;
  tin: string;
  sssEmployerNo: string;
  philhealthEmployerNo: string;
  pagibigEmployerNo: string;
  yearEstablished: string;
  signatoryName: string;
  signatoryTitle: string;
  returnPolicy: string;
  terms: string;
  logoUrl: string;
  hasCustomLogo: boolean;
};

const ENTITY_TYPES = [
  "Corporation",
  "One Person Corporation (OPC)",
  "Sole Proprietorship",
  "Partnership",
  "Limited Liability Company (LLC)",
  "Cooperative",
  "Non-Profit Organization / Foundation",
  "Government Agency / LGU",
  "Branch Office / Regional Operating Headquarters",
];

export function CompanyProfileView({
  initial,
  categories,
  sizes,
  canEdit,
}: {
  initial: CompanyProfileData;
  categories: Category[];
  sizes: readonly { readonly key: string; readonly name: string }[];
  canEdit: boolean;
}) {
  const [data, setData] = useState<CompanyProfileData>(initial);
  const [selectedCategory, setSelectedCategory] = useState(initial.categoryKey);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [logoSuccess, setLogoSuccess] = useState<string | null>(null);
  const [logoPending, startLogoTransition] = useTransition();

  const [profileMsg, setProfileMsg] = useState<FormState | null>(null);
  const [profilePending, startProfileTransition] = useTransition();

  // Find segments for the currently selected category
  const activeCategory = categories.find((c) => c.key === selectedCategory) || categories[0];

  function handleLogoChange(e: React.ChangeEvent<HTMLInputElement>) {
    setLogoError(null);
    setLogoSuccess(null);
    const file = e.target.files?.[0];
    if (!file) return;

    // Check 10 MB limit
    if (file.size > 10 * 1024 * 1024) {
      setLogoError("Logo file size exceeds the 10 MB limit. Please select an image under 10 MB.");
      e.target.value = "";
      return;
    }

    setLogoFile(file);
    const reader = new FileReader();
    reader.onload = () => {
      setLogoPreview(reader.result as string);
    };
    reader.readAsDataURL(file);
  }

  function handleLogoUploadSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!logoFile) return;

    const fd = new FormData();
    fd.append("logo", logoFile);

    startLogoTransition(async () => {
      setLogoError(null);
      setLogoSuccess(null);
      const res = await uploadCompanyLogo(undefined, fd);
      if (res?.error) {
        setLogoError(res.error);
      } else if (res?.ok) {
        setLogoSuccess(res.ok);
        setLogoFile(null);
        setData((prev) => ({
          ...prev,
          logoUrl: `/api/company-logo?t=${Date.now()}`,
          hasCustomLogo: true,
        }));
      }
    });
  }

  function handleResetLogo() {
    if (!confirm("Are you sure you want to revert to the default system logo?")) return;
    startLogoTransition(async () => {
      setLogoError(null);
      setLogoSuccess(null);
      const res = await removeCompanyLogo();
      if (res?.error) {
        setLogoError(res.error);
      } else if (res?.ok) {
        setLogoSuccess(res.ok);
        setLogoFile(null);
        setLogoPreview(null);
        setData((prev) => ({
          ...prev,
          logoUrl: `/api/company-logo?t=${Date.now()}`,
          hasCustomLogo: false,
        }));
      }
    });
  }

  function handleProfileSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);

    startProfileTransition(async () => {
      setProfileMsg(null);
      const res = await saveCompanyProfile(undefined, fd);
      setProfileMsg(res);
      if (res?.ok) {
        // Update local state with saved values
        setData((prev) => ({
          ...prev,
          name: String(fd.get("name") || prev.name),
          companyType: String(fd.get("companyType") || prev.companyType),
          categoryKey: String(fd.get("categoryKey") || prev.categoryKey),
          industryKey: String(fd.get("industryKey") || prev.industryKey),
          sizeKey: String(fd.get("sizeKey") || prev.sizeKey),
          tagline: String(fd.get("tagline") || ""),
          yearEstablished: String(fd.get("yearEstablished") || ""),
          address: String(fd.get("address") || ""),
          phone: String(fd.get("phone") || ""),
          email: String(fd.get("email") || ""),
          website: String(fd.get("website") || ""),
          secRegNo: String(fd.get("secRegNo") || ""),
          tin: String(fd.get("tin") || ""),
          sssEmployerNo: String(fd.get("sssEmployerNo") || ""),
          philhealthEmployerNo: String(fd.get("philhealthEmployerNo") || ""),
          pagibigEmployerNo: String(fd.get("pagibigEmployerNo") || ""),
          signatoryName: String(fd.get("signatoryName") || ""),
          signatoryTitle: String(fd.get("signatoryTitle") || ""),
          returnPolicy: String(fd.get("returnPolicy") || ""),
          terms: String(fd.get("terms") || ""),
        }));
      }
    });
  }

  return (
    <div className="space-y-6">
      {/* 1. Official Logo & App Branding Card */}
      <Card className="relative overflow-hidden border-brand/20 bg-gradient-to-br from-surface via-surface/95 to-brand/5 shadow-md">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex-1 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="brand">Official Brand Asset</Badge>
              <span className="text-xs font-semibold text-muted">
                Max 10 MB · PNG, JPEG, SVG, WebP
              </span>
            </div>
            <h2 className="text-xl font-bold tracking-tight text-ink">
              Official Company Logo & App Emblem
            </h2>
            <p className="text-sm leading-relaxed text-muted">
              Whatever logo you upload here serves as the authoritative visual emblem for the entire system:
            </p>
            <div className="grid grid-cols-2 gap-2 text-xs font-medium text-ink/80 sm:grid-cols-4">
              <div className="flex items-center gap-1.5 rounded-lg border border-line/60 bg-surface/70 px-2.5 py-1.5">
                <span>💻</span> App Navbar & Header
              </div>
              <div className="flex items-center gap-1.5 rounded-lg border border-line/60 bg-surface/70 px-2.5 py-1.5">
                <span>🪪</span> Digital ID Cards
              </div>
              <div className="flex items-center gap-1.5 rounded-lg border border-line/60 bg-surface/70 px-2.5 py-1.5">
                <span>🌐</span> Browser Favicon
              </div>
              <div className="flex items-center gap-1.5 rounded-lg border border-line/60 bg-surface/70 px-2.5 py-1.5">
                <span>📄</span> Documents & Policies
              </div>
            </div>
          </div>

          {/* Logo Visual Previews: Both Light and Dark Backdrops */}
          <div className="flex shrink-0 items-center gap-3">
            <div className="flex flex-col items-center gap-1">
              <div className="relative flex h-24 w-24 items-center justify-center rounded-2xl border border-line/80 bg-white p-2 shadow-xs">
                <img
                  src={logoPreview || data.logoUrl}
                  alt="Company Logo Light Preview"
                  className="max-h-full max-w-full object-contain"
                />
              </div>
              <span className="text-[10px] font-semibold text-muted">Light Mode</span>
            </div>
            <div className="flex flex-col items-center gap-1">
              <div className="relative flex h-24 w-24 items-center justify-center rounded-2xl border border-line/80 bg-slate-950 p-2 shadow-xs">
                <img
                  src={logoPreview || data.logoUrl}
                  alt="Company Logo Dark Preview"
                  className="max-h-full max-w-full object-contain filter drop-shadow-[0_0_8px_rgba(53,208,255,0.4)]"
                />
              </div>
              <span className="text-[10px] font-semibold text-muted">Dark Mode</span>
            </div>
          </div>
        </div>

        {/* Logo Upload Form */}
        {canEdit && (
          <form onSubmit={handleLogoUploadSubmit} className="mt-6 border-t border-line/60 pt-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <label
                htmlFor="company-logo-upload"
                className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-brand/50 bg-brand/5 px-4 py-2.5 text-xs font-semibold text-brand transition hover:bg-brand/10 hover:border-brand"
              >
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                </svg>
                {logoFile ? `Selected: ${logoFile.name}` : "Choose New Company Logo (Up to 10 MB)"}
                <input
                  id="company-logo-upload"
                  type="file"
                  accept="image/png,image/jpeg,image/svg+xml,image/webp"
                  onChange={handleLogoChange}
                  className="sr-only"
                />
              </label>

              {logoFile && (
                <SubmitButton pending={logoPending}>
                  Upload & Set as App Logo
                </SubmitButton>
              )}

              {data.hasCustomLogo && !logoFile && (
                <button
                  type="button"
                  onClick={handleResetLogo}
                  disabled={logoPending}
                  className="rounded-xl border border-line bg-surface px-3 py-2 text-xs font-semibold text-muted transition hover:text-danger hover:border-danger/40"
                >
                  Reset to Default Logo
                </button>
              )}
            </div>

            {logoError && (
              <div className="mt-3">
                <Alert kind="error">{logoError}</Alert>
              </div>
            )}
            {logoSuccess && (
              <div className="mt-3">
                <Alert kind="success">{logoSuccess}</Alert>
              </div>
            )}
          </form>
        )}
      </Card>

      {/* 2. Comprehensive Company Information Profile Form */}
      <form onSubmit={handleProfileSubmit} className="space-y-6">
        {/* Section A: Corporate Identity & Legal Structure */}
        <Card className="space-y-4">
          <div className="border-b border-line pb-3">
            <h3 className="text-base font-bold text-ink flex items-center gap-2">
              <span>🏛️</span> Corporate Identity & Classification
            </h3>
            <p className="text-xs text-muted">
              Official legal name, organizational structure, business classification, and company scale.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="company-name" className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1">
                Company Legal Name <span className="text-danger">*</span>
              </label>
              <input
                id="company-name"
                name="name"
                defaultValue={data.name}
                required
                disabled={!canEdit}
                placeholder="e.g. Quantum Cloud Corporation"
                className="w-full rounded-xl border border-line bg-surface px-3.5 py-2 text-sm font-semibold text-ink shadow-xs focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand disabled:opacity-60"
              />
            </div>

            <div>
              <label htmlFor="company-type" className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1">
                Entity Legal Structure <span className="text-danger">*</span>
              </label>
              <select
                id="company-type"
                name="companyType"
                defaultValue={data.companyType}
                required
                disabled={!canEdit}
                className="w-full rounded-xl border border-line bg-surface px-3.5 py-2 text-sm font-semibold text-ink shadow-xs focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand disabled:opacity-60"
              >
                {ENTITY_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="category-select" className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1">
                Industry Category <span className="text-danger">*</span>
              </label>
              <select
                id="category-select"
                name="categoryKey"
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                required
                disabled={!canEdit}
                className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs font-semibold text-ink shadow-xs focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand disabled:opacity-60"
              >
                {categories.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="industry-select" className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1">
                Specific Sector / Segment <span className="text-danger">*</span>
              </label>
              <select
                id="industry-select"
                name="industryKey"
                defaultValue={data.industryKey}
                required
                disabled={!canEdit}
                className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs font-semibold text-ink shadow-xs focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand disabled:opacity-60"
              >
                {activeCategory.segments.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="size-select" className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1">
                Workforce Scale Tier <span className="text-danger">*</span>
              </label>
              <select
                id="size-select"
                name="sizeKey"
                defaultValue={data.sizeKey}
                required
                disabled={!canEdit}
                className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs font-semibold text-ink shadow-xs focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand disabled:opacity-60"
              >
                {sizes.map((sz) => (
                  <option key={sz.key} value={sz.key}>
                    {sz.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label htmlFor="company-tagline" className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1">
                Corporate Tagline / Mission Motto
              </label>
              <input
                id="company-tagline"
                name="tagline"
                defaultValue={data.tagline}
                disabled={!canEdit}
                placeholder="e.g. Next-Generation Enterprise Cloud Solutions"
                className="w-full rounded-xl border border-line bg-surface px-3.5 py-2 text-sm text-ink shadow-xs focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand disabled:opacity-60"
              />
            </div>
            <div>
              <label htmlFor="year-est" className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1">
                Year Established
              </label>
              <input
                id="year-est"
                name="yearEstablished"
                defaultValue={data.yearEstablished}
                disabled={!canEdit}
                placeholder="e.g. 2020"
                className="w-full rounded-xl border border-line bg-surface px-3.5 py-2 text-sm text-ink shadow-xs focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand disabled:opacity-60"
              />
            </div>
          </div>
        </Card>

        {/* Section B: Headquarters Location & Corporate Communications */}
        <Card className="space-y-4">
          <div className="border-b border-line pb-3">
            <h3 className="text-base font-bold text-ink flex items-center gap-2">
              <span>📍</span> Headquarters Location & Contact Details
            </h3>
            <p className="text-xs text-muted">
              Official physical headquarters address and corporate contact channels.
            </p>
          </div>

          <div>
            <label htmlFor="hq-address" className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1">
              Principal Corporate Headquarters Address <span className="text-danger">*</span>
            </label>
            <input
              id="hq-address"
              name="address"
              defaultValue={data.address}
              required
              disabled={!canEdit}
              placeholder="e.g. General Trias, Cavite, Philippines"
              className="w-full rounded-xl border border-line bg-surface px-3.5 py-2 text-sm font-semibold text-ink shadow-xs focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand disabled:opacity-60"
            />
            <p className="mt-1 text-[11px] text-muted">
              This address is printed on employee digital ID cards, official contracts, and compliance forms.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="corp-phone" className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1">
                Corporate Telephone / Mobile
              </label>
              <input
                id="corp-phone"
                name="phone"
                defaultValue={data.phone}
                disabled={!canEdit}
                placeholder="e.g. (046) 123-4567 / 0917 000 0000"
                className="w-full rounded-xl border border-line bg-surface px-3.5 py-2 text-sm text-ink shadow-xs focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand disabled:opacity-60"
              />
            </div>

            <div>
              <label htmlFor="corp-email" className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1">
                Official Corporate Email
              </label>
              <input
                id="corp-email"
                type="email"
                name="email"
                defaultValue={data.email}
                disabled={!canEdit}
                placeholder="e.g. corporate@quantumcloud.com"
                className="w-full rounded-xl border border-line bg-surface px-3.5 py-2 text-sm text-ink shadow-xs focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand disabled:opacity-60"
              />
            </div>

            <div>
              <label htmlFor="corp-website" className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1">
                Official Corporate Website URL
              </label>
              <input
                id="corp-website"
                type="url"
                name="website"
                defaultValue={data.website}
                disabled={!canEdit}
                placeholder="e.g. https://quantumcloud.ph"
                className="w-full rounded-xl border border-line bg-surface px-3.5 py-2 text-sm text-ink shadow-xs focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand disabled:opacity-60"
              />
            </div>
          </div>
        </Card>

        {/* Section C: Philippine Statutory Compliance & Employer ID Numbers */}
        <Card className="space-y-4">
          <div className="border-b border-line pb-3">
            <h3 className="text-base font-bold text-ink flex items-center gap-2">
              <span>🇵🇭</span> Statutory Compliance & Government Employer Registrations
            </h3>
            <p className="text-xs text-muted">
              Official corporate registration credentials required for BIR, SSS, PhilHealth, Pag-IBIG, and DOLE reporting.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="sec-reg" className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1">
                SEC / DTI Registration Number
              </label>
              <input
                id="sec-reg"
                name="secRegNo"
                defaultValue={data.secRegNo}
                disabled={!canEdit}
                placeholder="e.g. CS202012345 / DTI-01234567"
                className="w-full rounded-xl border border-line bg-surface px-3.5 py-2 text-sm font-mono text-ink shadow-xs focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand disabled:opacity-60"
              />
            </div>

            <div>
              <label htmlFor="corp-tin" className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1">
                BIR Tax Identification Number (TIN)
              </label>
              <input
                id="corp-tin"
                name="tin"
                defaultValue={data.tin}
                disabled={!canEdit}
                placeholder="e.g. 000-000-000-000"
                className="w-full rounded-xl border border-line bg-surface px-3.5 py-2 text-sm font-mono text-ink shadow-xs focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand disabled:opacity-60"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="sss-emp" className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1">
                SSS Employer Number (10 digits)
              </label>
              <input
                id="sss-emp"
                name="sssEmployerNo"
                defaultValue={data.sssEmployerNo}
                disabled={!canEdit}
                placeholder="e.g. 00-0000000-0"
                className="w-full rounded-xl border border-line bg-surface px-3.5 py-2 text-sm font-mono text-ink shadow-xs focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand disabled:opacity-60"
              />
            </div>

            <div>
              <label htmlFor="philhealth-emp" className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1">
                PhilHealth Employer Number (PEN)
              </label>
              <input
                id="philhealth-emp"
                name="philhealthEmployerNo"
                defaultValue={data.philhealthEmployerNo}
                disabled={!canEdit}
                placeholder="e.g. 00-000000000-0"
                className="w-full rounded-xl border border-line bg-surface px-3.5 py-2 text-sm font-mono text-ink shadow-xs focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand disabled:opacity-60"
              />
            </div>

            <div>
              <label htmlFor="pagibig-emp" className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1">
                Pag-IBIG / HDMF Employer Number
              </label>
              <input
                id="pagibig-emp"
                name="pagibigEmployerNo"
                defaultValue={data.pagibigEmployerNo}
                disabled={!canEdit}
                placeholder="e.g. 0000-0000-0000"
                className="w-full rounded-xl border border-line bg-surface px-3.5 py-2 text-sm font-mono text-ink shadow-xs focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand disabled:opacity-60"
              />
            </div>
          </div>
        </Card>

        {/* Section D: Corporate Governance, Representation & Property Clauses */}
        <Card className="space-y-4">
          <div className="border-b border-line pb-3">
            <h3 className="text-base font-bold text-ink flex items-center gap-2">
              <span>✍️</span> Corporate Governance & Authorized Representative
            </h3>
            <p className="text-xs text-muted">
              Designated signatory for corporate agreements and official notices.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="sig-name" className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1">
                Authorized Signatory Full Name
              </label>
              <input
                id="sig-name"
                name="signatoryName"
                defaultValue={data.signatoryName}
                disabled={!canEdit}
                placeholder="e.g. Juan Dela Cruz"
                className="w-full rounded-xl border border-line bg-surface px-3.5 py-2 text-sm font-semibold text-ink shadow-xs focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand disabled:opacity-60"
              />
            </div>

            <div>
              <label htmlFor="sig-title" className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1">
                Signatory Position / Title
              </label>
              <input
                id="sig-title"
                name="signatoryTitle"
                defaultValue={data.signatoryTitle}
                disabled={!canEdit}
                placeholder="e.g. President & Chief Executive Officer"
                className="w-full rounded-xl border border-line bg-surface px-3.5 py-2 text-sm font-semibold text-ink shadow-xs focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand disabled:opacity-60"
              />
            </div>
          </div>

          <div>
            <label htmlFor="return-policy" className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1">
              Company ID & Equipment Property Return Clause
            </label>
            <textarea
              id="return-policy"
              name="returnPolicy"
              rows={2}
              defaultValue={data.returnPolicy}
              disabled={!canEdit}
              placeholder="e.g. If found, please return to Quantum Cloud Corporation at the address on the front. This ID is company property and is not transferable. Report loss to HR right away."
              className="w-full rounded-xl border border-line bg-surface p-3 text-xs leading-relaxed text-ink shadow-xs focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand disabled:opacity-60"
            />
          </div>

          <div>
            <label htmlFor="company-terms" className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1">
              Corporate Code & Employment Terms Summary
            </label>
            <textarea
              id="company-terms"
              name="terms"
              rows={3}
              defaultValue={data.terms}
              disabled={!canEdit}
              placeholder="e.g. 1. Carry this credential while on company premises.\n2. Do not lend or duplicate this credential.\n3. Return upon cessation of employment."
              className="w-full rounded-xl border border-line bg-surface p-3 text-xs leading-relaxed text-ink shadow-xs focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand disabled:opacity-60"
            />
          </div>
        </Card>

        {/* Submit Actions */}
        {canEdit && (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex-1">
              {profileMsg?.error && <Alert kind="error">{profileMsg.error}</Alert>}
              {profileMsg?.ok && <Alert kind="success">{profileMsg.ok}</Alert>}
            </div>
            <SubmitButton pending={profilePending}>
              Save Company Profile
            </SubmitButton>
          </div>
        )}
      </form>
    </div>
  );
}
