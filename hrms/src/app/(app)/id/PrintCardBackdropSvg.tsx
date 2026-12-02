import React from "react";

/**
 * Full-bleed vector SVG card backdrop rendered inside print ID cards.
 *
 * Why an inline <svg> backdrop?
 * Browsers strip CSS `background: linear-gradient(...)` unless the user manually ticks
 * "Background graphics" in the Print dialog, which turns dark ID cards completely white
 * and makes white text unreadable. Inline SVG shapes ALWAYS print at full vector fidelity
 * regardless of the browser's "Background graphics" setting, guaranteeing 100% WYSIWYG print.
 */
export function PrintCardBackdropSvg({
  uid,
  side,
  color1,
  color2,
  accentColor,
  deptColor,
}: {
  uid: string;
  side: "front" | "back";
  color1: string;
  color2: string;
  accentColor: string;
  deptColor: string;
}) {
  const idBase = `pbg-${uid}-${side}`;
  return (
    <svg
      className="print-bg-svg"
      viewBox="0 0 280 440"
      width="280"
      height="440"
      preserveAspectRatio="none"
      aria-hidden="true"
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        zIndex: 0,
        pointerEvents: "none",
      }}
    >
      <defs>
        {/* 165-degree base cosmic gradient matching .face */}
        <linearGradient id={`${idBase}-base`} x1="15%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stopColor={color1 || "#06122e"} />
          <stop offset="100%" stopColor={color2 || "#0b2a5c"} />
        </linearGradient>

        {/* Top-left accent nebula glow */}
        <radialGradient id={`${idBase}-neb1`} cx="18%" cy="12%" r="55%">
          <stop offset="0%" stopColor={accentColor || "#35d0ff"} stopOpacity="0.32" />
          <stop offset="100%" stopColor={accentColor || "#35d0ff"} stopOpacity="0" />
        </radialGradient>

        {/* Mid-right purple nebula glow */}
        <radialGradient id={`${idBase}-neb2`} cx="88%" cy="62%" r="58%">
          <stop offset="0%" stopColor="#8c46ff" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#8c46ff" stopOpacity="0" />
        </radialGradient>

        {/* Bottom-left rose nebula glow */}
        <radialGradient id={`${idBase}-neb3`} cx="30%" cy="98%" r="52%">
          <stop offset="0%" stopColor="#ff4696" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#ff4696" stopOpacity="0" />
        </radialGradient>

        {/* Bottom rainbow holographic strip */}
        <linearGradient id={`${idBase}-strip`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#00b4ff" />
          <stop offset="20%" stopColor="#7a5cff" />
          <stop offset="42%" stopColor="#ff3d9a" />
          <stop offset="64%" stopColor="#ffcf33" />
          <stop offset="84%" stopColor="#00e0b0" />
          <stop offset="100%" stopColor="#00b4ff" />
        </linearGradient>
      </defs>

      {/* Base dark cosmic card body + 3 nebula glows */}
      <rect x="0" y="0" width="280" height="440" fill={`url(#${idBase}-base)`} />
      <rect x="0" y="0" width="280" height="440" fill={`url(#${idBase}-neb1)`} />
      <rect x="0" y="0" width="280" height="440" fill={`url(#${idBase}-neb2)`} />
      <rect x="0" y="0" width="280" height="440" fill={`url(#${idBase}-neb3)`} />

      {/* Left Department Vertical Band */}
      <rect x="0" y="0" width="14" height="440" fill={deptColor || accentColor || "#35d0ff"} />

      {/* Right Position Vertical Band (55% deptColor mixed with 45% black) */}
      <rect x="266" y="0" width="14" height="440" fill={deptColor || accentColor || "#35d0ff"} />
      <rect x="266" y="0" width="14" height="440" fill="#000000" fillOpacity="0.45" />

      {/* Front QR white backing & Back signature white pad (guaranteed even if background-graphics is OFF) */}
      {side === "front" ? (
        <rect x="22" y="280" width="110" height="110" rx="12" ry="12" fill="#ffffff" />
      ) : (
        <>
          <rect x="20" y="344" width="240" height="46" rx="6" ry="6" fill="#ffffff" />
        </>
      )}

      {/* Bottom Rainbow Strip */}
      <rect x="0" y="412" width="280" height="28" fill={`url(#${idBase}-strip)`} />

      {/* Crisp subtle inner border */}
      <rect
        x="0.5"
        y="0.5"
        width="279"
        height="439"
        rx="18"
        ry="18"
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.22"
        strokeWidth="1"
      />
    </svg>
  );
}
