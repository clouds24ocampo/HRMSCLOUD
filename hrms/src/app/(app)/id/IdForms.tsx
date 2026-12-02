"use client";

import { useState } from "react";
import { useKeptForm } from "@/components/useKeptForm";
import { Alert, Field, SubmitButton } from "@/components/Fields";
import { inputClass } from "@/components/ui";
import { ANNUAL_ID_THEMES, DEFAULT_DEPARTMENT_COLORS } from "@/lib/id-card-style";
import { saveAnnualIdTheme, saveDepartmentColors, saveIdDesign, saveIdDetails, uploadPhoto } from "./actions";

export function PhotoForm({ employeeId }: { employeeId: string }) {
  const f = useKeptForm(uploadPhoto.bind(null, employeeId));
  return (
    <form {...f.formProps} encType="multipart/form-data" className="space-y-3">
      <label className="block text-sm font-medium">
        Profile picture (PNG or JPEG, up to 10 MB)
        <input
          type="file"
          name="photo"
          required
          accept="image/png,image/jpeg"
          capture="user"
          className={`${inputClass} file:mr-3 file:rounded-md file:border-0 file:bg-brand/10 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-brand`}
        />
      </label>
      {f.state?.error && <Alert kind="error">{f.state.error}</Alert>}
      {f.state?.ok && <Alert kind="success">{f.state.ok}</Alert>}
      <SubmitButton pending={f.pending}>Upload picture</SubmitButton>
    </form>
  );
}

type Design = {
  title: string;
  companyType: string;
  showPosition: boolean;
  showDepartment: boolean;
  showHireDate: boolean;
  showEmployeeNo: boolean;
  hasLogo: boolean;
  signatoryName: string;
  signatoryTitle: string;
  footer: string;
  address: string;
  terms: string;
  returnPolicy: string;
  validYears: number;
};

