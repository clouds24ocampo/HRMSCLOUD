"use client";

/* eslint-disable @next/next/no-img-element -- private/dynamic pictures behind verified routes */
import { useEffect, useRef, useState, useMemo } from "react";
import { PrintCardBackdropSvg } from "./PrintCardBackdropSvg";
import { cleanLogoDataUrl, drawImageContain } from "@/lib/logo-bg-remover";

export type IdCardData = {
  org: string;
  companyType: string;
  orgInitials: string;
  title: string;
  footer: string | null;
  address: string | null;
  logoUrl: string | null;
  name: string;
  displayName: string;
  employeeNo: string | null;
  position: string | null;
  category: string | null;
  department: string | null;
  departmentColor: string;
  departmentTextColor: string;
  hireDate: string | null;
  hireDateIso?: string | null;
  shiftStarts?: string | null;
  photoUrl: string | null;
  contact: { address: string | null; phone: string | null; email: string | null };
  birthDate: string | null;
  emergencyContact: { name: string | null; phone: string | null };
  bloodType: string | null;
  gov: { label: string; value: string | null }[];
  govRaw?: { sss: string; tin: string; philhealth: string; pagibig: string };
  govMasked: boolean;
  terms: string[];
  issuedOn: string | null;
  expiresOn: string | null;
  renewBy: string;
  themeYear: number;
  color1: string;
  color2: string;
  accentColor: string;
  fontFamily: string;
  fontSize: number;
  returnPolicy: string;
  signatory: { name: string | null; title: string | null; signatureUrl: string | null };
  employeeSignatureUrl: string | null;
  qr: string; // data URL
  qrSvg?: string; // crisp SVG string
};

const mask = (v: string): string => {
  let n = 0;
  return [...v]
    .reverse()
    .map((c) => (/[0-9a-z]/i.test(c) ? (n++ < 4 ? c : "•") : c))
    .reverse()
    .join("");
};

// Generative orbit & starfield SVG background matching the exact HTML UNI() function
function computeStarfield(seed = 7, accent = "#35d0ff") {
  let s = seed;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };

  const starsArr: { cx: string; cy: string; r: string; opacity: string }[] = [];
  for (let i = 0; i < 150; i++) {
    const r = rnd() < 0.9 ? rnd() * 0.8 + 0.25 : rnd() * 1.3 + 0.9;
    starsArr.push({
      cx: (rnd() * 280).toFixed(1),
      cy: (rnd() * 440).toFixed(1),
      r: r.toFixed(2),
      opacity: (0.2 + rnd() * 0.7).toFixed(2),
    });
  }

  const spiralsArr: { cx: string; cy: string; r: string; fill: string; opacity: string }[] = [];
  for (let a = 0; a < 2; a++) {
    for (let i = 0; i < 110; i++) {
      const t = i * 0.075;
      const r = 3 + t * 7.5;
      const g = t + a * Math.PI;
      const x = r * Math.cos(g) + (rnd() - 0.5) * 5;
      const y = r * Math.sin(g) + (rnd() - 0.5) * 5;
      spiralsArr.push({
        cx: x.toFixed(1),
        cy: y.toFixed(1),
        r: (rnd() * 0.9 + 0.3).toFixed(2),
        fill: i < 30 ? "#ffe9b0" : accent,
        opacity: Math.max(0.15, 0.9 - i / 130).toFixed(2),
      });
    }
  }

  return { stars: starsArr, spirals: spiralsArr };
}

function StarfieldGu({ seed = 7, accent = "#35d0ff" }: { seed?: number; accent?: string }) {
  const { stars, spirals } = useMemo(() => computeStarfield(seed, accent), [seed, accent]);

  return (
    <svg className="gu" viewBox="0 0 280 440" aria-hidden="true">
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
  );
}

