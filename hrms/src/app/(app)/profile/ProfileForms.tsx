"use client";

import { useState } from "react";
import { useKeptForm } from "@/components/useKeptForm";
import { Alert, Field, SubmitButton } from "@/components/Fields";
import { inputClass } from "@/components/ui";
import { chineseZodiacOf, westernZodiacOf } from "@/lib/birthday";
import { UniversalSignDocumentCard } from "@/components/DualPartySignoff";
import { saveMyContact, saveMyLegalSignature, saveMyNumbers, uploadMyPhoto } from "./actions";

const Msg = ({ s }: { s: { error?: string; ok?: string } | undefined }) => (
  <>
    {s?.error && <Alert kind="error">{s.error}</Alert>}
    {s?.ok && <Alert kind="success">{s.ok}</Alert>}
  </>
);

export function ContactForm({ v }: { v: { phone: string; address: string; birthDate: string } }) {
  const f = useKeptForm(saveMyContact);
  const [birthDate, setBirthDate] = useState(v.birthDate);
  const previewZodiac = birthDate ? westernZodiacOf(birthDate) : null;
  const previewChinese = birthDate ? chineseZodiacOf(birthDate) : null;

  return (
    <form {...f.formProps} className="space-y-3">
      <Field label="Mobile number" id="phone" type="tel" autoComplete="tel" defaultValue={v.phone} placeholder="+639171234567" maxLength={30} />
      <Field label="Home address" id="address" autoComplete="street-address" defaultValue={v.address} placeholder="Street, barangay, city, province" maxLength={200} />
      <Field
        label="Birthday (Date of birth)"
        id="birthDate"
        type="date"
        value={birthDate}
        onChange={(e) => setBirthDate(e.target.value)}
      />
      {previewZodiac && previewChinese && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-line/70 bg-bg/60 px-3 py-2 text-xs text-muted">
          <span className="font-semibold text-ink">
            {previewZodiac.symbol} {previewZodiac.name}
          </span>
          <span aria-hidden>·</span>
          <span className="font-semibold text-ink">
            {previewChinese.emoji} {previewChinese.label}
          </span>
          <span className="text-[11px]">({previewChinese.fullTitle})</span>
        </div>
      )}
      <Msg s={f.state} />
      <SubmitButton pending={f.pending}>Save my details</SubmitButton>
    </form>
  );
}

export function NumbersForm({ v }: { v: { sss: string; philhealth: string; tin: string; pagibig: string } }) {
  const f = useKeptForm(saveMyNumbers);
  return (
    <form {...f.formProps} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="SSS #" id="sss" inputMode="numeric" defaultValue={v.sss} placeholder="34-1234567-8" maxLength={20} />
        <Field label="PhilHealth #" id="philhealth" inputMode="numeric" defaultValue={v.philhealth} placeholder="12-345678901-2" maxLength={20} />
        <Field label="TIN #" id="tin" inputMode="numeric" defaultValue={v.tin} placeholder="123-456-789" maxLength={20} />
        <Field label="Pag-IBIG #" id="pagibig" inputMode="numeric" defaultValue={v.pagibig} placeholder="1234-5678-9012" maxLength={20} />
      </div>
      <p className="text-xs text-muted">Type numbers only; the dashes are added for you. They are used for your payslip reports and printed on the back of your ID. Only you, HR and payroll see them in full.</p>
      <Msg s={f.state} />
      <SubmitButton pending={f.pending}>Save my numbers</SubmitButton>
    </form>
  );
}

export function MyPhotoForm({ isSuperAdmin = false }: { isSuperAdmin?: boolean }) {
  const f = useKeptForm(uploadMyPhoto);
  return (
    <form {...f.formProps} encType="multipart/form-data" className="space-y-3">
      {isSuperAdmin && (
        <div className="rounded-xl border border-brand/30 bg-brand/10 p-3.5 text-xs text-ink">
          <p className="font-bold flex items-center gap-1.5 text-brand">
            <span>🏢</span> Company Corporate Identity (Super Admin: superadmin001)
          </p>
          <p className="mt-1 leading-relaxed text-muted">
            This account represents the <strong>Company itself</strong>. Uploading a picture here automatically establishes the <strong>Official Company Logo</strong> across all employee digital ID cards, navigation branding, and company documents.
          </p>
        </div>
      )}
      <label className="block text-sm font-medium">
        {isSuperAdmin ? "Company Logo & Super Admin Picture (PNG, JPEG, or SVG, up to 10 MB)" : "Profile picture (PNG or JPEG, up to 10 MB)"}
        <input type="file" name="photo" required accept="image/png,image/jpeg" capture="user" className={`${inputClass} file:mr-3 file:rounded-md file:border-0 file:bg-brand/10 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-brand`} />
      </label>
      <Msg s={f.state} />
      <SubmitButton pending={f.pending}>{isSuperAdmin ? "Upload Company Logo & Photo" : "Upload picture"}</SubmitButton>
    </form>
  );
}

export function LegalSignatureProfileCard({
  employeeId,
  defaultName,
  signatureKey,
  registeredAt,
  consentVersion,
}: {
  employeeId: string;
  defaultName: string;
  signatureKey: string | null;
  registeredAt: string | null;
  consentVersion: string | null;
}) {
  const [editing, setEditing] = useState(!signatureKey);

  return (
    <div className="space-y-4">
      {signatureKey ? (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/[0.04] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                ✓ Legal Electronic Signature on File (R.A. 8792)
              </p>
              <p className="text-xs text-muted mt-0.5">
                {registeredAt
                  ? `Authenticated with password & legal consent (${consentVersion ?? "RA8792"}) on ${registeredAt}.`
                  : "Registered on your profile and synchronized with your Digital ID."}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              className="rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-brand hover:text-brand"
            >
              {editing ? "Close Pad" : "Update Legal Signature"}
            </button>
          </div>
          <div className="flex items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element -- authenticated employee signature route */}
            <img
              src={`/employees/${employeeId}/signature?v=${signatureKey.slice(-8)}`}
              alt={`Legal signature of ${defaultName}`}
              className="h-20 max-w-[260px] rounded-xl border border-line bg-white object-contain p-2 shadow-2xs"
            />
            <div className="text-xs text-muted space-y-1">
              <p className="font-semibold text-ink">{defaultName}</p>
              <p>Protected under R.A. 8792 &amp; Rules on Electronic Evidence.</p>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-warning/35 bg-warning/10 px-4 py-3 text-xs text-ink">
          <strong>Action Recommended:</strong> Register your legally binding electronic signature below with R.A. 8792 legal consent so it appears on your Digital ID and profile record.
        </div>
      )}

      {editing && (
        <UniversalSignDocumentCard
          title={signatureKey ? "Update Your Official Legal Signature" : "Register Your Official Legal Signature"}
          defaultName={defaultName}
          action={saveMyLegalSignature}
          submitLabel="Confirm Consent & Save Legal Signature"
          onSuccess={() => setEditing(false)}
        />
      )}
    </div>
  );
}