export function IdDesignForm({ d }: { d: Design }) {
  const f = useKeptForm(saveIdDesign);
  const box = (name: keyof Design, label: string) => (
    <label className="flex items-center gap-2 text-sm font-medium">
      <input type="checkbox" name={name} defaultChecked={d[name] as boolean} className="h-4 w-4 accent-brand" /> {label}
    </label>
  );
  return (
    <form {...f.formProps} encType="multipart/form-data" className="space-y-4">
      <div className="space-y-2">
        <label className="block text-sm font-medium">
          Company logo (PNG, JPEG, or SVG up to 10 MB; transparent background recommended)
          <input
            type="file"
            name="logo"
            accept="image/png,image/jpeg,image/svg+xml"
            className={`${inputClass} file:mr-3 file:rounded-md file:border-0 file:bg-brand/10 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-brand`}
          />
        </label>
        {d.hasLogo && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="removeLogo" className="h-4 w-4 accent-brand" /> Remove current logo (show company initials instead)
          </label>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Card title" id="title" required maxLength={40} defaultValue={d.title} />
        <Field label="Company type / suffix" id="companyType" maxLength={50} defaultValue={d.companyType || "Corporation"} placeholder="Corporation / Inc." />
      </div>

      <fieldset className="grid gap-2 sm:grid-cols-2">
        <legend className="mb-1 text-sm font-medium">Show on the card</legend>
        {box("showPosition", "Position")}
        {box("showDepartment", "Department")}
        {box("showHireDate", "Date hired (start date)")}
        {box("showEmployeeNo", "Employee number")}
      </fieldset>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Signatory name" id="signatoryName" maxLength={80} defaultValue={d.signatoryName} placeholder="Juan Dela Cruz" />
        <Field label="Signatory title" id="signatoryTitle" maxLength={80} defaultValue={d.signatoryTitle} placeholder="HR Director" />
      </div>

      <label className="block text-sm font-medium">
        Signatory signature (PNG or JPEG, transparent background)
        <input
          type="file"
          name="signature"
          accept="image/png,image/jpeg"
          className={`${inputClass} file:mr-3 file:rounded-md file:border-0 file:bg-brand/10 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-brand`}
        />
      </label>

      <Field
        label="Company address (front of the card)"
        id="address"
        maxLength={200}
        defaultValue={d.address}
        placeholder="General Trias, Cavite, Philippines"
      />

      <label className="block text-sm font-medium">
        Return policy (back of card)
        <textarea
          name="returnPolicy"
          rows={3}
          maxLength={1000}
          defaultValue={d.returnPolicy || "If found, please return to Quantum Cloud Corporation at the address on the front. This ID is company property and is not transferable. Report loss to HR right away."}
          className={inputClass}
        />
      </label>

      <label className="block text-sm font-medium">
        Terms and conditions (back of the card, one point per line)
        <textarea name="terms" rows={4} maxLength={1500} defaultValue={d.terms} className={inputClass} />
      </label>

      <Field label="ID validity (years from the issue date)" id="validYears" type="number" min={1} max={10} defaultValue={d.validYears} required />
      <Field
        label="Footer (optional)"
        id="footer"
        maxLength={160}
        defaultValue={(() => {
          if (!d.footer) return "";
          try {
            const parsed = JSON.parse(d.footer);
            return typeof parsed?.badgeFooter === "string" ? parsed.badgeFooter : d.footer;
          } catch {
            return d.footer;
          }
        })()}
        placeholder="AUTHENTIC · QCC"
      />

      {f.state?.error && <Alert kind="error">{f.state.error}</Alert>}
      {f.state?.ok && <Alert kind="success">{f.state.ok}</Alert>}
      <SubmitButton pending={f.pending}>Save General ID Design</SubmitButton>
    </form>
  );
}

/**
 * Super Admin Annual ID Theme Color Switcher
 * Only users with role SUPER_ADMIN can edit this.
 */
export function SuperAdminAnnualThemeForm({
  isSuperAdmin,
  currentYear,
  c1,
  c2,
  ac,
  fontFamily,
  fontSize,
}: {
  isSuperAdmin: boolean;
  currentYear: number;
  c1: string;
  c2: string;
  ac: string;
  fontFamily: string;
  fontSize: number;
}) {
  const f = useKeptForm(saveAnnualIdTheme);
  const [selectedYear, setSelectedYear] = useState(currentYear || 2026);
  const [color1, setColor1] = useState(c1 || "#06122e");
  const [color2, setColor2] = useState(c2 || "#0b2a5c");
  const [accent, setAccent] = useState(ac || "#35d0ff");
  const [font, setFont] = useState(fontFamily || "Orbitron, Eurostile, 'Segoe UI', sans-serif");
  const [size] = useState(fontSize || 21);

  const applyPreset = (preset: (typeof ANNUAL_ID_THEMES)[number]) => {
    setSelectedYear(preset.year);
    setColor1(preset.c1);
    setColor2(preset.c2);
    setAccent(preset.ac);
  };

  if (!isSuperAdmin) {
    return (
      <div className="rounded-xl border border-line bg-surface-subtle p-5 space-y-3">
        <div className="flex items-center gap-2">
          <span className="text-xl">🔒</span>
          <div>
            <h3 className="text-sm font-bold text-ink">Annual Digital ID Color Theme</h3>
            <p className="text-xs text-muted">
              Only the <strong>Super Admin</strong> has the authority to change the annual digital ID color theme.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 pt-2 text-xs">
          <span className="font-semibold text-ink">Current Theme Year: {currentYear}</span>
          <span className="flex items-center gap-1.5">
            <span className="h-3.5 w-3.5 rounded-full border border-line" style={{ background: color1 }} />
            <span className="h-3.5 w-3.5 rounded-full border border-line" style={{ background: color2 }} />
            <span className="h-3.5 w-3.5 rounded-full border border-line" style={{ background: accent }} />
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border-2 border-brand/40 bg-brand/5 p-4 space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-ink flex items-center gap-2">
            <span>👑</span> Super Admin Annual Color Authority
          </h3>
          <span className="rounded-full bg-brand px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
            Super Admin Only
          </span>
        </div>
        <p className="text-xs text-muted">
          Every year, digital IDs across the entire enterprise change color as scheduled. Select an annual theme preset or configure custom 3D card gradient colors below.
        </p>
      </div>

      {/* Preset Theme Buttons */}
      <div>
        <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-muted">Annual Preset Themes</label>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {ANNUAL_ID_THEMES.map((th) => (
            <button
              key={th.year}
              type="button"
              onClick={() => applyPreset(th)}
              className={`flex items-center justify-between rounded-lg border p-2.5 text-left text-xs transition active:scale-95 ${
                selectedYear === th.year
                  ? "border-brand bg-brand/10 ring-1 ring-brand font-bold text-ink"
                  : "border-line bg-surface hover:bg-surface-hover text-ink"
              }`}
            >
              <div>
                <p className="font-bold">{th.year}</p>
                <p className="text-[10px] text-muted">{th.name}</p>
              </div>
              <div className="flex -space-x-1">
                <span className="h-4 w-4 rounded-full border border-white" style={{ background: th.c1 }} />
                <span className="h-4 w-4 rounded-full border border-white" style={{ background: th.c2 }} />
                <span className="h-4 w-4 rounded-full border border-white" style={{ background: th.ac }} />
              </div>
            </button>
          ))}
        </div>
      </div>

      <form {...f.formProps} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-muted">Calendar Year (Expiry Dec 31)</label>
            <input
              type="number"
              name="themeYear"
              value={selectedYear}
              onChange={(e) => setSelectedYear(parseInt(e.target.value, 10) || selectedYear)}
              min={2024}
              max={2099}
              required
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-muted">Font Family</label>
            <select name="fontFamily" value={font} onChange={(e) => setFont(e.target.value)} className={inputClass}>
              <option value="Orbitron, Eurostile, 'Segoe UI', sans-serif">Orbitron (Modern Tech)</option>
              <option value="Cinzel, Georgia, serif">Cinzel (Classic Prestige)</option>
              <option value="Michroma, 'Segoe UI', sans-serif">Michroma (Futuristic Clean)</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-muted">Dark Stop 1</label>
            <div className="flex items-center gap-2 mt-1">
              <input
                type="color"
                value={color1}
                onChange={(e) => setColor1(e.target.value)}
                className="h-9 w-10 cursor-pointer rounded-md border border-line p-0.5"
              />
              <input
                type="text"
                name="color1"
                value={color1}
                onChange={(e) => setColor1(e.target.value)}
                className={`${inputClass} text-xs font-mono`}
              />
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-muted">Dark Stop 2</label>
            <div className="flex items-center gap-2 mt-1">
              <input
                type="color"
                value={color2}
                onChange={(e) => setColor2(e.target.value)}
                className="h-9 w-10 cursor-pointer rounded-md border border-line p-0.5"
              />
              <input
                type="text"
                name="color2"
                value={color2}
                onChange={(e) => setColor2(e.target.value)}
                className={`${inputClass} text-xs font-mono`}
              />
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-muted">Accent & Glow</label>
            <div className="flex items-center gap-2 mt-1">
              <input
                type="color"
                value={accent}
                onChange={(e) => setAccent(e.target.value)}
                className="h-9 w-10 cursor-pointer rounded-md border border-line p-0.5"
              />
              <input
                type="text"
                name="accentColor"
                value={accent}
                onChange={(e) => setAccent(e.target.value)}
                className={`${inputClass} text-xs font-mono`}
              />
            </div>
          </div>
        </div>

        <input type="hidden" name="fontSize" value={size} />

        {f.state?.error && <Alert kind="error">{f.state.error}</Alert>}
        {f.state?.ok && <Alert kind="success">{f.state.ok}</Alert>}

        <SubmitButton pending={f.pending}>Save & Apply Annual Color to All IDs</SubmitButton>
      </form>
    </div>
  );
}

