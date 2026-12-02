"use client";

/* eslint-disable @next/next/no-img-element -- private/dynamic pictures behind verified routes */
import React, { useState, useEffect, useRef, useTransition, useMemo } from "react";
import { useRouter } from "next/navigation";
import type { IdCardData } from "../IdCard";
import { PrintCardBackdropSvg } from "../PrintCardBackdropSvg";
import { saveIdDesign, saveAnnualIdTheme, saveDepartmentColors, uploadPhoto } from "../actions";
import { cleanLogoDataUrl, drawImageContain } from "@/lib/logo-bg-remover";

const STATUS_OPTIONS = [
  "Regular",
  "Probationary",
  "Full-Time Employee",
  "Part-Time",
  "Temporary Employee",
  "Contractual Employee",
  "Project-Based",
  "Seasonal",
  "Casual",
  "Trainee",
  "OJT",
  "Intern",
  "Apprentice",
  "Freelance",
  "Sub-Contractor",
  "Consultant",
  "Retainer",
  "Volunteer",
  "Director",
  "Officer",
  "Incorporator",
  "Board Member",
  "Corporate Secretary",
];

const DEFAULT_DEPTS: [string, string][] = [
  ["Executive / Management", "#ffcf33"],
  ["Engineering", "#35d0ff"],
  ["Information Technology", "#5c7cff"],
  ["Procurement & Bidding", "#ff8a3d"],
  ["Finance & Accounting", "#3dffb0"],
  ["Human Resources", "#ff5aa5"],
  ["Sales & Marketing", "#ff4d4d"],
  ["Operations & Field", "#b5e32f"],
  ["Legal & Compliance", "#d06bff"],
  ["Admin & Support", "#aab6c9"],
];