export function IdCard({
  d,
  className = "",
  showControls = true,
}: {
  d: IdCardData;
  className?: string;
  showControls?: boolean;
}) {
  const [flipped, setFlipped] = useState(false);
  const [uvOn, setUvOn] = useState(false);
  const [logoOutline, setLogoOutline] = useState(false);
  const [maskedGov, setMaskedGov] = useState(true);
  const [downloading, setDownloading] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLElement>(null);

  // Split company name into first word and remaining, stripping companyType suffix if present
  let cleanOrg = (d.org || "Quantum Cloud").trim();
  cleanOrg = cleanOrg.replace(/\s+(Corporation|Corp\.?|Inc\.?|Incorporated|Company|Co\.?|Ltd\.?)\s*$/i, "").trim();
  const coWords = cleanOrg.toUpperCase().split(/\s+/).filter(Boolean);
  const name1 = coWords[0] || "QUANTUM";
  const name2 = coWords.slice(1).join(" ") || "CLOUD";

  // Microtext repetitive string
  const microText = (
    `${d.employeeNo || "QCC"} · ${(d.org || "").toUpperCase()} · ${d.displayName.toUpperCase()} · `
  ).repeat(14);

  const fullBackStripText = useMemo(() => {
    const cn = (d.org || "").trim().toUpperCase();
    const ct = (d.companyType || "").trim().toUpperCase();
    if (!ct) return cn;
    if (cn.endsWith(ct)) return cn;
    return `${cn} ${ct}`;
  }, [d.org, d.companyType]);

  // Government numbers
  const sssVal = maskedGov ? mask(d.govRaw?.sss || "—") : d.govRaw?.sss || "—";
  const tinVal = maskedGov ? mask(d.govRaw?.tin || "—") : d.govRaw?.tin || "—";
  const phVal = maskedGov ? mask(d.govRaw?.philhealth || "—") : d.govRaw?.philhealth || "—";
  const pgVal = maskedGov ? mask(d.govRaw?.pagibig || "—") : d.govRaw?.pagibig || "—";

  // Initials for avatar fallback
  const initials = d.displayName
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase() || "JD";

  // Fit name inside container (exact logic from HTML fitName())
  useEffect(() => {
    const el = nameRef.current;
    if (!el) return;
    let s = 26;
    el.style.fontSize = s + "px";
    while (el.scrollWidth > el.clientWidth && s > 13) {
      s--;
      el.style.fontSize = s + "px";
    }
  }, [d.displayName]);

  // Interactive 3D tilt with spring damping (identical to HTML loop())
  useEffect(() => {
    const stage = stageRef.current;
    const card = cardRef.current;
    if (!stage || !card) return;

    let tx = 0;
    let ty = 0;
    let cx = 0;
    let cy = 0;
    let cf = flipped ? 180 : 0;
    let hov = false;
    let rafId: number;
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
          ? "rotateY(180deg)"
          : "none"
        : `rotateX(${-cy * 24}deg) rotateY(${cx * 34 + cf}deg)`;

      card.style.setProperty("--gx", `${50 + cx * 110}%`);
      card.style.setProperty("--gy", `${50 + cy * 110}%`);

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    return () => {
      stage.removeEventListener("pointermove", onPointerMove);
      stage.removeEventListener("pointerleave", onPointerLeave);
      cancelAnimationFrame(rafId);
    };
  }, [flipped]);

  const defaultSvgLogo = `data:image/svg+xml,${encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><path d="M20 2 36 11v18L20 38 4 29V11z" fill="none" stroke="#35d0ff" stroke-width="2.6"/><circle cx="20" cy="20" r="8" fill="none" stroke="#fff" stroke-width="3.2"/><path d="m24 24 7 7" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/></svg>'
  )}`;
  const rawLogoSrc = d.logoUrl || defaultSvgLogo;
  const [cleanedLogo, setCleanedLogo] = useState<{ forSrc: string; dataUrl: string; hasAlpha: boolean } | null>(null);

  // Automatically strip square black/white/solid backdrops so the company logo embeds seamlessly onto the card.
  useEffect(() => {
    if (!d.logoUrl) return;
    let active = true;
    cleanLogoDataUrl(rawLogoSrc).then(({ dataUrl, cleaned, bgType }) => {
      if (!active) return;
      setCleanedLogo({
        forSrc: rawLogoSrc,
        dataUrl: cleaned ? dataUrl : rawLogoSrc,
        hasAlpha: cleaned || bgType === "transparent",
      });
    });
    return () => {
      active = false;
    };
  }, [rawLogoSrc, d.logoUrl]);

  const logoSrc = d.logoUrl && cleanedLogo?.forSrc === rawLogoSrc ? cleanedLogo.dataUrl : rawLogoSrc;
  const logoHasAlpha = !d.logoUrl ? true : cleanedLogo?.forSrc === rawLogoSrc ? cleanedLogo.hasAlpha : false;

  // 300 DPI High Resolution Canvas Exporter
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
    bgGrad.addColorStop(0, d.color1 || "#06122e");
    bgGrad.addColorStop(1, d.color2 || "#0b2a5c");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Accent glows
    const rad1 = ctx.createRadialGradient(W * 0.2, H * 0.12, 10, W * 0.2, H * 0.12, W * 0.65);
    rad1.addColorStop(0, (d.accentColor || "#35d0ff") + "55");
    rad1.addColorStop(1, "transparent");
    ctx.fillStyle = rad1;
    ctx.fillRect(0, 0, W, H);

    const rad2 = ctx.createRadialGradient(W * 0.85, H * 0.65, 10, W * 0.85, H * 0.65, W * 0.7);
    rad2.addColorStop(0, "rgba(140, 70, 255, 0.45)");
    rad2.addColorStop(1, "transparent");
    ctx.fillStyle = rad2;
    ctx.fillRect(0, 0, W, H);

    const { stars } = computeStarfield(side === "front" ? 7 : 20, d.accentColor);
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

    // Ambient Company Logo Watermark on background
    if (logoSrc) {
      try {
        const wmBg = await loadImg(logoSrc);
        ctx.save();
        ctx.globalAlpha = 0.15;
        drawImageContain(ctx, wmBg, W / 2 - 380, 520, 760, 760);
        ctx.restore();
      } catch {}
    }

    if (side === "front") {
      // Department ribbon left
      ctx.fillStyle = d.departmentColor || "#35d0ff";
      ctx.fillRect(0, 0, 60, H);
      ctx.save();
      ctx.translate(35, H / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = d.departmentTextColor || "#06122e";
      ctx.font = "bold 36px Rajdhani, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText((d.department || "—").toUpperCase(), 0, 0);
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
      ctx.fillText((d.position || "—").toUpperCase(), 0, 0);
      ctx.restore();

      // Brand Logo (embedded transparently without square frame)
      try {
        const logoImg = await loadImg(logoSrc);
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
      ctx.fillText(name1, 320, 130);
      ctx.fillStyle = d.accentColor || "#35d0ff";
      ctx.fillText(name2, 320 + ctx.measureText(name1 + " ").width, 130);

      ctx.fillStyle = "#cfe3ff";
      ctx.font = "bold 34px Rajdhani, sans-serif";
      ctx.fillText((d.companyType || "CORPORATION").toUpperCase(), 320, 180);

      if (d.address) {
        ctx.fillStyle = "#b9c9e6";
        ctx.font = "500 28px Rajdhani, sans-serif";
        ctx.fillText(d.address, 320, 225);
      }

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
      ctx.strokeStyle = d.departmentColor || "#35d0ff";
      ctx.lineWidth = 12;
      drawRoundRect(px, py, pw, ph, pr);
      ctx.stroke();
      ctx.restore();

      ctx.save();
      drawRoundRect(px, py, pw, ph, pr);
      ctx.clip();
      ctx.fillStyle = "#14284f";
      ctx.fillRect(px, py, pw, ph);

      if (d.photoUrl) {
        try {
          const pImg = await loadImg(d.photoUrl);
          ctx.drawImage(pImg, px, py, pw, ph);
        } catch {}
      } else {
        ctx.fillStyle = d.accentColor || "#35d0ff";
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
      ctx.fillText(d.displayName, W / 2, 1110);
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
        const qrImg = await loadImg(d.qr);
        ctx.drawImage(qrImg, qx + 25, qy + 25, qw - 50, qh - 50);
      } catch {}

      // Secure Digital ID caption below QR
      ctx.fillStyle = d.accentColor || "#35d0ff";
      ctx.font = "bold 32px Rajdhani, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("SECURE · DIGITAL ID", qx + qw / 2, qy + qh + 45);

      // Prominent Embedded Holographic Company Logo Emblem (Right of QR, no square backdrop)
      if (logoSrc) {
        try {
          const wmLogo = await loadImg(logoSrc);
          ctx.save();
          ctx.shadowColor = d.accentColor || "#35d0ff";
          ctx.shadowBlur = 28;
          drawImageContain(ctx, wmLogo, 645, 1235, 390, 390);
          ctx.restore();

          ctx.fillStyle = d.accentColor || "#35d0ff";
          ctx.font = "bold 32px Rajdhani, sans-serif";
          ctx.textAlign = "center";
          ctx.fillText("OFFICIAL CREDENTIAL", 610 + 230, qy + qh + 45);
        } catch {}
      }

      // Rainbow bottom strip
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
      ctx.fillText((d.category || "REGULAR").toUpperCase(), W / 2, H - 42);
    } else {
      // BACK FACE:
      ctx.fillStyle = d.departmentColor || "#35d0ff";
      ctx.fillRect(0, 0, 60, H);
      ctx.save();
      ctx.translate(35, H / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = d.departmentTextColor || "#06122e";
      ctx.font = "bold 36px Rajdhani, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText((d.department || "—").toUpperCase(), 0, 0);
      ctx.restore();

      ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
      ctx.fillRect(W - 60, 0, 60, H);
      ctx.save();
      ctx.translate(W - 25, H / 2);
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 36px Rajdhani, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText((d.position || "—").toUpperCase(), 0, 0);
      ctx.restore();

      // Top Brand Small
      try {
        const logoImg = await loadImg(logoSrc);
        drawImageContain(ctx, logoImg, W / 2 - 250, 60, 130, 130);
      } catch {}
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 52px Orbitron, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(name1 + " " + name2, W / 2 - 100, 125);
      ctx.fillStyle = "#cfe3ff";
      ctx.font = "bold 30px Rajdhani, sans-serif";
      ctx.fillText((d.companyType || "CORPORATION").toUpperCase(), W / 2 - 100, 165);

      const dx1 = 120;
      const dx2 = W / 2 + 30;

      // Date Hired & Renew By
      ctx.fillStyle = d.accentColor || "#35d0ff";
      ctx.font = "bold 34px Rajdhani, sans-serif";
      ctx.fillText("DATE HIRED", dx1, 260);
      ctx.fillText("RENEW BY", dx2, 260);

      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 52px Rajdhani, sans-serif";
      ctx.fillText(d.hireDate || "—", dx1, 315);
      ctx.fillText(d.renewBy || "—", dx2, 315);

      // Emergency Contact
      ctx.fillStyle = d.accentColor || "#35d0ff";
      ctx.font = "bold 34px Rajdhani, sans-serif";
      ctx.fillText("EMERGENCY CONTACT", dx1, 410);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 52px Rajdhani, sans-serif";
      ctx.fillText(`${d.emergencyContact?.name || "—"} · ${d.emergencyContact?.phone || "—"}`, dx1, 465);

      // Government IDs
      ctx.fillStyle = d.accentColor || "#35d0ff";
      ctx.font = "bold 34px Rajdhani, sans-serif";
      ctx.fillText("SSS NO.", dx1, 560);
      ctx.fillText("TIN NO.", dx2, 560);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 50px ui-monospace, Menlo, monospace";
      ctx.fillText(d.govRaw?.sss || "—", dx1, 615);
      ctx.fillText(d.govRaw?.tin || "—", dx2, 615);

      ctx.fillStyle = d.accentColor || "#35d0ff";
      ctx.font = "bold 34px Rajdhani, sans-serif";
      ctx.fillText("PHILHEALTH NO.", dx1, 710);
      ctx.fillText("PAG-IBIG NO.", dx2, 710);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 50px ui-monospace, Menlo, monospace";
      ctx.fillText(d.govRaw?.philhealth || "—", dx1, 765);
      ctx.fillText(d.govRaw?.pagibig || "—", dx2, 765);

      // Blood type
      ctx.fillStyle = d.accentColor || "#35d0ff";
      ctx.font = "bold 34px Rajdhani, sans-serif";
      ctx.fillText("BLOOD TYPE", dx1, 860);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 56px Rajdhani, sans-serif";
      ctx.fillText(d.bloodType || "—", dx1, 915);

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

      ctx.fillStyle = d.accentColor || "#35d0ff";
      ctx.font = "bold 36px Rajdhani, sans-serif";
      ctx.fillText("RETURN POLICY", rx + 30, ry + 55);

      ctx.fillStyle = "#cfe0f7";
      ctx.font = "400 36px Rajdhani, sans-serif";
      const policyWords = (d.returnPolicy || "If found, please return to company property.").split(" ");
      let line = "";
      let ly = ry + 115;
      for (const w of policyWords) {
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

      if (d.employeeSignatureUrl) {
        try {
          const sigImg = await loadImg(d.employeeSignatureUrl);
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

  const handleExportHd = async (side: "front" | "back") => {
    try {
      setDownloading(true);
      const canvas = await renderCardToCanvas(side);
      if (!canvas) return;
      const dataUrl = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = `${cleanOrg.replace(/\s+/g, "_")}_${d.employeeNo || "EMP"}_${side.toUpperCase()}_300DPI_HD.png`;
      a.click();
    } finally {
      setDownloading(false);
    }
  };

  const handleExportCombinedHd = async () => {
    try {
      setDownloading(true);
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

      cctx.fillStyle = "#030816";
      cctx.fillRect(0, 0, TOTAL_W, TOTAL_H);

      cctx.drawImage(canvasFront, MARGIN, MARGIN);
      cctx.drawImage(canvasBack, MARGIN + W_SINGLE + GAP, MARGIN);

      const a = document.createElement("a");
      a.href = combined.toDataURL("image/png");
      a.download = `${cleanOrg.replace(/\s+/g, "_")}_${d.employeeNo || "EMP"}_FULL_BADGE_300DPI_HD.png`;
      a.click();
    } finally {
      setDownloading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className={`quantum-id-wrapper ${className}`}>
      {/* Scoped CSS with print protection and overlay fixes */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Orbitron:wght@700;900&family=Cinzel:wght@700;900&family=Michroma&family=Rajdhani:wght@500;600;700&display=swap');

        .quantum-id-wrapper {
          --bg: #eef2f7;
          --fg: #0b1730;
          --mut: #5b6b85;
          --pn: #fff;
          --bd: #d5dce8;
          --ac: ${d.accentColor || "#35d0ff"};
          font-family: Rajdhani, system-ui, -apple-system, sans-serif;
        }

        .dark .quantum-id-wrapper {
          --bg: #080d1b;
          --fg: #e6edf8;
          --mut: #8fa0bd;
          --pn: #111a30;
          --bd: #24304d;
        }

        .quantum-id-wrapper .stage {
          perspective: 1400px;
          display: flex;
          justify-content: center;
          padding: 26px 0;
          min-height: 520px;
          background: radial-gradient(circle at 50% 40%, rgba(120, 150, 255, .18), transparent 65%);
          border-radius: 12px;
          user-select: none;
        }

        .quantum-id-wrapper .card {
          width: 280px;
          height: 440px;
          position: relative;
          transform-style: preserve-3d;
          --c1: ${d.color1 || "#06122e"};
          --c2: ${d.color2 || "#0b2a5c"};
          --ac: ${d.accentColor || "#35d0ff"};
          --dc: ${d.departmentColor || "#35d0ff"};
          --dt: ${d.departmentTextColor || "#06122e"};
          --gx: 50%;
          --gy: 50%;
          --fs: ${d.fontSize || 21};
          --fn: ${d.fontFamily || "Orbitron, Eurostile, 'Segoe UI', sans-serif"};
          --m: url("${logoSrc}");
          font-family: Rajdhani, "Segoe UI", system-ui, sans-serif;
          will-change: transform;
        }

        .quantum-id-wrapper .slab {
          position: absolute;
          inset: 0;
          border-radius: 20px;
          background: #0a1226;
          border: 1px solid rgba(255, 255, 255, .18);
          outline: 1px solid rgba(255, 255, 255, 0.06);
          pointer-events: none;
        }

        .quantum-id-wrapper .face {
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

        .quantum-id-wrapper .front {
          transform: translateZ(4px);
        }

        .quantum-id-wrapper .back {
          transform: rotateY(180deg) translateZ(4px);
        }

        .quantum-id-wrapper .gu {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          pointer-events: none;
        }

        .quantum-id-wrapper .gu path {
          fill: none;
          stroke: var(--ac);
          stroke-width: .5;
          opacity: .18;
        }

        .quantum-id-wrapper .gu .sw {
          fill: var(--ac);
          stroke: none;
          opacity: .16;
        }

        .quantum-id-wrapper .glare {
          position: absolute;
          inset: 0;
          pointer-events: none;
          background: radial-gradient(circle at var(--gx) var(--gy), rgba(255, 255, 255, .3), transparent 45%);
          mix-blend-mode: overlay;
        }

        .quantum-id-wrapper .holo,
        .quantum-id-wrapper .hl {
          background: linear-gradient(115deg, #ff3d9a, #ffd23d, #3dffd2, #5c7cff, #ff3d9a, #ffd23d);
          background-size: 300% 300%;
          background-position: var(--gx) var(--gy);
        }

        .quantum-id-wrapper .holo {
          position: absolute;
          inset: 0;
          mix-blend-mode: color-dodge;
          opacity: .28;
          pointer-events: none;
        }

        .quantum-id-wrapper .hl {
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

        .quantum-id-wrapper .card[data-a="0"] .hl {
          display: none;
        }

        .quantum-id-wrapper .logo-watermark {
          position: absolute;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          pointer-events: none;
          opacity: 0.16;
          mix-blend-mode: overlay;
          transform: translateZ(2px);
          overflow: hidden;
        }

        .quantum-id-wrapper .logo-watermark img {
          width: 82%;
          height: 82%;
          object-fit: contain;
          filter: grayscale(40%) contrast(1.2);
        }

        .quantum-id-wrapper .hl-emblem {
          position: absolute;
          left: 144px;
          right: 20px;
          top: 280px;
          height: 110px;
          background: transparent;
          border: none;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          transform: translateZ(24px);
          pointer-events: none;
        }

        .quantum-id-wrapper .hl-emblem-img {
          width: 88px;
          height: 88px;
          object-fit: contain;
          background: transparent;
          filter: drop-shadow(0 0 12px color-mix(in srgb, var(--ac) 55%, transparent)) drop-shadow(0 2px 6px rgba(0, 0, 0, 0.45));
        }

        .quantum-id-wrapper .hl-emblem-cap {
          margin-top: 5px;
          font-size: 7.5px;
          font-weight: 700;
          letter-spacing: .22em;
          color: var(--ac);
          text-transform: uppercase;
        }

        .quantum-id-wrapper .brand {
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

        .quantum-id-wrapper .lgw {
          width: 76px;
          height: 76px;
          flex: none;
        }

        .quantum-id-wrapper .lgw img {
          width: 100%;
          height: 100%;
          object-fit: contain;
          display: block;
          filter: drop-shadow(0 3px 6px rgba(0, 0, 0, .5));
        }

        .quantum-id-wrapper .card[data-o="true"] .lgw img {
          filter: drop-shadow(0 0 1.5px #fff) drop-shadow(0 0 1.5px #fff) drop-shadow(0 3px 6px rgba(0, 0, 0, .5));
        }

        .quantum-id-wrapper .co {
          display: flex;
          flex-direction: column;
          line-height: 1.05;
        }

        .quantum-id-wrapper .co span,
        .quantum-id-wrapper .co em {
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

        .quantum-id-wrapper .co span {
          background: linear-gradient(180deg, #fff, #b9d3ff);
          -webkit-background-clip: text;
          background-clip: text;
          color: transparent;
        }

        .quantum-id-wrapper .co em {
          color: var(--ac);
        }

        .quantum-id-wrapper .cs {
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

        .quantum-id-wrapper .ad {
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

        .quantum-id-wrapper .brand.sm {
          top: 12px;
          left: 0;
          right: 0;
          justify-content: center;
          gap: 8px;
        }

        .quantum-id-wrapper .brand.sm .lgw {
          width: 40px;
          height: 40px;
        }

        .quantum-id-wrapper .brand.sm .co span,
        .quantum-id-wrapper .brand.sm .co em {
          display: inline;
          font-size: calc(var(--fs) * .62px);
        }

        .quantum-id-wrapper .brand.sm .cs {
          margin-top: 3px;
          letter-spacing: .4em;
          font-size: 7.5px;
        }

        .quantum-id-wrapper .photo {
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
        }

        .quantum-id-wrapper .photo img.photo-img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
          image-rendering: -webkit-optimize-contrast;
          image-rendering: crisp-edges;
          transform: scale(1.02);
        }

        .quantum-id-wrapper .photo-glass {
          position: absolute;
          inset: 0;
          pointer-events: none;
          background: linear-gradient(135deg, rgba(255,255,255,0.2) 0%, transparent 45%, rgba(255,255,255,0.1) 70%, transparent 100%);
          mix-blend-mode: overlay;
        }

        .quantum-id-wrapper .qrb {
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

        .quantum-id-wrapper .qrb svg,
        .quantum-id-wrapper .qrb img {
          width: 100%;
          height: 100%;
          display: block;
        }

        .quantum-id-wrapper .live {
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

        .quantum-id-wrapper .nm {
          position: absolute;
          left: 22px;
          right: 22px;
          top: 252px;
          text-align: center;
          transform: translateZ(24px);
        }

        .quantum-id-wrapper .nm b.nb {
          display: block;
          font: 700 24px / 1.1 Rajdhani, sans-serif;
          letter-spacing: .03em;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          text-shadow: 0 2px 8px rgba(0, 0, 0, .5);
        }

        .quantum-id-wrapper .micro {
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

        .quantum-id-wrapper .strip {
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

        .quantum-id-wrapper .uv {
          position: absolute;
          opacity: 0;
          transition: opacity .4s ease;
          color: #b6ff4d;
          text-shadow: 0 0 12px #7dff00;
          font-weight: 700;
          pointer-events: none;
          transform: translateZ(20px);
        }

        .quantum-id-wrapper .stage.uvon .uv {
          opacity: 1;
          filter: brightness(2.4);
        }

        .quantum-id-wrapper .stage.uvon .face {
          filter: brightness(.5) saturate(1.3);
        }

        .quantum-id-wrapper .uvl {
          right: 6px;
          top: 262px;
          width: 128px;
          height: 128px;
        }

        .quantum-id-wrapper .uvl span {
          display: block;
          width: 100%;
          height: 100%;
          background: #b6ff4d;
          -webkit-mask: var(--m) center/contain no-repeat;
          mask: var(--m) center/contain no-repeat;
        }

        .quantum-id-wrapper .stage.uvon .uvl {
          filter: brightness(1.6) drop-shadow(0 0 8px #7dff00) drop-shadow(0 0 18px #7dff00);
        }

        .quantum-id-wrapper .bg {
          position: absolute;
          left: 22px;
          right: 22px;
          top: 60px;
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 5px 10px;
          transform: translateZ(10px);
        }

        .quantum-id-wrapper .bg div {
          min-width: 0;
        }

        .quantum-id-wrapper .bg small,
        .quantum-id-wrapper .rt small {
          display: block;
          font: 700 8.5px Rajdhani, sans-serif;
          letter-spacing: .16em;
          color: var(--ac);
        }

        .quantum-id-wrapper .bg b {
          display: block;
          font: 600 13px / 1.2 Rajdhani, sans-serif;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .quantum-id-wrapper .bg .s2 {
          grid-column: span 2;
        }

        .quantum-id-wrapper .bg i {
          font: italic 500 9px Rajdhani, sans-serif;
          color: #b9c9e6;
        }

        .quantum-id-wrapper .rt {
          position: absolute;
          left: 20px;
          right: 20px;
          top: 272px;
          padding: 6px 9px;
          border: 1px solid rgba(255, 255, 255, .2);
          border-radius: 8px;
          background: rgba(0, 0, 0, .18);
          font-size: 9px;
          line-height: 1.3;
          color: #cfe0f7;
          transform: translateZ(10px);
          box-sizing: border-box;
          z-index: 10;
        }

        .quantum-id-wrapper .sgp {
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

        .quantum-id-wrapper .sgp img {
          width: 100%;
          height: 100%;
          object-fit: contain;
          mix-blend-mode: multiply;
        }

        .quantum-id-wrapper .sgp:after {
          content: "";
          position: absolute;
          left: 10px;
          right: 10px;
          bottom: 8px;
          border-bottom: 1px solid #8a94a8;
        }

        .quantum-id-wrapper .sgl {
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

        .quantum-id-wrapper .dband {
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

        .quantum-id-wrapper .dband span {
          writing-mode: vertical-rl;
          transform: rotate(180deg);
          font: 700 8.5px Rajdhani, sans-serif;
          letter-spacing: .3em;
          color: var(--dt, #06122e);
          white-space: nowrap;
          text-transform: uppercase;
        }

        .quantum-id-wrapper .dband.pb {
          left: auto;
          right: 0;
          background: color-mix(in srgb, var(--dc, var(--ac)) 55%, #000);
          box-shadow: -2px 0 10px rgba(0, 0, 0, .35);
        }

        .quantum-id-wrapper .dband.pb span {
          transform: none;
          color: #fff;
        }

        .quantum-id-wrapper .tw {
          animation: tw 5s ease-in-out infinite alternate;
        }

        @keyframes tw {
          to {
            opacity: .45;
          }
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

          header, nav, aside, footer, .panel, .grid-layout, .row, button, input, select, .stage, .quantum-id-wrapper > .stage {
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

      {/* Main 3D Interactive Stage */}
      <div className={`stage ${uvOn ? "uvon" : ""}`} ref={stageRef}>
        <div
          className="card"
          ref={cardRef}
          data-a={logoSrc && logoHasAlpha ? "1" : "0"}
          data-o={logoOutline ? "true" : undefined}
        >
          {/* Physical 6 Depth Slab Layers */}
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div
              key={i}
              className="slab"
              style={{ transform: `translateZ(${i - 3.5}px)` }}
            />
          ))}

          {/* FRONT FACE */}
          <div className="face front">
            {/* Department vertical ribbon */}
            <div className="dband">
              <span>{d.department || "—"}</span>
            </div>
            {/* Position right ribbon */}
            <div className="dband pb">
              <span>{d.position || "—"}</span>
            </div>

            {/* Generative Starfield */}
            <StarfieldGu seed={7} accent={d.accentColor} />

            {/* Ambient Translucent Company Logo Watermark */}
            <div className="logo-watermark">
              <img src={logoSrc} alt="" />
            </div>

            {/* Top and Bottom Microtext */}
            <div className="micro" style={{ top: 0 }}>
              {microText}
            </div>
            <div className="micro" style={{ top: "434px" }}>
              {microText}
            </div>

            {/* Hologram & UV Seals */}
            <div className="hl" />
            <div className="uv uvl">
              <span />
            </div>

            {/* Brand Header */}
            <div className="brand">
              <div className="lgw">
                <img className="lg" src={logoSrc} alt={`${d.org} logo`} />
              </div>
              <div>
                <div className="co">
                  <span className="n1">{name1}</span>
                  <em className="n2">{name2}</em>
                </div>
                <div className="cs">{d.companyType.toUpperCase()}</div>
                <div className="ad">{d.address}</div>
              </div>
            </div>

            {/* Photo Avatar */}
            <div className="photo" id="ph">
              {d.photoUrl ? (
                <img
                  src={d.photoUrl}
                  alt={d.displayName}
                  className="photo-img"
                />
              ) : (
                <span>{initials}</span>
              )}
              <div className="photo-glass" />
            </div>

            {/* Dynamic QR Code Box */}
            <div className="qrb" id="qr">
              {d.qrSvg ? (
                <div
                  dangerouslySetInnerHTML={{ __html: d.qrSvg }}
                  className="w-full h-full [&>svg]:w-full [&>svg]:h-full [&>svg]:block"
                />
              ) : (
                <img src={d.qr} alt={`QR Code for ${d.displayName}`} />
              )}
            </div>

            {/* Live Indicator below QR */}
            <div className="live">SECURE · DIGITAL ID</div>

            {/* Employee Name */}
            <div className="nm">
              <b className="nb" ref={nameRef}>
                {d.displayName}
              </b>
            </div>

            {/* Prominent Embedded Holographic Company Logo Emblem (Right of QR, no square box) */}
            <div className="hl-emblem">
              <img src={logoSrc} alt="Company logo emblem" className="hl-emblem-img" />
              <span className="hl-emblem-cap">OFFICIAL CREDENTIAL</span>
            </div>

            {/* UV Watermark on Front */}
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
              AUTHENTIC · {d.orgInitials}
            </div>

            {/* Rainbow Bottom Security Strip */}
            <div className="strip">{d.category || "REGULAR"}</div>

            {/* Hologram & Glare */}
            <div className="holo" />
            <div className="glare" />
          </div>

          {/* BACK FACE */}
          <div className="face back">
            {/* Department vertical ribbon */}
            <div className="dband">
              <span>{d.department || "—"}</span>
            </div>
            <div className="dband pb">
              <span>{d.position || "—"}</span>
            </div>

            {/* Generative Starfield */}
            <StarfieldGu seed={20} accent={d.accentColor} />

            {/* Ambient Translucent Company Logo Watermark */}
            <div className="logo-watermark">
              <img src={logoSrc} alt="" />
            </div>

            {/* Top and Bottom Microtext */}
            <div className="micro" style={{ top: 0 }}>
              {microText}
            </div>
            <div className="micro" style={{ top: "434px" }}>
              {microText}
            </div>

            {/* Small Brand Header */}
            <div className="brand sm">
              <div className="lgw">
                <img className="lg" src={logoSrc} alt="" />
              </div>
              <div>
                <div className="co">
                  <span className="n1">{name1}</span>{" "}
                  <em className="n2">{name2}</em>
                </div>
                <div className="cs">{d.companyType.toUpperCase()}</div>
              </div>
            </div>

            {/* Details Grid */}
            <div className="bg">
              <div>
                <small>DATE HIRED</small>
                <b>{d.hireDate || "—"}</b>
              </div>
              <div>
                <small>RENEW BY</small>
                <b>{d.renewBy}</b>
              </div>
              <div className="s2">
                <i>Renewed every year-end (December 31).</i>
              </div>
              <div className="s2">
                <small>EMERGENCY CONTACT</small>
                <b>
                  {d.emergencyContact?.name || "—"} ·{" "}
                  {d.emergencyContact?.phone || "—"}
                </b>
              </div>
              <div>
                <small>SSS NO.</small>
                <b className="font-mono">{sssVal}</b>
              </div>
              <div>
                <small>TIN NO.</small>
                <b className="font-mono">{tinVal}</b>
              </div>
              <div>
                <small>PHILHEALTH NO.</small>
                <b className="font-mono">{phVal}</b>
              </div>
              <div>
                <small>PAG-IBIG NO.</small>
                <b className="font-mono">{pgVal}</b>
              </div>
              <div>
                <small>BLOOD TYPE</small>
                <b>{d.bloodType || "—"}</b>
              </div>
            </div>

            {/* Return Policy */}
            <div className="rt">
              <small>RETURN POLICY</small>
              <span>{d.returnPolicy}</span>
            </div>

            {/* Signature Box */}
            <div className="sgp">
              {d.employeeSignatureUrl ? (
                <img src={d.employeeSignatureUrl} alt="Signature of Employee" />
              ) : null}
            </div>
            <div className="sgl">SIGNATURE OF EMPLOYEE</div>

            {/* UV Watermark on Back */}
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
              {d.orgInitials} · VERIFIED
            </div>

            {/* Rainbow Strip on Back */}
            <div className="strip">
              {fullBackStripText}
            </div>

            {/* Hologram & Glare */}
            <div className="holo" />
            <div className="glare" />
          </div>
        </div>
      </div>

      {/* Interactive Controls & High Resolution Download Bar */}
      {showControls && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2 print:hidden">
          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            className="rounded-lg bg-brand px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-brand-hover active:scale-95"
          >
            {flipped ? "Show Front" : "Flip card (Show Back)"}
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="rounded-lg border border-line bg-surface px-3.5 py-2 text-xs font-bold text-ink shadow-xs transition hover:bg-surface-hover active:scale-95"
          >
            🖨️ Print ID Badge (CR80)
          </button>
          <button
            type="button"
            disabled={downloading}
            onClick={() => handleExportHd("front")}
            className="rounded-lg border border-line bg-surface px-3 py-2 text-xs font-semibold text-ink shadow-xs transition hover:bg-surface-hover active:scale-95 disabled:opacity-50"
          >
            ⬇️ Front (HD)
          </button>
          <button
            type="button"
            disabled={downloading}
            onClick={() => handleExportHd("back")}
            className="rounded-lg border border-line bg-surface px-3 py-2 text-xs font-semibold text-ink shadow-xs transition hover:bg-surface-hover active:scale-95 disabled:opacity-50"
          >
            ⬇️ Back (HD)
          </button>
          <button
            type="button"
            disabled={downloading}
            onClick={handleExportCombinedHd}
            className="rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 active:scale-95 disabled:opacity-50"
          >
            🌟 Full Badge (Front + Back HD)
          </button>
          <button
            type="button"
            onClick={() => setUvOn((u) => !u)}
            className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition active:scale-95 ${
              uvOn
                ? "border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                : "border-line bg-surface text-ink hover:bg-surface-hover"
            }`}
          >
            UV light: {uvOn ? "ON (Glowing)" : "OFF"}
          </button>
          <button
            type="button"
            onClick={() => setLogoOutline((o) => !o)}
            className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition active:scale-95 ${
              logoOutline
                ? "border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300"
                : "border-line bg-surface text-ink hover:bg-surface-hover"
            }`}
          >
            Logo outline: {logoOutline ? "ON" : "OFF"}
          </button>
          <button
            type="button"
            onClick={() => setMaskedGov((m) => !m)}
            className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition active:scale-95 ${
              maskedGov
                ? "border-line bg-surface text-ink hover:bg-surface-hover"
                : "border-amber-500 bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300"
            }`}
          >
            Mask gov. numbers: {maskedGov ? "ON" : "OFF (Revealed)"}
          </button>
        </div>
      )}

      {/* EXCLUSIVE PRINT BADGE CONTAINER: 100% WYSIWYG Front & Back CR80 Cards on Paper */}
      <div id="print-id-container" className={`id-card-print-area ${uvOn ? "uvon" : ""}`} aria-hidden="true">
        <div className="print-sheet-center">
          {/* Print Front Card */}
          <div
            className="print-card-box card"
            data-a={logoSrc && logoHasAlpha ? "1" : "0"}
            data-o={logoOutline ? "true" : undefined}
          >
            <div className="face front" style={{ transform: "none", position: "relative", width: "280px", height: "440px" }}>
              <PrintCardBackdropSvg
                uid="idcard"
                side="front"
                color1={d.color1 || "#06122e"}
                color2={d.color2 || "#0b2a5c"}
                accentColor={d.accentColor || "#35d0ff"}
                deptColor={d.departmentColor || d.accentColor || "#35d0ff"}
              />
              <div className="dband" style={{ zIndex: 4 }}><span>{d.department || "—"}</span></div>
              <div className="dband pb" style={{ zIndex: 4 }}><span>{d.position || "—"}</span></div>
              <StarfieldGu seed={7} accent={d.accentColor} />
              {logoSrc && (
                <div style={{ position: "absolute", left: "50%", top: "52%", transform: "translate(-50%, -50%)", width: "210px", height: "210px", pointerEvents: "none", opacity: 0.16, zIndex: 2 }}>
                  <img src={logoSrc} alt="" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
                </div>
              )}
              <div className="micro" style={{ top: 0, zIndex: 5 }}>
                {microText}
              </div>
              <div className="micro" style={{ top: "434px", zIndex: 5 }}>
                {microText}
              </div>
              <div className="brand" style={{ zIndex: 5, transform: "none" }}>
                <div className="lgw"><img className="lg" src={logoSrc} alt="Company logo" /></div>
                <div>
                  <div className="co"><span className="n1">{name1}</span><em className="n2">{name2}</em></div>
                  <div className="cs">{d.companyType.toUpperCase()}</div>
                  <div className="ad">{d.address}</div>
                </div>
              </div>
              <div className="photo" style={{ zIndex: 5, transform: "none" }}>
                {d.photoUrl ? <img src={d.photoUrl} alt={d.displayName} className="photo-img" /> : <span>{initials}</span>}
              </div>
              <div className="qrb" style={{ zIndex: 5, transform: "none" }}>
                {d.qrSvg ? (
                  <div dangerouslySetInnerHTML={{ __html: d.qrSvg }} className="w-full h-full [&>svg]:w-full [&>svg]:h-full [&>svg]:block" />
                ) : (
                  <img src={d.qr} alt="DTR QR Code" />
                )}
              </div>
              <div className="live" style={{ zIndex: 5, transform: "none" }}>SECURE · DIGITAL ID</div>
              <div className="nm" style={{ zIndex: 5, transform: "none" }}><b className="nb">{d.displayName}</b></div>
              <div style={{ position: "absolute", left: "148px", top: "280px", width: "108px", height: "108px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", zIndex: 5 }}>
                {logoSrc ? <img src={logoSrc} alt="" style={{ width: "88px", height: "88px", objectFit: "contain", filter: "drop-shadow(0 0 16px var(--ac))", opacity: 0.9 }} /> : null}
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
                  AUTHENTIC · {d.orgInitials}
                </div>
              )}
              <div className="strip" style={{ zIndex: 5, transform: "none" }}>{(d.category || "REGULAR").toUpperCase()}</div>
            </div>
          </div>

          {/* Print Back Card */}
          <div
            className="print-card-box card"
            data-a={logoSrc && logoHasAlpha ? "1" : "0"}
            data-o={logoOutline ? "true" : undefined}
          >
            <div className="face back" style={{ transform: "none", position: "relative", width: "280px", height: "440px" }}>
              <PrintCardBackdropSvg
                uid="idcard"
                side="back"
                color1={d.color1 || "#06122e"}
                color2={d.color2 || "#0b2a5c"}
                accentColor={d.accentColor || "#35d0ff"}
                deptColor={d.departmentColor || d.accentColor || "#35d0ff"}
              />
              <div className="dband" style={{ zIndex: 4 }}><span>{d.department || "—"}</span></div>
              <div className="dband pb" style={{ zIndex: 4 }}><span>{d.position || "—"}</span></div>
              <StarfieldGu seed={20} accent={d.accentColor} />
              {logoSrc && (
                <div style={{ position: "absolute", left: "50%", top: "52%", transform: "translate(-50%, -50%)", width: "210px", height: "210px", pointerEvents: "none", opacity: 0.16, zIndex: 2 }}>
                  <img src={logoSrc} alt="" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
                </div>
              )}
              <div className="micro" style={{ top: 0, zIndex: 5 }}>
                {microText}
              </div>
              <div className="micro" style={{ top: "434px", zIndex: 5 }}>
                {microText}
              </div>
              <div className="brand sm" style={{ zIndex: 5, transform: "none" }}>
                <div className="lgw"><img className="lg" src={logoSrc} alt="" /></div>
                <div>
                  <div className="co"><span className="n1">{name1}</span> <em className="n2">{name2}</em></div>
                  <div className="cs">{d.companyType.toUpperCase()}</div>
                </div>
              </div>
              <div className="bg" style={{ zIndex: 5, transform: "none" }}>
                <div><small>DATE HIRED</small><b>{d.hireDate || "—"}</b></div>
                <div><small>RENEW BY</small><b>{d.renewBy}</b></div>
                <div className="s2"><i>Renewed every year-end (December 31).</i></div>
                <div className="s2"><small>EMERGENCY CONTACT</small><b>{d.emergencyContact?.name || "—"} · {d.emergencyContact?.phone || "—"}</b></div>
                <div><small>SSS NO.</small><b>{maskedGov ? "•••-•••-•••-•••" : (d.govRaw?.sss || "—")}</b></div>
                <div><small>TIN NO.</small><b>{maskedGov ? "•••-•••-•••-•••" : (d.govRaw?.tin || "—")}</b></div>
                <div><small>PHILHEALTH NO.</small><b>{maskedGov ? "••-•••••••••-•" : (d.govRaw?.philhealth || "—")}</b></div>
                <div><small>PAG-IBIG NO.</small><b>{maskedGov ? "••••-••••-••••" : (d.govRaw?.pagibig || "—")}</b></div>
                <div><small>BLOOD TYPE</small><b>{d.bloodType || "—"}</b></div>
              </div>
              <div className="rt" style={{ zIndex: 5, transform: "none" }}>
                <small>RETURN POLICY</small>
                <span>{d.returnPolicy}</span>
              </div>
              <div className="sgp" style={{ zIndex: 5 }}>
                {d.employeeSignatureUrl && <img src={d.employeeSignatureUrl} alt="Employee signature" />}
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
                  {d.orgInitials} · VERIFIED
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
