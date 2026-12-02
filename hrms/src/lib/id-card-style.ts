// Small pure helpers for drawing the ID card, kept apart so they can be tested.

const HEX = /^#([0-9a-fA-F]{2})([0-9a-fA-F]{2})([0-9a-fA-F]{2})$/;

// WCAG relative luminance of a #rrggbb color (0 = black, 1 = white).
function luminance(hex: string): number {
  const m = HEX.exec(hex);
  if (!m) return 0;
  const [r, g, b] = [m[1], m[2], m[3]].map((h) => {
    const c = parseInt(h, 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** White or near-black text, whichever reads better on the given background. */
export function readableOn(hex: string): "#ffffff" | "#0f172a" {
  return luminance(hex) > 0.4 ? "#0f172a" : "#ffffff";
}

/** Up to two capital letters for a logo placeholder: "Quantum Cloud Corporation" -> "QC". */
export function initialsOf(name: string): string {
  const letters = name.split(/\s+/).filter((w) => /^\p{L}/u.test(w)).map((w) => w[0].toUpperCase());
  return (letters.length > 1 ? letters[0] + letters[1] : letters[0] ?? "").slice(0, 2) || "?";
}

/** The card header: the chosen color, deepening toward one corner. */
export const headerGradient = (accent: string) => `linear-gradient(135deg, ${accent}, color-mix(in srgb, ${accent} 62%, black))`;

/** Default department color mapping matching the Quantum Cloud ID Studio */
export const DEFAULT_DEPARTMENT_COLORS: [string, string][] = [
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

/** Contrast text color for the department band */
export function departmentTextColor(hex: string): string {
  const clean = hex.replace("#", "");
  const n = parseInt(clean, 16);
  if (isNaN(n) || clean.length < 6) return "#ffffff";
  const lum = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum > 0.55 ? "#06122e" : "#ffffff";
}

/** Pre-configured annual ID themes that Super Admins can assign per calendar year */
export const ANNUAL_ID_THEMES = [
  { year: 2026, name: "Midnight Blue", c1: "#06122e", c2: "#0b2a5c", ac: "#35d0ff" },
  { year: 2027, name: "Emerald Cyber", c1: "#04201a", c2: "#0a4a3a", ac: "#3dffb0" },
  { year: 2028, name: "Crimson Ruby", c1: "#240710", c2: "#5a0f26", ac: "#ff5a7a" },
  { year: 2029, name: "Graphite Gold", c1: "#14161c", c2: "#3a4150", ac: "#e7c36a" },
  { year: 2030, name: "Electric Violet", c1: "#15082b", c2: "#331266", ac: "#b366ff" },
] as const;