const DEF_LOGO = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><path d="M20 2 36 11v18L20 38 4 29V11z" fill="none" stroke="#35d0ff" stroke-width="2.6"/><circle cx="20" cy="20" r="8" fill="none" stroke="#fff" stroke-width="3.2"/><path d="m24 24 7 7" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/></svg>'
)}`;

// Generative starfield matching HTML UNI() function
function generateStarfield(seed: number, accent: string) {
  let s = seed;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;

  const stars: { cx: string; cy: string; r: string; opacity: string }[] = [];
  for (let i = 0; i < 150; i++) {
    const r = rnd() < 0.9 ? rnd() * 0.8 + 0.25 : rnd() * 1.3 + 0.9;
    stars.push({
      cx: (rnd() * 280).toFixed(1),
      cy: (rnd() * 440).toFixed(1),
      r: r.toFixed(2),
      opacity: (0.2 + rnd() * 0.7).toFixed(2),
    });
  }

  const spirals: { cx: string; cy: string; r: string; fill: string; opacity: string }[] = [];
  for (let a = 0; a < 2; a++) {
    for (let i = 0; i < 110; i++) {
      const t = i * 0.075;
      const r = 3 + t * 7.5;
      const g = t + a * Math.PI;
      const x = r * Math.cos(g) + (rnd() - 0.5) * 5;
      const y = r * Math.sin(g) + (rnd() - 0.5) * 5;
      spirals.push({
        cx: x.toFixed(1),
        cy: y.toFixed(1),
        r: (rnd() * 0.9 + 0.3).toFixed(2),
        fill: i < 30 ? "#ffe9b0" : accent,
        opacity: Math.max(0.15, 0.9 - i / 130).toFixed(2),
      });
    }
  }

  return { stars, spirals };
}

type AdminModalData = {
  name: string;
  id: string;
  status: string;
  position: string;
  dept: string;
  address: string;
  phone: string;
  hired: string;
  renew: string;
  emergency: string;
  blood: string;
  sss: string;
  tin: string;
  ph: string;
  pg: string;
};

export function QuantumCloudIdStudio({
  initialCard,
  isSuperAdmin,
  canManageTemplate = isSuperAdmin,
  employees,
  currentEmployeeId,
}: {
  initialCard: IdCardData;
  isSuperAdmin: boolean;
  canManageTemplate?: boolean;
  employees?: { id: string; name: string; employeeNo: string; department: string | null; position: string | null }[];
  currentEmployeeId?: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [saveStatus, setSaveStatus] = useState<string | null>(null);

  // Card Appearance States
  const [color1, setColor1] = useState(initialCard.color1 || "#06122e");
  const [color2, setColor2] = useState(initialCard.color2 || "#0b2a5c");
  const [accentColor, setAccentColor] = useState(initialCard.accentColor || "#35d0ff");
  const [fontFamily, setFontFamily] = useState(initialCard.fontFamily || "Orbitron, Eurostile, 'Segoe UI', sans-serif");
  const [fontSize, setFontSize] = useState(initialCard.fontSize || 21);
  const [rawLogo, setRawLogo] = useState(initialCard.logoUrl || DEF_LOGO);
  const [cleanedLogo, setCleanedLogo] = useState<{ forSrc: string; dataUrl: string; hasAlpha: boolean } | null>(null);
  const [logoChangedByUser, setLogoChangedByUser] = useState(false);
  const [photo, setPhoto] = useState(initialCard.photoUrl || "");
  const [signature, setSignature] = useState(initialCard.employeeSignatureUrl || "");
  const [flipped, setFlipped] = useState(false);
  const [uvOn, setUvOn] = useState(false);
  const [logoOutline, setLogoOutline] = useState(false);
  const [maskGov, setMaskGov] = useState(false);
  const [removeLogoBg, setRemoveLogoBg] = useState(true);
  const [noteText, setNoteText] = useState("Best logo: an SVG, PNG, or JPEG up to 10 MB.");

  // Automatically remove square black/white/solid backdrops from any loaded or uploaded company logo
  // so it embeds directly onto the Digital ID card with zero square frame.
  useEffect(() => {
    if (!removeLogoBg || !rawLogo || rawLogo === DEF_LOGO) return;
    let active = true;
    cleanLogoDataUrl(rawLogo).then(({ dataUrl, cleaned, bgType }) => {
      if (!active) return;
      setCleanedLogo({
        forSrc: rawLogo,
        dataUrl: cleaned ? dataUrl : rawLogo,
        hasAlpha: cleaned || bgType === "transparent",
      });
    });
    return () => {
      active = false;
    };
  }, [rawLogo, removeLogoBg]);

  const logo =
    removeLogoBg && rawLogo !== DEF_LOGO && cleanedLogo?.forSrc === rawLogo
      ? cleanedLogo.dataUrl
      : rawLogo;
  const logoHasAlpha =
    rawLogo === DEF_LOGO
      ? true
      : removeLogoBg && cleanedLogo?.forSrc === rawLogo
        ? cleanedLogo.hasAlpha
        : false;

  // Department management: find initialCard.department in DEFAULT_DEPTS or append it
  const initialDepts = useMemo<[string, string][]>(() => {
    const list: [string, string][] = [...DEFAULT_DEPTS];
    if (initialCard.department) {
      const idx = list.findIndex(([d]: [string, string]) => d.toLowerCase() === initialCard.department!.toLowerCase());
      if (idx === -1) {
        list.push([initialCard.department, initialCard.departmentColor || "#35d0ff"]);
      } else if (initialCard.departmentColor) {
        list[idx] = [list[idx][0], initialCard.departmentColor];
      }
    }
    return list;
  }, [initialCard.department, initialCard.departmentColor]);

  const initialDeptIdx = useMemo<number>(() => {
    if (!initialCard.department) return 1;
    const idx = initialDepts.findIndex(([d]: [string, string]) => d.toLowerCase() === initialCard.department!.toLowerCase());
    return idx >= 0 ? idx : 0;
  }, [initialCard.department, initialDepts]);

  const [departments, setDepartments] = useState<[string, string][]>(initialDepts);
  const [curDeptIdx, setCurDeptIdx] = useState(initialDeptIdx);

  // Live Form Data Fields (exact fields from HTML)
  const todayStr = new Date().toISOString().split("T")[0];
  const initHiredDate = initialCard.hireDateIso || (initialCard.hireDate ? new Date(initialCard.hireDate).toISOString().split("T")[0] : todayStr);
  const [companyName, setCompanyName] = useState(initialCard.org || "Quantum Cloud");
  const [companyType, setCompanyType] = useState(initialCard.companyType || "Corporation");

  const fullBackStripText = useMemo(() => {
    const cn = (companyName || "").trim().toUpperCase();
    const ct = (companyType || "").trim().toUpperCase();
    if (!ct) return cn;
    if (cn.endsWith(ct)) return cn;
    return `${cn} ${ct}`;
  }, [companyName, companyType]);
  const [companyAddress, setCompanyAddress] = useState(initialCard.address || "");
  const [employeeName, setEmployeeName] = useState(initialCard.displayName || "");
  const [employeeId, setEmployeeId] = useState(initialCard.employeeNo || "");
  const [position, setPosition] = useState(initialCard.position || "");
  const [homeAddress] = useState(initialCard.contact?.address || "");
  const [contactNo] = useState(initialCard.contact?.phone || "");
  const [employmentStatus, setEmploymentStatus] = useState(initialCard.category || "Regular");
  const [dateHired, setDateHired] = useState(initHiredDate);
  const [emergencyName, setEmergencyName] = useState(initialCard.emergencyContact?.name || "");
  const [emergencyPhone, setEmergencyPhone] = useState(initialCard.emergencyContact?.phone || "");
  const [sssNo, setSssNo] = useState(initialCard.govRaw?.sss || "");
  const [tinNo, setTinNo] = useState(initialCard.govRaw?.tin || "");
  const [philHealthNo, setPhilHealthNo] = useState(initialCard.govRaw?.philhealth || "");
  const [pagIbigNo, setPagIbigNo] = useState(initialCard.govRaw?.pagibig || "");
  const [bloodType, setBloodType] = useState(initialCard.bloodType || "");
  const [shiftStarts, setShiftStarts] = useState(initialCard.shiftStarts || "08:00");
  const [returnPolicy, setReturnPolicy] = useState(
    initialCard.returnPolicy ||
      "If found, please return to Quantum Cloud Corporation at the address on the front. This ID is company property and is not transferable. Report loss to HR right away."
  );

  // Annual Super Admin Year
  const [themeYear, setThemeYear] = useState(initialCard.themeYear || 2026);

  // Card Display Scaling for High Definition & 4K View
  const [cardScale, setCardScale] = useState<number>(1.25);

  // Status options ensuring current status is present
  const allStatusOptions = useMemo<string[]>(() => {
    if (employmentStatus && !STATUS_OPTIONS.includes(employmentStatus)) {
      return [employmentStatus, ...STATUS_OPTIONS];
    }
    return STATUS_OPTIONS;
  }, [employmentStatus]);

  // DTR Kiosk Simulation
  const [currentTimeStr, setCurrentTimeStr] = useState("");
  const [adminPin, setAdminPin] = useState("");
  const [scanResultHtml, setScanResultHtml] = useState("Scan results appear here. The demo admin PIN is 1234.");
  const [adminProfileModal, setAdminProfileModal] = useState<AdminModalData | null>(null);
  const [scanLog, setScanLog] = useState<{ time: string; id: string; name: string; act: string; stt: string; msg: string; res: string; deptColor: string }[]>([]);
  const attendanceStateRef = useRef<Record<string, number>>({});
  const lastScanRef = useRef<Record<string, number>>({});

  // 3D Tilt refs
  const stageRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLElement>(null);

  // Compute renewBy (Dec 31 of current calendar year)
  const renewByDate = new Date(new Date().getFullYear(), 11, 31);
  const renewByStr = renewByDate.toLocaleDateString("en-PH", { year: "numeric", month: "short", day: "numeric" });
  const hiredFormatted = new Date(dateHired).toLocaleDateString("en-PH", { year: "numeric", month: "short", day: "numeric" });

  // Current Department Styling
  const activeDept = departments[curDeptIdx] || departments[0] || ["Engineering", "#35d0ff"];
  const deptColor = activeDept[1];
  const lum = (h: string) => {
    const n = parseInt(h.replace("#", ""), 16);
    return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  };
  const deptTextColor = lum(deptColor) > 0.55 ? "#06122e" : "#ffffff";

  // Fit Name Font Size
  useEffect(() => {
    const el = nameRef.current;
    if (!el) return;
    let s = 26;
    el.style.fontSize = s + "px";
    while (el.scrollWidth > el.clientWidth && s > 13) {
      s--;
      el.style.fontSize = s + "px";
    }
  }, [employeeName]);

  // Live 3D Tilt Loop
  useEffect(() => {
    const stage = stageRef.current;
    const card = cardRef.current;
    if (!stage || !card) return;

    let tx = 0,
      ty = 0,
      cx = 0,
      cy = 0,
      cf = flipped ? 180 : 0,
      hov = false,
      rafId: number;
    const T0 = performance.now();
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const onPointerMove = (e: PointerEvent) => {
      hov = true;
      const r = stage.getBoundingClientRect();
      tx = (e.clientX - r.left) / r.width - 0.5;
      ty = (e.clientY - r.top) / r.height - 0.5;
    };

    const onPointerLeave = () => {
      hov = false;
      tx = 0;
      ty = 0;
    };

    stage.addEventListener("pointermove", onPointerMove);
    stage.addEventListener("pointerleave", onPointerLeave);

    const loop = () => {
      const e0 = (performance.now() - T0) / 1800;
      if (e0 < 1 && !hov && !reducedMotion) {
        tx = Math.sin(e0 * Math.PI * 2) * 0.32 * (1 - e0);
      }
      cx += (tx - cx) * 0.12;
      cy += (ty - cy) * 0.12;
      const targetFl = flipped ? 180 : 0;
      cf += (targetFl - cf) * 0.14;

      const flat = Math.abs(cx) < 0.002 && Math.abs(cy) < 0.002 && Math.abs(cf - targetFl) < 0.05;
      card.style.transform = flat
        ? targetFl === 180
          ? `scale(${cardScale}) rotateY(180deg)`
          : `scale(${cardScale})`
        : `scale(${cardScale}) rotateX(${-cy * 24}deg) rotateY(${cx * 34 + cf}deg)`;

      card.style.setProperty("--gx", `${50 + cx * 110}%`);
      card.style.setProperty("--gy", `${50 + cy * 110}%`);

      setCurrentTimeStr(new Date().toLocaleTimeString());
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    return () => {
      stage.removeEventListener("pointermove", onPointerMove);
      stage.removeEventListener("pointerleave", onPointerLeave);
      cancelAnimationFrame(rafId);
    };
  }, [flipped, cardScale]);

  // Color extraction from logo (match colors to logo)
  const handleMatchColorsToLogo = () => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const c = document.createElement("canvas");
        c.width = c.height = 24;
        const x = c.getContext("2d");
        if (!x) return;
        x.drawImage(img, 0, 0, 24, 24);
        const d = x.getImageData(0, 0, 24, 24).data;
        let r = 0,
          g = 0,
          b = 0,
          n = 0;
        for (let k = 0; k < d.length; k += 4) {
          const m = Math.max(d[k], d[k + 1], d[k + 2]),
            l = Math.min(d[k], d[k + 1], d[k + 2]);
          if (d[k + 3] > 128 && m - l > 40) {
            r += d[k];
            g += d[k + 1];
            b += d[k + 2];
            n++;
          }
        }
        if (!n) return;
        r /= n;
        g /= n;
        b /= n;
        const f = (k: number) => `rgb(${(r * k) | 0},${(g * k) | 0},${(b * k) | 0})`;
        const bo = (k: number) => Math.min(255, (k * 1.5 + 60) | 0);
        setColor1(f(0.13));
        setColor2(f(0.32));
        setAccentColor(`rgb(${bo(r)},${bo(g)},${bo(b)})`);
        setNoteText("Colors matched to logo!");
      } catch {
        // ignore cross-origin canvas security issues
      }
    };
    img.src = logo;
  };

  // Upload Logo with Automatic Smart Square-Background Removal
  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB limit
    if (f.size > MAX_UPLOAD_BYTES) {
      setNoteText("This file is over 10 MB. The maximum logo limit is 10 MB.");
      alert("Company logo file is too large. The limit is 10 MB.");
      return;
    }
    const r = new FileReader();
    r.onload = () => {
      const src = r.result as string;
      const img = new Image();
      img.onload = async () => {
        const W0 = img.naturalWidth,
          H0 = img.naturalHeight;
        setRawLogo(src);
        setLogoChangedByUser(true);
        if (removeLogoBg) {
          const { dataUrl, cleaned, bgType } = await cleanLogoDataUrl(src);
          setCleanedLogo({
            forSrc: src,
            dataUrl: cleaned ? dataUrl : src,
            hasAlpha: cleaned || bgType === "transparent",
          });
          setNoteText(`${W0} × ${H0} px. ${cleaned ? "Square background removed — logo embedded cleanly. Click Save Design to publish." : "Logo loaded with original transparency. Click Save Design to publish."}`);
        } else {
          setCleanedLogo(null);
          setNoteText(`${W0} × ${H0} px. Background kept. Click Save Design to publish.`);
        }
      };
      img.src = src;
    };
    r.readAsDataURL(f);
  };

  // Upload Photo (Automatically syncs to Employee Profile & ID card)
  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 10 * 1024 * 1024) {
      alert("Profile picture is too large. The limit is 10 MB.");
      return;
    }
    const r = new FileReader();
    r.onload = () => {
      const src = r.result as string;
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, 700 / Math.max(img.naturalWidth, img.naturalHeight));
        const cv = document.createElement("canvas");
        cv.width = Math.round(img.naturalWidth * k) || 1;
        cv.height = Math.round(img.naturalHeight * k) || 1;
        const ctx = cv.getContext("2d");
        if (ctx) ctx.drawImage(img, 0, 0, cv.width, cv.height);
        const dataUrl = cv.toDataURL("image/jpeg", 0.9);
        setPhoto(dataUrl);

        // Automatically update the employee's profile photo in the database
        if (currentEmployeeId) {
          const fd = new FormData();
          fd.set("photo", f);
          startTransition(async () => {
            const res = await uploadPhoto(currentEmployeeId, { ok: undefined }, fd);
            if (res && res.error) {
              setNoteText(`Photo upload error: ${res.error}`);
            } else {
              setNoteText("Profile picture saved and synchronized with official Digital ID.");
            }
          });
        }
      };
      img.src = src;
    };
    r.readAsDataURL(f);
  };

  // Upload Signature
  const handleSignatureUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 10 * 1024 * 1024) {
      alert("Signature image is too large. The limit is 10 MB.");
      return;
    }
    const r = new FileReader();
    r.onload = () => {
      const src = r.result as string;
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, 900 / Math.max(img.naturalWidth, img.naturalHeight));
        const cv = document.createElement("canvas");
        cv.width = Math.round(img.naturalWidth * k) || 1;
        cv.height = Math.round(img.naturalHeight * k) || 1;
        const ctx = cv.getContext("2d");
        if (ctx) ctx.drawImage(img, 0, 0, cv.width, cv.height);
        setSignature(cv.toDataURL("image/png"));
      };
      img.src = src;
    };
    r.readAsDataURL(f);
  };

  // DTR Kiosk Simulation Scanner
  const simulateScan = (scannedId: string) => {
    const now = new Date();
    let res = "ok",
      msg = "Valid · DTR saved",
      act = "—",
      stt = "—",
      nm = "—";

    if (scannedId !== employeeId) {
      res = "bad";
      msg = "Rejected · ID not found";
    } else if (now > renewByDate) {
      res = "bad";
      msg = "Rejected · ID needs renewal";
    } else if (lastScanRef.current[scannedId] && now.getTime() - lastScanRef.current[scannedId] < 8000) {
      res = "wn";
      msg = "Duplicate scan ignored";
    } else {
      lastScanRef.current[scannedId] = now.getTime();
      nm = `${employeeName} · ${activeDept[0]}`;
      if (attendanceStateRef.current[scannedId]) {
        const s = Math.round((now.getTime() - attendanceStateRef.current[scannedId]) / 1000);
        act = "TIME OUT";
        stt = `Rendered ${Math.floor(s / 60)}m ${s % 60}s`;
        delete attendanceStateRef.current[scannedId];
      } else {
        attendanceStateRef.current[scannedId] = now.getTime();
        act = "TIME IN";
        const [h, m] = shiftStarts.split(":");
        const d = new Date(now);
        d.setHours(+h, +m + 15, 0, 0);
        stt = now > d ? "Late" : "On time";
      }
    }

    setScanLog((prev) => [
      {
        time: now.toLocaleTimeString(),
        id: scannedId,
        name: nm,
        act,
        stt,
        msg,
        res,
        deptColor,
      },
      ...prev,
    ]);
  };

  // High Definition (300 DPI) Canvas Exporter
  const renderCardToCanvas = async (side: "front" | "back"): Promise<HTMLCanvasElement | null> => {
    if (typeof document !== "undefined" && document.fonts) {
      try {
        await document.fonts.ready;
      } catch {}
    }

    const W = 1200;
    const H = 1880;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    const drawRoundRect = (x: number, y: number, w: number, h: number, r: number) => {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    };

    // Rounded card outline
    drawRoundRect(0, 0, W, H, 85);
    ctx.save();
    ctx.clip();

    // Background gradient
    const bgGrad = ctx.createLinearGradient(0, 0, W * 0.4, H);
    bgGrad.addColorStop(0, color1);
    bgGrad.addColorStop(1, color2);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Accent glows
    const rad1 = ctx.createRadialGradient(W * 0.2, H * 0.12, 10, W * 0.2, H * 0.12, W * 0.65);
    rad1.addColorStop(0, accentColor + "55");
    rad1.addColorStop(1, "transparent");
    ctx.fillStyle = rad1;
    ctx.fillRect(0, 0, W, H);

    const rad2 = ctx.createRadialGradient(W * 0.85, H * 0.65, 10, W * 0.85, H * 0.65, W * 0.7);
    rad2.addColorStop(0, "rgba(140, 70, 255, 0.45)");
    rad2.addColorStop(1, "transparent");
    ctx.fillStyle = rad2;
    ctx.fillRect(0, 0, W, H);

    // Starfield
    ctx.fillStyle = "#ffffff";
    for (const st of stars) {
      ctx.globalAlpha = parseFloat(st.opacity) * 0.85;
      ctx.beginPath();
      ctx.arc((parseFloat(st.cx) / 280) * W, (parseFloat(st.cy) / 440) * H, parseFloat(st.r) * 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1.0;

    const loadImg = (src: string): Promise<HTMLImageElement> =>
      new Promise((resolve, reject) => {
        const i = new Image();
        i.crossOrigin = "anonymous";
        i.onload = () => resolve(i);
        i.onerror = () => reject();
        i.src = src;
      });

    // Ambient Company Logo Watermark on card background
    if (logo) {
      try {
        const wmBg = await loadImg(logo);
        ctx.save();
        ctx.globalAlpha = 0.15;
        drawImageContain(ctx, wmBg, W / 2 - 380, 520, 760, 760);
        ctx.restore();
      } catch {}
    }

    if (side === "front") {
      // Department ribbon left
      ctx.fillStyle = deptColor;
      ctx.fillRect(0, 0, 60, H);
      ctx.save();
      ctx.translate(35, H / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = deptTextColor;
      ctx.font = "bold 36px Rajdhani, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(activeDept[0].toUpperCase(), 0, 0);
      ctx.restore();

      // Position ribbon right
      ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
      ctx.fillRect(W - 60, 0, 60, H);
      ctx.save();
      ctx.translate(W - 25, H / 2);
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 36px Rajdhani, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(position.toUpperCase(), 0, 0);
      ctx.restore();

      // Brand Logo (embedded transparently without square backdrop)
      try {
        const logoImg = await loadImg(logo);
        ctx.save();
        ctx.shadowColor = "rgba(0,0,0,0.45)";
        ctx.shadowBlur = 16;
        drawImageContain(ctx, logoImg, 90, 60, 210, 210);
        ctx.restore();
      } catch {}

      // Brand text
      ctx.fillStyle = "#ffffff";
      ctx.font = "900 66px Orbitron, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(n1, 320, 130);
      ctx.fillStyle = accentColor;
      ctx.fillText(n2, 320 + ctx.measureText(n1 + " ").width, 130);

      ctx.fillStyle = "#cfe3ff";
      ctx.font = "bold 34px Rajdhani, sans-serif";
      ctx.fillText(companyType.toUpperCase(), 320, 180);

      ctx.fillStyle = "#b9c9e6";
      ctx.font = "500 28px Rajdhani, sans-serif";
      ctx.fillText(companyAddress, 320, 225);

      // Photo Frame
      const px = W / 2 - 280;
      const py = 390;
      const pw = 560;
      const ph = 645;
      const pr = 55;

      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,0.7)";
      ctx.shadowBlur = 40;
      ctx.shadowOffsetY = 20;
      ctx.strokeStyle = deptColor;
      ctx.lineWidth = 12;

      drawRoundRect(px, py, pw, ph, pr);
      ctx.stroke();
      ctx.restore();

      ctx.save();
      drawRoundRect(px, py, pw, ph, pr);
      ctx.clip();
      ctx.fillStyle = "#14284f";
      ctx.fillRect(px, py, pw, ph);

      if (photo) {
        try {
          const pImg = await loadImg(photo);
          ctx.drawImage(pImg, px, py, pw, ph);
        } catch {}
      } else {
        ctx.fillStyle = accentColor;
        ctx.font = "bold 150px Orbitron, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(initials, px + pw / 2, py + ph / 2);
      }
      ctx.restore();

      // Employee Name
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 78px Rajdhani, sans-serif";
      ctx.textAlign = "center";
      ctx.shadowColor = "rgba(0,0,0,0.8)";
      ctx.shadowBlur = 15;
      ctx.fillText(employeeName, W / 2, 1110);
      ctx.shadowBlur = 0;

      // QR Code
      const qx = 100;
      const qy = 1200;
      const qw = 460;
      const qh = 460;

      ctx.save();
      ctx.fillStyle = "#ffffff";
      drawRoundRect(qx, qy, qw, qh, 45);
      ctx.fill();
      ctx.restore();

      try {
        const qrImg = await loadImg(initialCard.qr);
        ctx.drawImage(qrImg, qx + 25, qy + 25, qw - 50, qh - 50);
      } catch {}

      // Secure Digital ID caption below QR
      ctx.fillStyle = accentColor;
      ctx.font = "bold 32px Rajdhani, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("SECURE · DIGITAL ID", qx + qw / 2, qy + qh + 45);

      // Prominent Embedded Holographic Company Logo Emblem (Right of QR, no square box)
      if (logo) {
        try {
          const wmLogo = await loadImg(logo);
          // Logo image embedded directly onto card with subtle accent glow
          ctx.save();
          ctx.shadowColor = accentColor;
          ctx.shadowBlur = 28;
          drawImageContain(ctx, wmLogo, 645, 1235, 390, 390);
          ctx.restore();

          // Authentic emblem badge caption
          ctx.fillStyle = accentColor;
          ctx.font = "bold 32px Rajdhani, sans-serif";
          ctx.textAlign = "center";
          ctx.fillText("OFFICIAL CREDENTIAL", 610 + 230, qy + qh + 45);
        } catch {}
      }

      // Category bottom strip
      const stGrad = ctx.createLinearGradient(0, 0, W, 0);
      stGrad.addColorStop(0, "#00b4ff");
      stGrad.addColorStop(0.25, "#7a5cff");
      stGrad.addColorStop(0.5, "#ff3d9a");
      stGrad.addColorStop(0.75, "#ffcf33");
      stGrad.addColorStop(1, "#00b4ff");
      ctx.fillStyle = stGrad;
      ctx.fillRect(0, H - 110, W, 110);

      ctx.fillStyle = "#06122e";
      ctx.font = "900 42px Rajdhani, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText((employmentStatus || "REGULAR").toUpperCase(), W / 2, H - 42);
    } else {
      // BACK:
      // Department ribbon left
      ctx.fillStyle = deptColor;
      ctx.fillRect(0, 0, 60, H);
      ctx.save();
      ctx.translate(35, H / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = deptTextColor;
      ctx.font = "bold 36px Rajdhani, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(activeDept[0].toUpperCase(), 0, 0);
      ctx.restore();

      // Position ribbon right
      ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
      ctx.fillRect(W - 60, 0, 60, H);
      ctx.save();
      ctx.translate(W - 25, H / 2);
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 36px Rajdhani, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(position.toUpperCase(), 0, 0);
      ctx.restore();

      // Top Brand Small
      try {
        const logoImg = await loadImg(logo);
        drawImageContain(ctx, logoImg, W / 2 - 250, 60, 130, 130);
      } catch {}
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 52px Orbitron, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(n1 + " " + n2, W / 2 - 100, 125);
      ctx.fillStyle = "#cfe3ff";
      ctx.font = "bold 30px Rajdhani, sans-serif";
      ctx.fillText(companyType.toUpperCase(), W / 2 - 100, 165);

      // Details Table
      const dx1 = 120;
      const dx2 = W / 2 + 30;

      // Date Hired & Renew By
      ctx.fillStyle = accentColor;
      ctx.font = "bold 34px Rajdhani, sans-serif";
      ctx.fillText("DATE HIRED", dx1, 260);
      ctx.fillText("RENEW BY", dx2, 260);

      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 52px Rajdhani, sans-serif";
      ctx.fillText(hiredFormatted, dx1, 315);
      ctx.fillText(renewByStr, dx2, 315);

      // Emergency Contact
      ctx.fillStyle = accentColor;
      ctx.font = "bold 34px Rajdhani, sans-serif";
      ctx.fillText("EMERGENCY CONTACT", dx1, 410);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 52px Rajdhani, sans-serif";
      ctx.fillText([emergencyName, emergencyPhone].filter(Boolean).join(" · ") || "—", dx1, 465);

      // Government IDs
      ctx.fillStyle = accentColor;
      ctx.font = "bold 34px Rajdhani, sans-serif";
      ctx.fillText("SSS NO.", dx1, 560);
      ctx.fillText("TIN NO.", dx2, 560);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 50px ui-monospace, Menlo, monospace";
      ctx.fillText(sssNo, dx1, 615);
      ctx.fillText(tinNo, dx2, 615);

      ctx.fillStyle = accentColor;
      ctx.font = "bold 34px Rajdhani, sans-serif";
      ctx.fillText("PHILHEALTH NO.", dx1, 710);
      ctx.fillText("PAG-IBIG NO.", dx2, 710);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 50px ui-monospace, Menlo, monospace";
      ctx.fillText(philHealthNo, dx1, 765);
      ctx.fillText(pagIbigNo, dx2, 765);

      // Blood type
      ctx.fillStyle = accentColor;
      ctx.font = "bold 34px Rajdhani, sans-serif";
      ctx.fillText("BLOOD TYPE", dx1, 860);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 56px Rajdhani, sans-serif";
      ctx.fillText(bloodType || "—", dx1, 915);

      // Return policy box
      const rx = 100;
      const ry = 990;
      const rw = W - 200;
      const rh = 280;

      ctx.save();
      ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
      ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
      ctx.lineWidth = 3;
      drawRoundRect(rx, ry, rw, rh, 30);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = accentColor;
      ctx.font = "bold 36px Rajdhani, sans-serif";
      ctx.fillText("RETURN POLICY", rx + 30, ry + 55);

      ctx.fillStyle = "#cfe0f7";
      ctx.font = "400 36px Rajdhani, sans-serif";
      const words = returnPolicy.split(" ");
      let line = "";
      let ly = ry + 115;
      for (const w of words) {
        const testLine = line + w + " ";
        if (ctx.measureText(testLine).width > rw - 60 && line !== "") {
          ctx.fillText(line, rx + 30, ly);
          line = w + " ";
          ly += 48;
        } else {
          line = testLine;
        }
      }
      ctx.fillText(line, rx + 30, ly);

      // Signature Box
      const sx = 100;
      const sy = 1320;
      const sw = W - 200;
      const sh = 200;

      ctx.save();
      ctx.fillStyle = "#ffffff";
      drawRoundRect(sx, sy, sw, sh, 25);
      ctx.fill();
      ctx.restore();

      if (signature) {
        try {
          const sigImg = await loadImg(signature);
          ctx.drawImage(sigImg, sx + 50, sy + 15, sw - 100, sh - 30);
        } catch {}
      }

      ctx.fillStyle = "#8a94a8";
      ctx.font = "bold 32px Rajdhani, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("SIGNATURE OF EMPLOYEE", W / 2, sy + sh + 45);

      // Bottom rainbow strip
      const stGrad = ctx.createLinearGradient(0, 0, W, 0);
      stGrad.addColorStop(0, "#00b4ff");
      stGrad.addColorStop(0.25, "#7a5cff");
      stGrad.addColorStop(0.5, "#ff3d9a");
      stGrad.addColorStop(0.75, "#ffcf33");
      stGrad.addColorStop(1, "#00b4ff");
      ctx.fillStyle = stGrad;
      ctx.fillRect(0, H - 110, W, 110);

      ctx.fillStyle = "#06122e";
      ctx.font = "900 40px Rajdhani, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(fullBackStripText, W / 2, H - 42);
    }

    ctx.restore();
    return canvas;
  };

  // High Definition (300 DPI) Exporters
  const handleExportHd = async (side: "front" | "back") => {
    const canvas = await renderCardToCanvas(side);
    if (!canvas) return;
    const dataUrl = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `${companyName.replace(/\s+/g, "_")}_${employeeId}_${side.toUpperCase()}_300DPI_HD.png`;
    a.click();
  };

  const handleExportCombinedHd = async () => {
    const W_SINGLE = 1200;
    const H_SINGLE = 1880;
    const GAP = 120;
    const MARGIN = 100;
    const TOTAL_W = MARGIN * 2 + W_SINGLE * 2 + GAP;
    const TOTAL_H = MARGIN * 2 + H_SINGLE;

    const canvasFront = await renderCardToCanvas("front");
    const canvasBack = await renderCardToCanvas("back");
    if (!canvasFront || !canvasBack) return;

    const combined = document.createElement("canvas");
    combined.width = TOTAL_W;
    combined.height = TOTAL_H;
    const cctx = combined.getContext("2d");
    if (!cctx) return;

    // Dark sleek presentation mat
    cctx.fillStyle = "#030816";
    cctx.fillRect(0, 0, TOTAL_W, TOTAL_H);

    // Draw Front & Back cards
    cctx.drawImage(canvasFront, MARGIN, MARGIN, W_SINGLE, H_SINGLE);
    cctx.drawImage(canvasBack, MARGIN + W_SINGLE + GAP, MARGIN, W_SINGLE, H_SINGLE);

    const dataUrl = combined.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `${companyName.replace(/\s+/g, "_")}_${employeeId}_FULL_BADGE_300DPI_HD.png`;
    a.click();
  };
  const handleSaveToDatabase = () => {
    startTransition(async () => {
      setSaveStatus("Saving ID design and department colors...");
      try {
        const fd = new FormData();
        fd.set("title", "EMPLOYEE ID");
        fd.set("companyType", companyType);
        fd.set("address", companyAddress);
        fd.set("returnPolicy", returnPolicy);
        fd.set("terms", initialCard.terms.join("\n"));
        fd.set("validYears", "2");
        fd.set("showPosition", "on");
        fd.set("showDepartment", "on");
        fd.set("showHireDate", "on");
        fd.set("showEmployeeNo", "on");

        // Persist the background-removed transparent PNG logo whenever the user uploaded a logo
        // or the loaded company logo was auto-cleaned to transparent PNG.
        if (logo && logo.startsWith("data:image/png;base64,") && (logoChangedByUser || removeLogoBg)) {
          const resp = await fetch(logo);
          const blob = await resp.blob();
          fd.set("logo", new File([blob], "company-logo.png", { type: "image/png" }));
        }

        await saveIdDesign({ ok: undefined }, fd);

        // Save Department Colors
        const deptFd = new FormData();
        const mapping: Record<string, string> = {};
        departments.forEach(([name, col]) => {
          mapping[name] = col;
        });
        deptFd.set("departmentColorsJson", JSON.stringify(mapping));
        deptFd.set("colorsJson", JSON.stringify(mapping));
        await saveDepartmentColors({ ok: undefined }, deptFd);

        // If Super Admin, save annual theme
        if (isSuperAdmin) {
          const themeFd = new FormData();
          themeFd.set("themeYear", String(themeYear));
          themeFd.set("color1", color1);
          themeFd.set("color2", color2);
          themeFd.set("accentColor", accentColor);
          themeFd.set("fontFamily", fontFamily);
          themeFd.set("fontSize", String(fontSize));
          await saveAnnualIdTheme({ ok: undefined }, themeFd);
        }

        setSaveStatus("Official Digital ID Design published & saved successfully!");
      } catch (err: unknown) {
        setSaveStatus(`Error saving: ${err instanceof Error ? err.message : String(err)}`);
      }
    });
  };

  let cleanOrg = companyName.trim();
  cleanOrg = cleanOrg.replace(/\s+(Corporation|Corp\.?|Inc\.?|Incorporated|Company|Co\.?|Ltd\.?)\s*$/i, "").trim();
  const nameParts = cleanOrg.toUpperCase().split(/\s+/).filter(Boolean);
  const n1 = nameParts[0] || "QUANTUM";
  const n2 = nameParts.slice(1).join(" ") || "CLOUD";
  const initials = employeeName
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase() || "JD";

  const microText = (`${employeeId} · ${companyName.toUpperCase()} · ${employeeName.toUpperCase()} · `).repeat(14);
  const { stars, spirals } = generateStarfield(7, accentColor);

  return (
    <div className="quantum-id-studio space-y-6">
      {/* Exact Scoped CSS from Quantum Cloud ID Studio HTML */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Orbitron:wght@700;900&family=Cinzel:wght@700;900&family=Michroma&family=Rajdhani:wght@500;600;700&display=swap');

        .quantum-id-studio {
          --bg: #eef2f7;
          --fg: #0b1730;
          --mut: #5b6b85;
          --pn: #fff;
          --bd: #d5dce8;
          --ac: ${accentColor};
          font: 15px/1.5 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
        }

        .dark .quantum-id-studio {
          --bg: #080d1b;
          --fg: #e6edf8;
          --mut: #8fa0bd;
          --pn: #111a30;
          --bd: #24304d;
        }

        .quantum-id-studio .grid-layout {
          display: grid;
          grid-template-columns: minmax(320px, 1fr) minmax(300px, 1fr);
          gap: 18px;
        }
        @media(max-width: 860px) {
          .quantum-id-studio .grid-layout {
            grid-template-columns: 1fr;
          }
        }

        .quantum-id-studio .panel {
          background: var(--pn);
          border: 1px solid var(--bd);
          border-radius: 14px;
          padding: 16px;
        }

        .quantum-id-studio .stage {
          perspective: 1400px;
          display: flex;
          justify-content: center;
          padding: 26px 0;
          min-height: 520px;
          background: radial-gradient(circle at 50% 40%, rgba(120, 150, 255, .18), transparent 65%);
          border-radius: 12px;
          user-select: none;
        }

        .quantum-id-studio .card {
          width: 280px;
          height: 440px;
          position: relative;
          transform-style: preserve-3d;
          --c1: ${color1};
          --c2: ${color2};
          --ac: ${accentColor};
          --dc: ${deptColor};
          --dt: ${deptTextColor};
          --gx: 50%;
          --gy: 50%;
          --fs: ${fontSize};
          --fn: ${fontFamily};
          --m: url("${logo}");
          font-family: Rajdhani, "Segoe UI", system-ui, sans-serif;
          will-change: transform;
        }

        .quantum-id-studio .slab {
          position: absolute;
          inset: 0;
          border-radius: 20px;
          background: #0a1226;
          border: 1px solid rgba(255, 255, 255, .18);
          outline: 1px solid rgba(255, 255, 255, 0.06);
          pointer-events: none;
        }

        .quantum-id-studio .face {
          position: absolute;
          inset: 0;
          border-radius: 20px;
          overflow: hidden;
          backface-visibility: hidden;
          -webkit-backface-visibility: hidden;
          transform-style: preserve-3d;
          color: #eaf6ff;
          -webkit-font-smoothing: antialiased;
          -moz-osx-font-smoothing: grayscale;
          text-rendering: optimizeLegibility;
          image-rendering: -webkit-optimize-contrast;
          background:
            radial-gradient(ellipse at 18% 12%, color-mix(in srgb, var(--ac) 30%, transparent), transparent 55%),
            radial-gradient(ellipse at 88% 62%, rgba(140, 70, 255, .32), transparent 58%),
            radial-gradient(ellipse at 30% 98%, rgba(255, 70, 150, .22), transparent 52%),
            linear-gradient(165deg, var(--c1), var(--c2));
          box-shadow:
            0 0 0 1px rgba(255, 255, 255, .2) inset,
            0 20px 45px -10px rgba(0, 0, 0, .7),
            0 0 35px -5px color-mix(in srgb, var(--ac) 35%, transparent);
        }

        .quantum-id-studio .front {
          transform: translateZ(4px);
        }

        .quantum-id-studio .back {
          transform: rotateY(180deg) translateZ(4px);
        }

        .quantum-id-studio .gu {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          pointer-events: none;
        }

        .quantum-id-studio .glare {
          position: absolute;
          inset: 0;
          pointer-events: none;
          background: radial-gradient(circle at var(--gx) var(--gy), rgba(255, 255, 255, .3), transparent 45%);
          mix-blend-mode: overlay;
        }

        .quantum-id-studio .holo,
        .quantum-id-studio .hl {
          background: linear-gradient(115deg, #ff3d9a, #ffd23d, #3dffd2, #5c7cff, #ff3d9a, #ffd23d);
          background-size: 300% 300%;
          background-position: var(--gx) var(--gy);
        }

        .quantum-id-studio .holo {
          position: absolute;
          inset: 0;
          mix-blend-mode: color-dodge;
          opacity: .28;
          pointer-events: none;
        }

        .quantum-id-studio .hl {
          position: absolute;
          right: 6px;
          top: 262px;
          width: 128px;
          height: 128px;
          -webkit-mask: var(--m) center/contain no-repeat;
          mask: var(--m) center/contain no-repeat;
          opacity: .4;
          pointer-events: none;
        }

        .quantum-id-studio .card[data-a="0"] .hl {
          display: none;
        }

        .quantum-id-studio .brand {
          position: absolute;
          left: 20px;
          right: 20px;
          top: 14px;
          display: flex;
          gap: 10px;
          align-items: center;
          transform: translateZ(22px);
          max-height: 76px;
        }

        .quantum-id-studio .lgw {
          width: 76px;
          height: 76px;
          flex: none;
        }

        .quantum-id-studio .lgw img {
          width: 100%;
          height: 100%;
          object-fit: contain;
          display: block;
          filter: drop-shadow(0 3px 6px rgba(0, 0, 0, .5));
        }

        .quantum-id-studio .card[data-o="true"] .lgw img {
          filter: drop-shadow(0 0 1.5px #fff) drop-shadow(0 0 1.5px #fff) drop-shadow(0 3px 6px rgba(0, 0, 0, .5));
        }

        .quantum-id-studio .co {
          display: flex;
          flex-direction: column;
          line-height: 1.05;
        }

        .quantum-id-studio .co span,
        .quantum-id-studio .co em {
          display: block;
          font: 900 calc(min(var(--fs) * 1px, 17px)) / 1.05 var(--fn);
          letter-spacing: .05em;
          font-style: normal;
          filter: drop-shadow(0 2px 5px rgba(0, 0, 0, .55));
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          max-width: 144px;
        }

        .quantum-id-studio .co span {
          background: linear-gradient(180deg, #fff, #b9d3ff);
          -webkit-background-clip: text;
          background-clip: text;
          color: transparent;
        }

        .quantum-id-studio .co em {
          color: var(--ac);
        }

        .quantum-id-studio .cs {
          font: 700 8.5px / 1 Rajdhani, sans-serif;
          letter-spacing: .4em;
          color: #cfe3ff;
          margin-top: 3px;
          text-transform: uppercase;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          max-width: 144px;
        }

        .quantum-id-studio .ad {
          font: 500 7.5px / 1.2 Rajdhani, sans-serif;
          letter-spacing: .03em;
          color: #b9c9e6;
          margin-top: 2px;
          max-width: 144px;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }

        .quantum-id-studio .brand.sm {
          top: 12px;
          left: 0;
          right: 0;
          justify-content: center;
          gap: 8px;
        }

        .quantum-id-studio .brand.sm .lgw {
          width: 40px;
          height: 40px;
        }

        .quantum-id-studio .brand.sm .co span,
        .quantum-id-studio .brand.sm .co em {
          display: inline;
          font-size: calc(var(--fs) * .62px);
        }

        .quantum-id-studio .brand.sm .cs {
          margin-top: 3px;
          letter-spacing: .4em;
          font-size: 7.5px;
        }

        .quantum-id-studio .photo {
          position: absolute;
          left: 50%;
          margin-left: -66px;
          top: 94px;
          width: 132px;
          height: 152px;
          border-radius: 14px;
          border: 3px solid var(--dc, var(--ac));
          background: #14284f;
          display: grid;
          place-items: center;
          font: 700 36px Orbitron, sans-serif;
          color: var(--ac);
          transform: translateZ(30px);
          box-shadow: 0 14px 28px rgba(0, 0, 0, .6), 0 0 0 1px rgba(255, 255, 255, 0.25) inset, 0 0 24px color-mix(in srgb, var(--dc, var(--ac)) 45%, transparent);
          overflow: hidden;
          position: relative;
        }

        .quantum-id-studio .photo img.photo-img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
          image-rendering: -webkit-optimize-contrast;
          image-rendering: crisp-edges;
          transform: scale(1.02);
        }

        .quantum-id-studio .photo-glass {
          position: absolute;
          inset: 0;
          pointer-events: none;
          background: linear-gradient(135deg, rgba(255,255,255,0.2) 0%, transparent 45%, rgba(255,255,255,0.1) 70%, transparent 100%);
          mix-blend-mode: overlay;
        }

        .quantum-id-studio .qrb {
          position: absolute;
          left: 22px;
          top: 280px;
          width: 110px;
          height: 110px;
          background: #fff;
          border-radius: 12px;
          padding: 6px;
          transform: translateZ(26px);
          box-shadow: 0 14px 26px rgba(0, 0, 0, .5);
          image-rendering: crisp-edges;
          image-rendering: pixelated;
        }

        .quantum-id-studio .qrb svg,
        .quantum-id-studio .qrb img {
          width: 100%;
          height: 100%;
          display: block;
        }

        .quantum-id-studio .live {
          position: absolute;
          left: 22px;
          top: 393px;
          width: 110px;
          text-align: center;
          font: 700 7.5px Rajdhani, sans-serif;
          letter-spacing: .22em;
          color: var(--ac);
          transform: translateZ(12px);
        }

        .quantum-id-studio .nm {
          position: absolute;
          left: 22px;
          right: 22px;
          top: 252px;
          text-align: center;
          transform: translateZ(24px);
        }

        .quantum-id-studio .nm b.nb {
          display: block;
          font: 700 24px / 1.1 Rajdhani, sans-serif;
          letter-spacing: .03em;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          text-shadow: 0 2px 8px rgba(0, 0, 0, .5);
        }

        .quantum-id-studio .inf {
          position: absolute;
          left: 146px;
          right: 20px;
          top: 294px;
          transform: translateZ(24px);
          text-shadow: 0 1px 4px rgba(0, 0, 0, .65);
        }

        .quantum-id-studio .inf small {
          display: block;
          font: 700 8.5px / 1 Rajdhani, sans-serif;
          letter-spacing: .16em;
          color: var(--ac);
          margin-top: 7px;
        }

        .quantum-id-studio .inf small:first-child {
          margin-top: 0;
        }

        .quantum-id-studio .inf b {
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
          font: 700 15px / 1.15 Rajdhani, sans-serif;
          margin-top: 2px;
        }

        .quantum-id-studio .inf b.m {
          display: block;
          white-space: nowrap;
          text-overflow: ellipsis;
          font: 700 12px ui-monospace, Menlo, Consolas, monospace;
          letter-spacing: .03em;
        }

        .quantum-id-studio .inf b.rv {
          font-size: 13px;
        }

        .quantum-id-studio .micro {
          position: absolute;
          left: 0;
          right: 0;
          font-size: 4px;
          letter-spacing: .05em;
          white-space: nowrap;
          overflow: hidden;
          color: var(--ac);
          opacity: .8;
          line-height: 1;
          pointer-events: none;
        }

        .quantum-id-studio .strip {
          position: absolute;
          left: 0;
          right: 0;
          bottom: 0;
          height: 28px;
          background: linear-gradient(90deg, #00b4ff, #7a5cff, #ff3d9a, #ffcf33, #00e0b0, #00b4ff);
          display: flex;
          align-items: center;
          justify-content: center;
          font: 700 8.5px Rajdhani, sans-serif;
          letter-spacing: .12em;
          color: #06122e;
          transform: translateZ(8px);
          text-transform: uppercase;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          padding: 0 16px;
          box-sizing: border-box;
        }

        .quantum-id-studio .uv {
          position: absolute;
          opacity: 0;
          transition: opacity .4s ease;
          color: #b6ff4d;
          text-shadow: 0 0 12px #7dff00;
          font-weight: 700;
          pointer-events: none;
          transform: translateZ(20px);
        }

        .quantum-id-studio .stage.uvon .uv {
          opacity: 1;
          filter: brightness(2.4);
        }

        .quantum-id-studio .stage.uvon .face {
          filter: brightness(.5) saturate(1.3);
        }

        .quantum-id-studio .uvl {
          right: 6px;
          top: 262px;
          width: 128px;
          height: 128px;
        }

        .quantum-id-studio .uvl span {
          display: block;
          width: 100%;
          height: 100%;
          background: #b6ff4d;
          -webkit-mask: var(--m) center/contain no-repeat;
          mask: var(--m) center/contain no-repeat;
        }

        .quantum-id-studio .stage.uvon .uvl {
          filter: brightness(1.6) drop-shadow(0 0 8px #7dff00) drop-shadow(0 0 18px #7dff00);
        }

        .quantum-id-studio .bg {
          position: absolute;
          left: 22px;
          right: 22px;
          top: 60px;
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 5px 10px;
          transform: translateZ(10px);
        }

        .quantum-id-studio .bg div {
          min-width: 0;
        }

        .quantum-id-studio .bg small,
        .quantum-id-studio .rt small {
          display: block;
          font: 700 8.5px Rajdhani, sans-serif;
          letter-spacing: .16em;
          color: var(--ac);
        }

        .quantum-id-studio .bg b {
          display: block;
          font: 600 13px / 1.2 Rajdhani, sans-serif;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .quantum-id-studio .bg .s2 {
          grid-column: span 2;
        }

        .quantum-id-studio .bg i {
          font: italic 500 9px Rajdhani, sans-serif;
          color: #b9c9e6;
        }

        .quantum-id-studio .rt {
          position: absolute;
          left: 20px;
          right: 20px;
          top: 272px;
          padding: 6px 9px;
          border: 1px solid rgba(255, 255, 255, .2);
          border-radius: 8px;
          background: rgba(0, 0, 0, .22);
          font-size: 9px;
          line-height: 1.3;
          color: #cfe0f7;
          transform: translateZ(10px);
          box-sizing: border-box;
          z-index: 10;
        }

        .quantum-id-studio .sgp {
          position: absolute;
          left: 20px !important;
          right: 20px !important;
          width: 240px !important;
          max-width: calc(100% - 40px) !important;
          top: 344px;
          height: 46px;
          background: #ffffff;
          border-radius: 6px;
          overflow: hidden !important;
          transform: none !important;
          box-sizing: border-box !important;
          z-index: 10;
        }

        .quantum-id-studio .sgp img {
          width: 100%;
          height: 100%;
          object-fit: contain;
          mix-blend-mode: multiply;
        }

        .quantum-id-studio .sgp:after {
          content: "";
          position: absolute;
          left: 10px;
          right: 10px;
          bottom: 8px;
          border-bottom: 1px solid #8a94a8;
        }

        .quantum-id-studio .sgl {
          position: absolute;
          left: 20px !important;
          right: 20px !important;
          width: 240px !important;
          max-width: calc(100% - 40px) !important;
          top: 393px;
          text-align: center;
          font: 700 8.5px Rajdhani, sans-serif;
          letter-spacing: .24em;
          color: #9fb4d8;
          transform: none !important;
          box-sizing: border-box !important;
        }

        .quantum-id-studio .dband {
          position: absolute;
          left: 0;
          top: 0;
          bottom: 0;
          width: 14px;
          background: var(--dc, var(--ac));
          display: flex;
          align-items: center;
          justify-content: center;
          transform: translateZ(6px);
          box-shadow: 2px 0 10px rgba(0, 0, 0, .35);
        }

        .quantum-id-studio .dband span {
          writing-mode: vertical-rl;
          transform: rotate(180deg);
          font: 700 8.5px Rajdhani, sans-serif;
          letter-spacing: .3em;
          color: var(--dt, #06122e);
          white-space: nowrap;
          text-transform: uppercase;
        }

        .quantum-id-studio .dband.pb {
          left: auto;
          right: 0;
          background: color-mix(in srgb, var(--dc, var(--ac)) 55%, #000);
          box-shadow: -2px 0 10px rgba(0, 0, 0, .35);
        }

        .quantum-id-studio .dband.pb span {
          transform: none;
          color: #fff;
        }

        .quantum-id-studio .tw {
          animation: tw 5s ease-in-out infinite alternate;
        }

        @keyframes tw {
          to {
            opacity: .45;
          }
        }

        /* Form & Component controls */
        .quantum-id-studio button,
        .quantum-id-studio .fb {
          font: inherit;
          font-size: 13.5px;
          cursor: pointer;
          border: 1px solid var(--bd);
          background: var(--pn);
          color: var(--fg);
          padding: 7px 12px;
          border-radius: 9px;
          display: inline-block;
          transition: all 0.15s ease;
        }
        .quantum-id-studio button:hover,
        .quantum-id-studio .fb:hover {
          opacity: 0.9;
        }
        .quantum-id-studio .pri {
          background: var(--ac);
          color: #04111f;
          border-color: transparent;
          font-weight: 600;
        }
        .quantum-id-studio label {
          display: block;
          font-size: 12px;
          color: var(--mut);
          margin: 7px 0 3px;
        }
        .quantum-id-studio input[type=text],
        .quantum-id-studio input[type=time],
        .quantum-id-studio input[type=date],
        .quantum-id-studio select,
        .quantum-id-studio textarea {
          width: 100%;
          font: inherit;
          padding: 7px 10px;
          border-radius: 8px;
          border: 1px solid var(--bd);
          background: var(--bg);
          color: var(--fg);
        }
        .quantum-id-studio .sws {
          width: 28px;
          height: 28px;
          border-radius: 50%;
          padding: 0;
          border: 2px solid var(--bd);
        }
        .quantum-id-studio .two {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 0 8px;
        }
        .quantum-id-studio .row {
          display: flex;
          gap: 7px;
          flex-wrap: wrap;
          margin: 8px 0;
          align-items: center;
        }
        .quantum-id-studio .row.c {
          justify-content: center;
        }
        .quantum-id-studio .sub {
          color: var(--mut);
          font-size: 13px;
          margin: 2px 0;
        }
        .quantum-id-studio .clk {
          font: 600 26px ui-monospace, Menlo, Consolas, monospace;
        }
        .quantum-id-studio table {
          width: 100%;
          border-collapse: collapse;
          font-size: 13px;
        }
        .quantum-id-studio th,
        .quantum-id-studio td {
          text-align: left;
          padding: 6px 8px;
          border-bottom: 1px solid var(--bd);
          white-space: nowrap;
        }
        .quantum-id-studio .ok {
          color: #18a36b;
          font-weight: 600;
        }
        .quantum-id-studio .bad {
          color: #e0455a;
          font-weight: 600;
        }
        .quantum-id-studio .wn {
          color: #d98a00;
          font-weight: 600;
        }
        .quantum-id-studio .lr {
          display: grid;
          grid-template-columns: 44px 1fr auto auto;
          gap: 6px;
          margin: 5px 0;
          align-items: center;
        }
        .quantum-id-studio .lr input[type=color] {
          width: 44px;
          height: 34px;
          padding: 2px;
          border: 1px solid var(--bd);
          border-radius: 8px;
          background: var(--bg);
        }

        @media screen {
          .id-card-print-area {
            display: none !important;
          }
        }

        @media print {
          @page {
            size: A4 landscape;
            margin: 12mm;
          }

          html, body {
            background: #ffffff !important;
            color: #000000 !important;
            margin: 0 !important;
            padding: 0 !important;
            width: 100% !important;
            height: auto !important;
            min-height: auto !important;
            overflow: visible !important;
          }

          body * {
            visibility: hidden !important;
          }

          header, nav, aside, footer, .panel, .grid-layout, .row, button, input, select, .stage {
            display: none !important;
          }

          .id-card-print-area,
          .id-card-print-area * {
            visibility: visible !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }

          .id-card-print-area {
            position: fixed !important;
            left: 0 !important;
            top: 0 !important;
            width: 100vw !important;
            height: 100vh !important;
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
            background: #ffffff !important;
            z-index: 99999999 !important;
          }

          .id-card-print-area .print-sheet-center {
            display: flex !important;
            flex-direction: row !important;
            gap: 18mm !important;
            align-items: center !important;
            justify-content: center !important;
          }

          .id-card-print-area .print-card-box {
            width: 280px !important;
            height: 440px !important;
            border-radius: 18px !important;
            overflow: hidden !important;
            box-shadow: 0 0 0 1px #cbd5e1 !important;
            page-break-inside: avoid !important;
            break-inside: avoid !important;
            transform: none !important;
          }

          .id-card-print-area .face,
          .id-card-print-area .front,
          .id-card-print-area .back {
            position: relative !important;
            width: 280px !important;
            height: 440px !important;
            border-radius: 18px !important;
            transform: none !important;
            backface-visibility: visible !important;
            -webkit-backface-visibility: visible !important;
            color: #eaf6ff !important;
            box-shadow: none !important;
          }

          /* background-clip: text prints hollow/transparent in browser print engines; render crisp bright white instead */
          .id-card-print-area .co span {
            background: none !important;
            -webkit-background-clip: border-box !important;
            background-clip: border-box !important;
            color: #eaf6ff !important;
          }

          .id-card-print-area .photo-glass,
          .id-card-print-area .glare,
          .id-card-print-area .holo {
            mix-blend-mode: normal !important;
          }
        }
      `}</style>

      {/* Top Banner and Save Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-surface p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <h1 className="text-xl font-bold text-ink">Quantum Cloud ID Studio</h1>
            <p className="text-xs text-muted">
              100% faithful 3D holographic credential engine. Live populated from employee profile with enterprise database sync.
            </p>
          </div>
          {employees && employees.length > 0 && (
            <div className="flex items-center gap-2 pl-3 border-l border-line">
              <label htmlFor="employee-switcher" className="text-xs font-semibold text-muted whitespace-nowrap">
                Employee Profile:
              </label>
              <select
                id="employee-switcher"
                value={currentEmployeeId ?? ""}
                onChange={(e) => {
                  router.push(`/id?employee=${encodeURIComponent(e.target.value)}`);
                }}
                className="text-xs font-semibold rounded-lg border border-line bg-surface px-3 py-1.5 text-ink shadow-xs focus:outline-none focus:ring-1 focus:ring-brand"
              >
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name} ({emp.employeeNo}){emp.department ? ` · ${emp.department}` : ""}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {saveStatus && (
            <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              {saveStatus}
            </span>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="font-bold text-xs px-3 py-2 rounded-lg border border-line bg-surface hover:bg-bg text-ink transition shadow-xs flex items-center gap-1.5"
            title="Prints only the Front and Back of the ID Badge"
          >
            <span>🖨️</span> Print ID Badge (CR80)
          </button>
          <button
            type="button"
            onClick={() => handleExportHd("front")}
            className="font-bold text-xs px-3 py-2 rounded-lg border border-brand/40 bg-brand text-white hover:bg-brand/90 transition shadow-xs flex items-center gap-1.5"
            title="Download Front 300 DPI Ultra-HD PNG"
          >
            <span>⬇️</span> Front (HD)
          </button>
          <button
            type="button"
            onClick={() => handleExportHd("back")}
            className="font-bold text-xs px-3 py-2 rounded-lg border border-brand/40 bg-surface hover:bg-bg text-ink transition shadow-xs flex items-center gap-1.5"
            title="Download Back 300 DPI Ultra-HD PNG"
          >
            <span>⬇️</span> Back (HD)
          </button>
          <button
            type="button"
            onClick={handleExportCombinedHd}
            className="font-bold text-xs px-3 py-2 rounded-lg border border-amber-500/50 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 transition shadow-xs flex items-center gap-1.5"
            title="Download Full Front + Back Combined Badge in 300 DPI Ultra-HD"
          >
            <span>🌟</span> Full Badge (Front + Back HD)
          </button>
          {canManageTemplate ? (
            <button
              type="button"
              onClick={handleSaveToDatabase}
              disabled={isPending}
              className="pri font-bold text-xs px-3 py-2 rounded-lg"
            >
              {isPending ? "Saving Design..." : "💾 Save Design"}
            </button>
          ) : (
            <span className="rounded-lg border border-line bg-surface px-3 py-2 text-xs font-semibold text-muted shadow-xs">
              🔒 Template Locked (Authorized Managers Only)
            </span>
          )}
        </div>
      </div>

      {/* Main 2-Column Studio Grid */}
      <div className="grid-layout">
        {/* Left Column: 3D Stage */}
        <section className="panel">
          <div className={`stage ${uvOn ? "uvon" : ""}`} ref={stageRef}>
            <div
              className="card"
              ref={cardRef}
              data-a={logo && logoHasAlpha ? "1" : "0"}
              data-o={logoOutline ? "true" : undefined}
            >
              {/* 6 Physical Depth Slabs */}
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div
                  key={i}
                  className="slab"
                  style={{ transform: `translateZ(${i - 3.5}px)` }}
                />
              ))}

              {/* FRONT FACE */}
              <div className="face front">
                {/* Department Ribbon */}
                <div className="dband">
                  <span>{activeDept[0]}</span>
                </div>
                {/* Position Ribbon */}
                <div className="dband pb">
                  <span>{position}</span>
                </div>

                {/* Starfield */}
                <svg className="gu" viewBox="0 0 280 440">
                  <g className="tw">
                    {stars.map((st, i) => (
                      <circle key={i} cx={st.cx} cy={st.cy} r={st.r} fill="#fff" opacity={st.opacity} />
                    ))}
                  </g>
                  <g transform="translate(205 335) rotate(-28) scale(1 .5)">
                    {spirals.map((sp, i) => (
                      <circle key={i} cx={sp.cx} cy={sp.cy} r={sp.r} style={{ fill: sp.fill }} opacity={sp.opacity} />
                    ))}
                    <circle r="5" fill="#fff" opacity=".85" />
                  </g>
                </svg>

                {/* Microtext */}
                <div className="micro" style={{ top: 0 }}>
                  {microText}
                </div>
                <div className="micro" style={{ top: "434px" }}>
                  {microText}
                </div>

                {/* Ambient Company Logo Background Watermark on Front */}
                {logo && (
                  <div
                    style={{
                      position: "absolute",
                      left: "50%",
                      top: "52%",
                      transform: "translate(-50%, -50%)",
                      width: "210px",
                      height: "210px",
                      pointerEvents: "none",
                      opacity: 0.16,
                      zIndex: 1,
                    }}
                  >
                    <img
                      src={logo}
                      alt=""
                      style={{ width: "100%", height: "100%", objectFit: "contain" }}
                    />
                  </div>
                )}

                {/* Hologram & UV seals */}
                <div className="hl" />
                <div className="uv uvl">
                  <span />
                </div>

                {/* Brand */}
                <div className="brand">
                  <div className="lgw">
                    <img className="lg" src={logo} alt="Company logo" />
                  </div>
                  <div>
                    <div className="co">
                      <span className="n1">{n1}</span>
                      <em className="n2">{n2}</em>
                    </div>
                    <div className="cs">{companyType.toUpperCase()}</div>
                    <div className="ad">{companyAddress}</div>
                  </div>
                </div>

                {/* Photo */}
                <div className="photo" id="ph">
                  {photo ? (
                    <img
                      src={photo}
                      alt={employeeName}
                      className="photo-img"
                    />
                  ) : (
                    <span>{initials}</span>
                  )}
                  <div className="photo-glass" />
                </div>

                {/* QR Code */}
                <div className="qrb" id="qr">
                  {initialCard.qrSvg ? (
                    <div
                      dangerouslySetInnerHTML={{ __html: initialCard.qrSvg }}
                      className="w-full h-full [&>svg]:w-full [&>svg]:h-full [&>svg]:block"
                    />
                  ) : (
                    <img src={initialCard.qr} alt="DTR QR Code" />
                  )}
                </div>

                {/* Live Indicator below QR */}
                <div className="live">SECURE · DIGITAL ID</div>

                {/* Name */}
                <div className="nm">
                  <b className="nb" ref={nameRef}>
                    {employeeName}
                  </b>
                </div>

                {/* Prominent Official Corporate Logo Emblem (Right of QR) */}
                <div
                  className="hl-emblem"
                  style={{
                    position: "absolute",
                    left: "144px",
                    right: "20px",
                    top: "280px",
                    height: "110px",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    transform: "translateZ(24px)",
                    pointerEvents: "none",
                  }}
                >
                  {logo ? (
                    <img
                      src={logo}
                      alt="Company Watermark Logo"
                      style={{
                        width: "88px",
                        height: "88px",
                        objectFit: "contain",
                        filter: "drop-shadow(0 0 16px var(--ac))",
                        opacity: 0.9,
                      }}
                    />
                  ) : (
                    <div
                      style={{
                        width: "88px",
                        height: "88px",
                        borderRadius: "50%",
                        border: "1.5px dashed var(--ac)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: "12px",
                        color: "var(--ac)",
                        fontWeight: 700,
                        letterSpacing: ".2em",
                      }}
                    >
                      {initialCard.orgInitials}
                    </div>
                  )}
                  <span
                    style={{
                      marginTop: "5px",
                      fontSize: "7.5px",
                      fontWeight: 700,
                      letterSpacing: ".22em",
                      color: "var(--ac)",
                      textTransform: "uppercase",
                    }}
                  >
                    OFFICIAL CREDENTIAL
                  </span>
                </div>

                {/* Front UV Watermark */}
                <div
                  className="uv"
                  style={{
                    left: 0,
                    right: 0,
                    top: "90px",
                    textAlign: "center",
                    fontSize: "9px",
                    letterSpacing: ".3em",
                  }}
                >
                  AUTHENTIC · {initialCard.orgInitials}
                </div>

                {/* Rainbow Bottom Strip */}
                <div className="strip">{employmentStatus.toUpperCase()}</div>

                {/* Hologram & Glare */}
                <div className="holo" />
                <div className="glare" />
              </div>

              {/* BACK FACE */}
              <div className="face back">
                <div className="dband">
                  <span>{activeDept[0]}</span>
                </div>
                <div className="dband pb">
                  <span>{position}</span>
                </div>

                <svg className="gu" viewBox="0 0 280 440">
                  <g className="tw">
                    {stars.map((st, i) => (
                      <circle key={i} cx={st.cx} cy={st.cy} r={st.r} fill="#fff" opacity={st.opacity} />
                    ))}
                  </g>
                </svg>

                <div className="micro" style={{ top: 0 }}>
                  {microText}
                </div>
                <div className="micro" style={{ top: "434px" }}>
                  {microText}
                </div>

                {/* Ambient Company Logo Background Watermark on Back */}
                {logo && (
                  <div
                    style={{
                      position: "absolute",
                      left: "50%",
                      top: "52%",
                      transform: "translate(-50%, -50%)",
                      width: "210px",
                      height: "210px",
                      pointerEvents: "none",
                      opacity: 0.16,
                      zIndex: 1,
                    }}
                  >
                    <img
                      src={logo}
                      alt=""
                      style={{ width: "100%", height: "100%", objectFit: "contain" }}
                    />
                  </div>
                )}

                <div className="brand sm">
                  <div className="lgw">
                    <img className="lg" src={logo} alt="" />
                  </div>
                  <div>
                    <div className="co">
                      <span className="n1">{n1}</span> <em className="n2">{n2}</em>
                    </div>
                    <div className="cs">{companyType.toUpperCase()}</div>
                  </div>
                </div>

                <div className="bg">
                  <div>
                    <small>DATE HIRED</small>
                    <b>{hiredFormatted}</b>
                  </div>
                  <div>
                    <small>RENEW BY</small>
                    <b>{renewByStr}</b>
                  </div>
                  <div className="s2">
                    <i>Renewed every year-end (December 31).</i>
                  </div>
                  <div className="s2">
                    <small>EMERGENCY CONTACT</small>
                    <b>
                      {[emergencyName, emergencyPhone].filter(Boolean).join(" · ") || "—"}
                    </b>
                  </div>
                  <div>
                    <small>SSS NO.</small>
                    <b className="font-mono">{maskGov ? "••-•••••••-•" : sssNo}</b>
                  </div>
                  <div>
                    <small>TIN NO.</small>
                    <b className="font-mono">{maskGov ? "•••-•••-•••-•••" : tinNo}</b>
                  </div>
                  <div>
                    <small>PHILHEALTH NO.</small>
                    <b className="font-mono">{maskGov ? "••-•••••••••-•" : philHealthNo}</b>
                  </div>
                  <div>
                    <small>PAG-IBIG NO.</small>
                    <b className="font-mono">{maskGov ? "••••-••••-••••" : pagIbigNo}</b>
                  </div>
                  <div>
                    <small>BLOOD TYPE</small>
                    <b>{bloodType || "—"}</b>
                  </div>
                </div>

                <div className="rt">
                  <small>RETURN POLICY</small>
                  <span>{returnPolicy}</span>
                </div>

                <div className="sgp">
                  {signature && <img src={signature} alt="Employee signature" />}
                </div>
                <div className="sgl">SIGNATURE OF EMPLOYEE</div>

                <div
                  className="uv"
                  style={{
                    left: 0,
                    right: 0,
                    top: "54px",
                    textAlign: "center",
                    fontSize: "9px",
                    letterSpacing: ".3em",
                  }}
                >
                  {initialCard.orgInitials} · VERIFIED
                </div>

                <div className="strip">
                  {fullBackStripText}
                </div>

                <div className="holo" />
                <div className="glare" />
              </div>
            </div>
          </div>

          <div className="row c mt-3">
            <button className="pri" type="button" onClick={() => setFlipped((f) => !f)}>
              {flipped ? "Show Front" : "Flip card (Show Back)"}
            </button>
            <button type="button" onClick={() => setUvOn((u) => !u)}>
              UV light: {uvOn ? "on" : "off"}
            </button>
            <button type="button" onClick={() => setLogoOutline((o) => !o)}>
              Logo outline: {logoOutline ? "on" : "off"}
            </button>
          </div>

          {/* High Definition 3D Scale Selector */}
          <div className="flex flex-wrap items-center justify-center gap-2 mt-3 pt-2 border-t border-line/60">
            <span className="text-xs font-semibold text-muted">3D Resolution Scale:</span>
            {[
              { label: "1.0x Standard", val: 1.0 },
              { label: "1.25x High Definition", val: 1.25 },
              { label: "1.5x Ultra-HD Retina", val: 1.5 },
              { label: "1.75x 4K Master", val: 1.75 },
            ].map(({ label, val }) => (
              <button
                key={val}
                type="button"
                onClick={() => setCardScale(val)}
                className={`text-xs px-2.5 py-1 rounded-md border transition ${
                  cardScale === val
                    ? "bg-brand text-white font-bold border-brand shadow-xs"
                    : "bg-surface border-line text-muted hover:text-ink"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* 300 DPI Ultra High Definition Direct PNG Exporters */}
          <div className="mt-3 p-3 rounded-xl bg-linear-to-r from-brand/10 via-surface to-brand/10 border border-brand/30 shadow-xs flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-ink flex items-center gap-1.5">
                <span>🛡️</span> Physical-Grade High Definition Export (300 DPI)
              </div>
              <p className="text-[11px] text-muted">
                Generates razor-sharp, unpixelated 1200×1880 print-shop ready credentials.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleExportHd("front")}
                className="font-bold text-xs px-3 py-1.5 rounded-lg border border-brand/40 bg-brand text-white hover:bg-brand/90 transition shadow-xs"
              >
                📸 Ultra-HD Front (PNG)
              </button>
              <button
                type="button"
                onClick={() => handleExportHd("back")}
                className="font-bold text-xs px-3 py-1.5 rounded-lg border border-brand/40 bg-surface hover:bg-bg text-ink transition shadow-xs"
              >
                📸 Ultra-HD Back (PNG)
              </button>
            </div>
          </div>
        </section>

        {/* Right Column: Make it Yours Panel */}
        <section className="panel">
          <h2 className="text-base font-bold text-ink">Make it yours</h2>

          <div className="row">
            {canManageTemplate ? (
              <label className="fb pri" style={{ margin: 0 }} title="Upload company logo (up to 10 MB)">
                Upload logo (10 MB)
                <input type="file" accept="image/*" onChange={handleLogoUpload} style={{ display: "none" }} />
              </label>
            ) : null}
            <label className="fb" style={{ margin: 0 }} title="Upload employee photo (up to 10 MB)">
              Upload photo (10 MB)
              <input type="file" accept="image/*" onChange={handlePhotoUpload} style={{ display: "none" }} />
            </label>
            <label className="fb" style={{ margin: 0 }} title="Upload employee signature (up to 10 MB)">
              Upload signature (10 MB)
              <input type="file" accept="image/*" onChange={handleSignatureUpload} style={{ display: "none" }} />
            </label>
            <button
              type="button"
              onClick={() => setRemoveLogoBg((r) => !r)}
            >
              Remove logo background: {removeLogoBg ? "on" : "off"}
            </button>
            <button
              type="button"
              onClick={() => {
                setRawLogo(DEF_LOGO);
                setCleanedLogo(null);
                setLogoChangedByUser(false);
                setNoteText("Default logo restored.");
              }}
            >
              Reset logo
            </button>
          </div>
          <p className="sub" id="note">
            {noteText}
          </p>

          <div className="row">
            <span className="sub font-bold mr-1">Font</span>
            <button
              type="button"
              onClick={() => {
                setFontFamily("Orbitron, Eurostile, 'Segoe UI', sans-serif");
                setFontSize(21);
              }}
            >
              Orbitron
            </button>
            <button
              type="button"
              onClick={() => {
                setFontFamily("Cinzel, Georgia, serif");
                setFontSize(23);
              }}
            >
              Cinzel
            </button>
            <button
              type="button"
              onClick={() => {
                setFontFamily("Michroma, 'Segoe UI', sans-serif");
                setFontSize(15);
              }}
            >
              Michroma
            </button>
            <button type="button" onClick={handleMatchColorsToLogo}>
              Match colors to logo
            </button>
          </div>

          <div className="row">
            <span className="sub font-bold mr-1">Theme</span>
            <button
              type="button"
              className="sws"
              style={{ background: "#0b2a5c" }}
              aria-label="Midnight"
              onClick={() => {
                setColor1("#06122e");
                setColor2("#0b2a5c");
                setAccentColor("#35d0ff");
              }}
            />
            <button
              type="button"
              className="sws"
              style={{ background: "#0a4a3a" }}
              aria-label="Emerald"
              onClick={() => {
                setColor1("#04201a");
                setColor2("#0a4a3a");
                setAccentColor("#3dffb0");
              }}
            />
            <button
              type="button"
              className="sws"
              style={{ background: "#5a0f26" }}
              aria-label="Crimson"
              onClick={() => {
                setColor1("#240710");
                setColor2("#5a0f26");
                setAccentColor("#ff5a7a");
              }}
            />
            <button
              type="button"
              className="sws"
              style={{ background: "#3a4150" }}
              aria-label="Graphite gold"
              onClick={() => {
                setColor1("#14161c");
                setColor2("#3a4150");
                setAccentColor("#e7c36a");
              }}
            />
            <button type="button" onClick={() => setMaskGov((m) => !m)}>
              Mask gov. numbers: {maskGov ? "on" : "off"}
            </button>
          </div>

          {/* Two-Column Form for Instant Live Updates */}
          <div className="two mt-2">
            <div>
              <label>Company name {!canManageTemplate && "(Locked)"}</label>
              <input type="text" value={companyName} onChange={(e) => setCompanyName(e.target.value)} disabled={!canManageTemplate} />
            </div>
            <div>
              <label>Company type {!canManageTemplate && "(Locked)"}</label>
              <input type="text" value={companyType} onChange={(e) => setCompanyType(e.target.value)} disabled={!canManageTemplate} />
            </div>
            <div>
              <label>Company address {!canManageTemplate && "(Locked)"}</label>
              <input type="text" value={companyAddress} onChange={(e) => setCompanyAddress(e.target.value)} disabled={!canManageTemplate} />
            </div>
            <div>
              <label>Employee name</label>
              <input type="text" value={employeeName} onChange={(e) => setEmployeeName(e.target.value)} />
            </div>
            <div>
              <label>ID number</label>
              <input type="text" value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} />
            </div>
            <div>
              <label>Position</label>
              <input type="text" value={position} onChange={(e) => setPosition(e.target.value)} />
            </div>
            <div>
              <label>Employment status</label>
              <select value={employmentStatus} onChange={(e) => setEmploymentStatus(e.target.value)}>
                {allStatusOptions.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label>Department</label>
              <select value={curDeptIdx} onChange={(e) => setCurDeptIdx(Number(e.target.value))}>
                {departments.map((dept, idx) => (
                  <option key={idx} value={idx}>
                    {dept[0]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label>Date hired</label>
              <input type="date" value={dateHired} onChange={(e) => setDateHired(e.target.value)} />
            </div>
            <div>
              <label>Emergency contact name</label>
              <input type="text" value={emergencyName} onChange={(e) => setEmergencyName(e.target.value)} />
            </div>
            <div>
              <label>Emergency contact number</label>
              <input type="text" value={emergencyPhone} onChange={(e) => setEmergencyPhone(e.target.value)} />
            </div>
            <div>
              <label>SSS no.</label>
              <input type="text" value={sssNo} onChange={(e) => setSssNo(e.target.value)} />
            </div>
            <div>
              <label>TIN no.</label>
              <input type="text" value={tinNo} onChange={(e) => setTinNo(e.target.value)} />
            </div>
            <div>
              <label>PhilHealth no.</label>
              <input type="text" value={philHealthNo} onChange={(e) => setPhilHealthNo(e.target.value)} />
            </div>
            <div>
              <label>Pag-IBIG no.</label>
              <input type="text" value={pagIbigNo} onChange={(e) => setPagIbigNo(e.target.value)} />
            </div>
            <div>
              <label>Blood type</label>
              <input type="text" value={bloodType} onChange={(e) => setBloodType(e.target.value)} />
            </div>
            <div>
              <label>Shift starts</label>
              <input type="time" value={shiftStarts} onChange={(e) => setShiftStarts(e.target.value)} />
            </div>
            <div style={{ gridColumn: "span 2" }}>
              <label>Return policy {!canManageTemplate && "(Locked)"}</label>
              <input type="text" value={returnPolicy} onChange={(e) => setReturnPolicy(e.target.value)} disabled={!canManageTemplate} />
            </div>
          </div>
        </section>
      </div>

      {/* Super Admin Annual Color Authority Section */}
      <section className="panel space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-ink flex items-center gap-2">
            <span>👑</span> Annual Digital ID Color Theme
          </h2>
          <span className="rounded-full bg-brand px-3 py-1 text-xs font-bold text-white">
            {isSuperAdmin ? "Super Admin Authority" : "Read Only"}
          </span>
        </div>
        <p className="sub">
          {isSuperAdmin
            ? "As the Super Admin, you determine the official annual digital ID color theme for each calendar year. When the year rolls over, digital IDs across the entire enterprise change color as scheduled."
            : "Only the Super Admin has the authority to change the annual digital ID color theme."}
        </p>

        {isSuperAdmin && (
          <div className="grid gap-4 sm:grid-cols-4 pt-2">
            <div>
              <label className="text-xs font-semibold">Calendar Year</label>
              <input
                type="number"
                min={2020}
                max={2099}
                value={themeYear}
                onChange={(e) => setThemeYear(Number(e.target.value))}
              />
            </div>
            <div>
              <label className="text-xs font-semibold">Card Gradient 1</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={color1}
                  onChange={(e) => setColor1(e.target.value)}
                  className="h-9 w-12 rounded border p-1"
                />
                <input
                  type="text"
                  value={color1}
                  onChange={(e) => setColor1(e.target.value)}
                  className="font-mono text-xs"
                />
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold">Card Gradient 2</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={color2}
                  onChange={(e) => setColor2(e.target.value)}
                  className="h-9 w-12 rounded border p-1"
                />
                <input
                  type="text"
                  value={color2}
                  onChange={(e) => setColor2(e.target.value)}
                  className="font-mono text-xs"
                />
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold">Accent / Glow Color</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={accentColor}
                  onChange={(e) => setAccentColor(e.target.value)}
                  className="h-9 w-12 rounded border p-1"
                />
                <input
                  type="text"
                  value={accentColor}
                  onChange={(e) => setAccentColor(e.target.value)}
                  className="font-mono text-xs"
                />
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Department Color Codes Section */}
      <section className="panel space-y-3">
        <h2 className="text-base font-bold text-ink">Department color codes</h2>
        <p className="sub">
          Each department gets its own color, shown as the side band, the photo ring and the department line on the card. Pick a color, rename a department, press Use to put it on the card, or add your own.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          {departments.map((dept, i) => (
            <div key={i} className="lr">
              <input
                type="color"
                value={dept[1]}
                aria-label={`Color for ${dept[0]}`}
                onChange={(e) => {
                  const updated = [...departments];
                  updated[i] = [dept[0], e.target.value];
                  setDepartments(updated);
                }}
              />
              <input
                type="text"
                value={dept[0]}
                onChange={(e) => {
                  const updated = [...departments];
                  updated[i] = [e.target.value, dept[1]];
                  setDepartments(updated);
                }}
              />
              <button
                type="button"
                className={i === curDeptIdx ? "pri font-bold" : ""}
                onClick={() => setCurDeptIdx(i)}
              >
                {i === curDeptIdx ? "Selected" : "Use"}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (departments.length > 1) {
                    const updated = departments.filter((_, idx) => idx !== i);
                    setDepartments(updated);
                    setCurDeptIdx(Math.min(curDeptIdx, updated.length - 1));
                  }
                }}
              >
                ×
              </button>
            </div>
          ))}
        </div>

        <div className="row pt-2">
          <button
            type="button"
            onClick={() => setDepartments([...departments, ["New Department", "#35d0ff"]])}
          >
            + Add department
          </button>
        </div>
      </section>

      {/* DTR Kiosk Simulation Section */}
      <section className="panel space-y-3">
        <h2 className="text-base font-bold text-ink">DTR kiosk</h2>
        <div className="clk">{currentTimeStr || "12:00:00 AM"}</div>
        <p className="sub">
          QR contains: <code className="font-mono text-xs">{employeeId}</code>
        </p>

        <div className="row">
          <button className="pri" type="button" onClick={() => simulateScan(employeeId)}>
            Scan ID at kiosk (DTR)
          </button>
          <button type="button" onClick={() => simulateScan("QCC-9999-0000")}>
            Scan unknown ID
          </button>
          <button
            type="button"
            onClick={() => {
              setScanResultHtml(
                `A normal phone camera reads: ${employeeId}. That is all it can see. No profile and no personal data.`
              );
              setAdminProfileModal(null);
            }}
          >
            Scan with a phone
          </button>
          <input
            type="password"
            placeholder="Admin PIN"
            value={adminPin}
            onChange={(e) => setAdminPin(e.target.value)}
            style={{ width: "130px" }}
          />
          <button
            type="button"
            onClick={() => {
              if (adminPin !== "1234") {
                setScanResultHtml("Admin sign-in required. The demo PIN is 1234.");
                setAdminProfileModal(null);
                return;
              }
              setAdminProfileModal({
                name: employeeName,
                id: employeeId,
                status: employmentStatus,
                position: position,
                dept: activeDept[0],
                address: homeAddress,
                phone: contactNo,
                hired: hiredFormatted,
                renew: renewByStr,
                emergency: [emergencyName, emergencyPhone].filter(Boolean).join(" · ") || "—",
                blood: bloodType,
                sss: sssNo,
                tin: tinNo,
                ph: philHealthNo,
                pg: pagIbigNo,
              });
              setScanResultHtml("");
            }}
          >
            Scan as admin
          </button>
        </div>

        {/* Scan Result or Admin Profile Card */}
        {scanResultHtml && (
          <div className="rounded-lg border border-dashed border-line p-3 text-sm text-muted">
            {scanResultHtml}
          </div>
        )}

        {adminProfileModal && (
          <div className="rounded-xl border border-line bg-surface p-4 shadow-sm flex flex-wrap gap-4 items-start">
            <div
              className="w-24 h-28 rounded-xl border-3 flex items-center justify-center font-bold text-2xl"
              style={{
                borderColor: deptColor,
                backgroundImage: photo ? `url("${photo}")` : undefined,
                backgroundSize: "cover",
                backgroundPosition: "center",
                backgroundColor: "#14284f",
                color: accentColor,
              }}
            >
              {!photo && initials}
            </div>
            <div className="flex-1 grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
              <div>
                <span className="text-muted block text-[10px] uppercase">Name</span>
                <b className="text-ink">{adminProfileModal.name}</b>
              </div>
              <div>
                <span className="text-muted block text-[10px] uppercase">ID No.</span>
                <b className="text-ink font-mono">{adminProfileModal.id}</b>
              </div>
              <div>
                <span className="text-muted block text-[10px] uppercase">Status</span>
                <b className="text-ink">{adminProfileModal.status}</b>
              </div>
              <div>
                <span className="text-muted block text-[10px] uppercase">Position</span>
                <b className="text-ink">{adminProfileModal.position}</b>
              </div>
              <div>
                <span className="text-muted block text-[10px] uppercase">Department</span>
                <b className="text-ink">{adminProfileModal.dept}</b>
              </div>
              <div>
                <span className="text-muted block text-[10px] uppercase">Contact</span>
                <b className="text-ink">{adminProfileModal.phone}</b>
              </div>
              <div>
                <span className="text-muted block text-[10px] uppercase">SSS</span>
                <b className="text-ink font-mono">{adminProfileModal.sss}</b>
              </div>
              <div>
                <span className="text-muted block text-[10px] uppercase">TIN</span>
                <b className="text-ink font-mono">{adminProfileModal.tin}</b>
              </div>
              <div>
                <span className="text-muted block text-[10px] uppercase">PhilHealth</span>
                <b className="text-ink font-mono">{adminProfileModal.ph}</b>
              </div>
              <div>
                <span className="text-muted block text-[10px] uppercase">Pag-IBIG</span>
                <b className="text-ink font-mono">{adminProfileModal.pg}</b>
              </div>
              <div>
                <span className="text-muted block text-[10px] uppercase">Blood Type</span>
                <b className="text-ink">{adminProfileModal.blood}</b>
              </div>
              <div>
                <span className="text-muted block text-[10px] uppercase">Renew By</span>
                <b className="text-ink">{adminProfileModal.renew}</b>
              </div>
            </div>
          </div>
        )}

        {/* Scan Log Table */}
        <div className="overflow-x-auto pt-2">
          <table>
            <thead>
              <tr>
                <th>Time</th>
                <th>ID no.</th>
                <th>Name</th>
                <th>Action</th>
                <th>Status</th>
                <th>Result</th>
              </tr>
            </thead>
            <tbody>
              {scanLog.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-muted">
                    No scans yet. Click &quot;Scan ID at kiosk (DTR)&quot; above to test.
                  </td>
                </tr>
              ) : (
                scanLog.map((row, idx) => (
                  <tr key={idx}>
                    <td>{row.time}</td>
                    <td className="font-mono">{row.id}</td>
                    <td style={{ borderLeft: `5px solid ${row.deptColor}` }}>{row.name}</td>
                    <td className="font-bold">{row.act}</td>
                    <td className={row.stt === "Late" ? "wn" : "ok"}>{row.stt}</td>
                    <td className={row.res}>{row.msg}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* EXCLUSIVE PRINT BADGE CONTAINER: 100% WYSIWYG Front & Back CR80 Cards on Paper */}
      <div id="print-id-container" className={`id-card-print-area ${uvOn ? "uvon" : ""}`} aria-hidden="true">
        <div className="print-sheet-center">
          {/* Print Front Card */}
          <div
            className="print-card-box card"
            data-a={logo && logoHasAlpha ? "1" : "0"}
            data-o={logoOutline ? "true" : undefined}
          >
            <div className="face front" style={{ transform: "none", position: "relative", width: "280px", height: "440px" }}>
              <PrintCardBackdropSvg
                uid="studio"
                side="front"
                color1={color1}
                color2={color2}
                accentColor={accentColor}
                deptColor={deptColor}
              />
              <div className="dband" style={{ zIndex: 4 }}><span>{activeDept[0]}</span></div>
              <div className="dband pb" style={{ zIndex: 4 }}><span>{position}</span></div>
              <svg className="gu" viewBox="0 0 280 440" style={{ zIndex: 1 }}>
                <g className="tw">
                  {stars.map((st, i) => (
                    <circle key={i} cx={st.cx} cy={st.cy} r={st.r} fill="#fff" opacity={st.opacity} />
                  ))}
                </g>
                <g transform="translate(205 335) rotate(-28) scale(1 .5)">
                  {spirals.map((sp, i) => (
                    <circle key={i} cx={sp.cx} cy={sp.cy} r={sp.r} style={{ fill: sp.fill }} opacity={sp.opacity} />
                  ))}
                  <circle r="5" fill="#fff" opacity=".85" />
                </g>
              </svg>
              {logo && (
                <div style={{ position: "absolute", left: "50%", top: "52%", transform: "translate(-50%, -50%)", width: "210px", height: "210px", pointerEvents: "none", opacity: 0.16, zIndex: 2 }}>
                  <img src={logo} alt="" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
                </div>
              )}
              <div className="micro" style={{ top: 0, zIndex: 5 }}>
                {microText}
              </div>
              <div className="micro" style={{ top: "434px", zIndex: 5 }}>
                {microText}
              </div>
              <div className="brand" style={{ zIndex: 5, transform: "none" }}>
                <div className="lgw"><img className="lg" src={logo} alt="Company logo" /></div>
                <div>
                  <div className="co"><span className="n1">{n1}</span><em className="n2">{n2}</em></div>
                  <div className="cs">{companyType.toUpperCase()}</div>
                  <div className="ad">{companyAddress}</div>
                </div>
              </div>
              <div className="photo" style={{ zIndex: 5, transform: "none" }}>
                {photo ? <img src={photo} alt={employeeName} className="photo-img" /> : <span>{initials}</span>}
              </div>
              <div className="qrb" style={{ zIndex: 5, transform: "none" }}>
                {initialCard.qrSvg ? (
                  <div dangerouslySetInnerHTML={{ __html: initialCard.qrSvg }} className="w-full h-full [&>svg]:w-full [&>svg]:h-full [&>svg]:block" />
                ) : (
                  <img src={initialCard.qr} alt="DTR QR Code" />
                )}
              </div>
              <div className="live" style={{ zIndex: 5, transform: "none" }}>SECURE · DIGITAL ID</div>
              <div className="nm" style={{ zIndex: 5, transform: "none" }}><b className="nb">{employeeName}</b></div>
              <div style={{ position: "absolute", left: "144px", right: "20px", top: "280px", height: "110px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", zIndex: 5 }}>
                {logo ? <img src={logo} alt="" style={{ width: "88px", height: "88px", objectFit: "contain", filter: "drop-shadow(0 0 16px var(--ac))", opacity: 0.9 }} /> : null}
                <span style={{ marginTop: "5px", fontSize: "7.5px", fontWeight: 700, letterSpacing: ".22em", color: "var(--ac)", textTransform: "uppercase" }}>OFFICIAL CREDENTIAL</span>
              </div>
              {uvOn && (
                <div
                  className="uv"
                  style={{
                    left: 0,
                    right: 0,
                    top: "90px",
                    textAlign: "center",
                    fontSize: "9px",
                    letterSpacing: ".3em",
                    opacity: 0.95,
                    zIndex: 6,
                    transform: "none",
                  }}
                >
                  AUTHENTIC · {initialCard.orgInitials}
                </div>
              )}
              <div className="strip" style={{ zIndex: 5, transform: "none" }}>{employmentStatus.toUpperCase()}</div>
            </div>
          </div>

          {/* Print Back Card */}
          <div
            className="print-card-box card"
            data-a={logo && logoHasAlpha ? "1" : "0"}
            data-o={logoOutline ? "true" : undefined}
          >
            <div className="face back" style={{ transform: "none", position: "relative", width: "280px", height: "440px" }}>
              <PrintCardBackdropSvg
                uid="studio"
                side="back"
                color1={color1}
                color2={color2}
                accentColor={accentColor}
                deptColor={deptColor}
              />
              <div className="dband" style={{ zIndex: 4 }}><span>{activeDept[0]}</span></div>
              <div className="dband pb" style={{ zIndex: 4 }}><span>{position}</span></div>
              <svg className="gu" viewBox="0 0 280 440" style={{ zIndex: 1 }}>
                <g className="tw">
                  {stars.map((st, i) => (
                    <circle key={i} cx={st.cx} cy={st.cy} r={st.r} fill="#fff" opacity={st.opacity} />
                  ))}
                </g>
              </svg>
              {logo && (
                <div style={{ position: "absolute", left: "50%", top: "52%", transform: "translate(-50%, -50%)", width: "210px", height: "210px", pointerEvents: "none", opacity: 0.16, zIndex: 2 }}>
                  <img src={logo} alt="" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
                </div>
              )}
              <div className="micro" style={{ top: 0, zIndex: 5 }}>
                {microText}
              </div>
              <div className="micro" style={{ top: "434px", zIndex: 5 }}>
                {microText}
              </div>
              <div className="brand sm" style={{ zIndex: 5, transform: "none" }}>
                <div className="lgw"><img className="lg" src={logo} alt="" /></div>
                <div>
                  <div className="co"><span className="n1">{n1}</span> <em className="n2">{n2}</em></div>
                  <div className="cs">{companyType.toUpperCase()}</div>
                </div>
              </div>
              <div className="bg" style={{ zIndex: 5, transform: "none" }}>
                <div><small>DATE HIRED</small><b>{hiredFormatted}</b></div>
                <div><small>RENEW BY</small><b>{renewByStr}</b></div>
                <div className="s2"><i>Renewed every year-end (December 31).</i></div>
                <div className="s2"><small>EMERGENCY CONTACT</small><b>{[emergencyName, emergencyPhone].filter(Boolean).join(" · ") || "—"}</b></div>
                <div><small>SSS NO.</small><b className="font-mono">{maskGov ? "••-•••••••-•" : sssNo}</b></div>
                <div><small>TIN NO.</small><b className="font-mono">{maskGov ? "•••-•••-•••-•••" : tinNo}</b></div>
                <div><small>PHILHEALTH NO.</small><b className="font-mono">{maskGov ? "••-•••••••••-•" : philHealthNo}</b></div>
                <div><small>PAG-IBIG NO.</small><b className="font-mono">{maskGov ? "••••-••••-••••" : pagIbigNo}</b></div>
                <div><small>BLOOD TYPE</small><b>{bloodType || "—"}</b></div>
              </div>
              <div className="rt" style={{ zIndex: 5, transform: "none" }}>
                <small>RETURN POLICY</small>
                <span>{returnPolicy}</span>
              </div>
              <div className="sgp" style={{ zIndex: 5 }}>
                {signature && <img src={signature} alt="Employee signature" />}
              </div>
              <div className="sgl" style={{ zIndex: 5 }}>SIGNATURE OF EMPLOYEE</div>
              {uvOn && (
                <div
                  className="uv"
                  style={{
                    left: 0,
                    right: 0,
                    top: "54px",
                    textAlign: "center",
                    fontSize: "9px",
                    letterSpacing: ".3em",
                    opacity: 0.95,
                    zIndex: 6,
                    transform: "none",
                  }}
                >
                  {initialCard.orgInitials} · VERIFIED
                </div>
              )}
              <div className="strip" style={{ zIndex: 5, transform: "none" }}>{fullBackStripText}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
