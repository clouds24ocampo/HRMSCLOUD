"use client";

import { Icon, type IconName } from "@/components/Icon";

// Flat icon tile (QCC brand: borders before shadows, one accent colour for the active state, motion only on state change).
// Kept under the old name so Nav and HeaderBadges need no edits.
export function GlassIcon3D({
  name,
  active = false,
  size = "md",
  className = "",
}: {
  name: IconName;
  active?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const box = { sm: "h-7 w-7 rounded-lg", md: "h-8 w-8 rounded-lg", lg: "h-10 w-10 rounded-xl" }[size];
  const glyph = { sm: "h-3.5 w-3.5", md: "h-4 w-4", lg: "h-5 w-5" }[size];
  return (
    <div
      className={`flex shrink-0 items-center justify-center border transition-colors ${box} ${
        active ? "border-brand/40 bg-brand/10 text-brand" : "border-line bg-bg text-muted group-hover:text-ink"
      } ${className}`}
    >
      <Icon name={name} className={glyph} />
    </div>
  );
}