/**
 * Department Color Code Manager Form
 */
export function DepartmentColorManagerForm({
  currentMapping,
}: {
  currentMapping?: Record<string, string>;
}) {
  const f = useKeptForm(saveDepartmentColors);
  const [list, setList] = useState<[string, string][]>(() => {
    if (currentMapping && Object.keys(currentMapping).length > 0) {
      return Object.entries(currentMapping);
    }
    return DEFAULT_DEPARTMENT_COLORS;
  });

  const updateColor = (idx: number, hex: string) => {
    setList((old) => {
      const copy = [...old];
      copy[idx] = [copy[idx][0], hex];
      return copy;
    });
  };

  const updateName = (idx: number, name: string) => {
    setList((old) => {
      const copy = [...old];
      copy[idx] = [name, copy[idx][1]];
      return copy;
    });
  };

  const addDepartment = () => {
    setList((old) => [...old, ["New Department", "#35d0ff"]]);
  };

  const removeDepartment = (idx: number) => {
    setList((old) => old.filter((_, i) => i !== idx));
  };

  const jsonValue = JSON.stringify(Object.fromEntries(list));

  return (
    <form {...f.formProps} className="space-y-4">
      <div className="space-y-2">
        <p className="text-xs text-muted">
          Each department gets its own color code, visible on the card&apos;s vertical side band and the photo ring.
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          {list.map(([dName, dColor], i) => (
            <div key={i} className="flex items-center gap-2 rounded-lg border border-line bg-surface p-2">
              <input
                type="color"
                value={dColor}
                onChange={(e) => updateColor(i, e.target.value)}
                className="h-8 w-9 shrink-0 cursor-pointer rounded border border-line p-0.5"
                title={`Pick color for ${dName}`}
              />
              <input
                type="text"
                value={dName}
                onChange={(e) => updateName(i, e.target.value)}
                className={`${inputClass} text-xs font-semibold flex-1 py-1`}
              />
              <button
                type="button"
                onClick={() => removeDepartment(i)}
                className="text-muted hover:text-rose-500 px-1 text-sm font-bold"
                title="Remove department color"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={addDepartment}
          className="rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-hover"
        >
          + Add department
        </button>
      </div>

      <input type="hidden" name="departmentColorsJson" value={jsonValue} />

      {f.state?.error && <Alert kind="error">{f.state.error}</Alert>}
      {f.state?.ok && <Alert kind="success">{f.state.ok}</Alert>}

      <SubmitButton pending={f.pending}>Save Department Colors</SubmitButton>
    </form>
  );
}

type Numbers = {
  sss: string;
  philhealth: string;
  tin: string;
  pagibig: string;
  idIssuedOn: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  bloodType?: string;
};

// HR and Super Admin add/edit details on the back of the ID
export function IdDetailsForm({
  employeeId,
  v,
  validYears,
}: {
  employeeId: string;
  v: Numbers;
  validYears: number;
}) {
  const f = useKeptForm(saveIdDetails.bind(null, employeeId));
  return (
    <form {...f.formProps} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="SSS #" id="sss" inputMode="numeric" defaultValue={v.sss} placeholder="00-0000000-0" maxLength={20} />
        <Field label="PhilHealth #" id="philhealth" inputMode="numeric" defaultValue={v.philhealth} placeholder="00-000000000-0" maxLength={20} />
        <Field label="TIN #" id="tin" inputMode="numeric" defaultValue={v.tin} placeholder="000-000-000-000" maxLength={20} />
        <Field label="Pag-IBIG #" id="pagibig" inputMode="numeric" defaultValue={v.pagibig} placeholder="0000-0000-0000" maxLength={20} />
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Field
          label="Emergency contact name"
          id="emergencyContactName"
          defaultValue={v.emergencyContactName || ""}
          placeholder="Maria Dela Cruz"
        />
        <Field
          label="Emergency contact number"
          id="emergencyContactPhone"
          defaultValue={v.emergencyContactPhone || ""}
          placeholder="0917 000 0000"
        />
        <Field
          label="Blood type"
          id="bloodType"
          defaultValue={v.bloodType || ""}
          placeholder="O+ / A+ / B+ / AB+"
          maxLength={5}
        />
      </div>

      <Field
        label={`ID date issued (valid for ${validYears} ${validYears === 1 ? "year" : "years"})`}
        id="idIssuedOn"
        type="date"
        defaultValue={v.idIssuedOn}
      />
      <p className="text-xs text-muted">Printed on the back of the ID. Only this person and HR see them in full; supervisors see them hidden.</p>
      {f.state?.error && <Alert kind="error">{f.state.error}</Alert>}
      {f.state?.ok && <Alert kind="success">{f.state.ok}</Alert>}
      <SubmitButton pending={f.pending}>Save ID Details</SubmitButton>
    </form>
  );
}
