"use client";

import React from "react";
import { Icon, type IconName } from "@/components/Icon";

type GlassCategory = "sapphire" | "amethyst" | "emerald" | "cyan" | "amber" | "rose" | "titanium";

function getCategory(name: IconName): GlassCategory {
  switch (name) {
    case "home":
    case "employee":
    case "chat":
    case "notification":
      return "sapphire";
    case "organization":
    case "recruitment":
    case "documents":
    case "id":
    case "policies":
    case "handbook":
    case "contract":
      return "amethyst";
    case "schedule":
    case "dtr":
    case "location":
    case "overtime":
    case "leave":
    case "dailyReport":
    case "clock":
    case "timeline":
      return "emerald";
    case "worksync":
    case "analytics":
    case "reports":
      return "cyan";
    case "payroll":
    case "payslip":
    case "cashAdvance":
    case "incentive":
      return "amber";
    case "performance":
    case "learning":
      return "rose";
    case "settings":
    case "users":
    case "audit":
    case "menu":
    default:
      return "titanium";
  }
}

// Generate deterministic animation delay based on icon name so all icons don't flash simultaneously
function getAnimationDelay(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash << 5) - hash + name.charCodeAt(i);
    hash |= 0;
  }
  const delaySec = (Math.abs(hash) % 35) / 10; // 0.0s to 3.5s delay
  return `${delaySec}s`;
}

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
  const cat = getCategory(name);
  const animDelay = getAnimationDelay(name);

  // Size definitions
  const sizeClasses = {
    sm: "w-7 h-7 rounded-lg text-[13px]",
    md: "w-8 h-8 rounded-xl text-[15px]",
    lg: "w-10 h-10 rounded-2xl text-[18px]",
  }[size];

  const glyphSize = {
    sm: "h-3.5 w-3.5",
    md: "h-4 w-4",
    lg: "h-5 w-5",
  }[size];

  // Truly transparent glass gemstone profiles (ultra-clear, comfortable for eyes)
  const categoryStyles: Record<
    GlassCategory,
    {
      lightTint: string;
      darkTint: string;
      lightBorder: string;
      darkBorder: string;
      lightColor: string;
      darkColor: string;
      glowColor: string;
    }
  > = {
    sapphire: {
      lightTint: "rgba(59, 130, 246, 0.12)",
      darkTint: "rgba(59, 130, 246, 0.22)",
      lightBorder: "rgba(147, 197, 253, 0.55)",
      darkBorder: "rgba(96, 165, 250, 0.35)",
      lightColor: "text-blue-600",
      darkColor: "dark:text-blue-300",
      glowColor: "rgba(59, 130, 246, 0.28)",
    },
    amethyst: {
      lightTint: "rgba(168, 85, 247, 0.12)",
      darkTint: "rgba(168, 85, 247, 0.22)",
      lightBorder: "rgba(216, 180, 254, 0.55)",
      darkBorder: "rgba(192, 132, 252, 0.35)",
      lightColor: "text-purple-600",
      darkColor: "dark:text-purple-300",
      glowColor: "rgba(168, 85, 247, 0.28)",
    },
    emerald: {
      lightTint: "rgba(16, 185, 129, 0.12)",
      darkTint: "rgba(16, 185, 129, 0.22)",
      lightBorder: "rgba(110, 231, 183, 0.55)",
      darkBorder: "rgba(52, 211, 153, 0.35)",
      lightColor: "text-emerald-600",
      darkColor: "dark:text-emerald-300",
      glowColor: "rgba(16, 185, 129, 0.28)",
    },
    cyan: {
      lightTint: "rgba(6, 182, 212, 0.12)",
      darkTint: "rgba(6, 182, 212, 0.22)",
      lightBorder: "rgba(103, 232, 249, 0.55)",
      darkBorder: "rgba(34, 211, 238, 0.35)",
      lightColor: "text-cyan-600",
      darkColor: "dark:text-cyan-300",
      glowColor: "rgba(6, 182, 212, 0.28)",
    },
    amber: {
      lightTint: "rgba(245, 158, 11, 0.12)",
      darkTint: "rgba(245, 158, 11, 0.22)",
      lightBorder: "rgba(252, 211, 77, 0.55)",
      darkBorder: "rgba(251, 191, 36, 0.35)",
      lightColor: "text-amber-600",
      darkColor: "dark:text-amber-300",
      glowColor: "rgba(245, 158, 11, 0.28)",
    },
    rose: {
      lightTint: "rgba(244, 63, 94, 0.12)",
      darkTint: "rgba(244, 63, 94, 0.22)",
      lightBorder: "rgba(253, 164, 175, 0.55)",
      darkBorder: "rgba(251, 113, 133, 0.35)",
      lightColor: "text-rose-600",
      darkColor: "dark:text-rose-300",
      glowColor: "rgba(244, 63, 94, 0.28)",
    },
    titanium: {
      lightTint: "rgba(100, 116, 139, 0.12)",
      darkTint: "rgba(100, 116, 139, 0.22)",
      lightBorder: "rgba(203, 213, 225, 0.55)",
      darkBorder: "rgba(148, 163, 184, 0.35)",
      lightColor: "text-slate-600",
      darkColor: "dark:text-slate-300",
      glowColor: "rgba(100, 116, 139, 0.28)",
    },
  };

  const st = categoryStyles[cat];

  return (
    <>
      <style>{`
        @keyframes glass-sheen {
          0% {
            transform: translateX(-160%) skewX(-20deg);
            opacity: 0;
          }
          15% {
            opacity: 0.65;
          }
          30% {
            transform: translateX(220%) skewX(-20deg);
            opacity: 0;
          }
          100% {
            transform: translateX(220%) skewX(-20deg);
            opacity: 0;
          }
        }

        @keyframes glass-gentle-float {
          0%, 100% {
            transform: translateY(0px);
          }
          50% {
            transform: translateY(-1.5px);
          }
        }

        @keyframes glass-ambient-pulse {
          0%, 100% {
            box-shadow: 0 3px 12px -1px var(--pulse-glow), inset 0 1.5px 1px 0 rgba(255, 255, 255, 0.9);
          }
          50% {
            box-shadow: 0 5px 18px 2px var(--pulse-glow), inset 0 1.5px 1.5px 0 rgba(255, 255, 255, 1);
          }
        }

        .glass-crystal-box {
          position: relative;
          overflow: hidden;
          backdrop-filter: blur(14px) saturate(190%);
          -webkit-backdrop-filter: blur(14px) saturate(190%);
          will-change: transform, box-shadow;
          animation: glass-gentle-float 4.8s ease-in-out infinite;
        }

        .glass-crystal-sheen {
          position: absolute;
          inset: 0;
          width: 60%;
          height: 100%;
          background: linear-gradient(
            90deg,
            transparent,
            rgba(255, 255, 255, 0.55),
            transparent
          );
          pointer-events: none;
          animation: glass-sheen 5.5s cubic-bezier(0.4, 0, 0.2, 1) infinite;
        }

        .dark .glass-crystal-sheen {
          background: linear-gradient(
            90deg,
            transparent,
            rgba(255, 255, 255, 0.25),
            transparent
          );
        }

        .glass-crystal-box:hover .glass-crystal-sheen {
          animation-duration: 2.2s;
        }

        .glass-active-pulse {
          animation: glass-ambient-pulse 3.2s ease-in-out infinite;
        }

        @media (prefers-reduced-motion: reduce) {
          .glass-crystal-box,
          .glass-crystal-sheen,
          .glass-active-pulse {
            animation: none !important;
          }
        }
      `}</style>

      <div
        className={`glass-crystal-box group-hover:scale-[1.07] group-hover:-translate-y-0.5 flex shrink-0 items-center justify-center transition-all duration-300 ${sizeClasses} ${st.lightColor} ${st.darkColor} ${
          active
            ? "glass-active-pulse scale-[1.06]"
            : "shadow-xs"
        } ${className}`}
        style={{
          animationDelay: animDelay,
          // Transparent Glass Physics: Translucent surface revealing underlying layers
          background: `linear-gradient(135deg, rgba(255, 255, 255, 0.42) 0%, rgba(255, 255, 255, 0.10) 45%, ${st.lightTint} 100%)`,
          borderColor: active ? st.lightBorder : "rgba(255, 255, 255, 0.65)",
          borderWidth: "1px",
          borderStyle: "solid",
          boxShadow: active
            ? `0 4px 16px -1px ${st.glowColor}, inset 0 1.5px 1px 0 rgba(255, 255, 255, 0.95), inset 0 -1px 2px 0 rgba(0, 0, 0, 0.06)`
            : `0 3px 10px -2px rgba(15, 23, 42, 0.08), inset 0 1.5px 1px 0 rgba(255, 255, 255, 0.9), inset 0 -1px 1px 0 rgba(0, 0, 0, 0.04)`,
          ["--pulse-glow" as string]: st.glowColor,
        }}
      >
        {/* Animated Light Sheen Sweep Across Transparent Glass */}
        <div
          className="glass-crystal-sheen"
          style={{ animationDelay: animDelay }}
          aria-hidden="true"
        />

        {/* 3D Specular Curved Reflection (Crystal lens reflection on upper half) */}
        <div
          className="pointer-events-none absolute inset-x-0.5 top-0.5 h-[46%] rounded-t-[10px] bg-gradient-to-b from-white/75 via-white/20 to-transparent dark:from-white/35 dark:via-white/5"
          aria-hidden="true"
        />

        {/* 3D Embossed Icon Glyph with Smooth Motion */}
        <span
          className={`relative z-10 transition-transform duration-300 ${
            active ? "scale-105" : "group-hover:scale-110 group-hover:-rotate-2"
          }`}
          style={{
            filter: active
              ? `drop-shadow(0 1px 2px ${st.glowColor}) drop-shadow(0 0 5px ${st.glowColor})`
              : "drop-shadow(0 1px 1.5px rgba(0, 0, 0, 0.12))",
          }}
        >
          <Icon name={name} className={glyphSize} />
        </span>
      </div>
    </>
  );
}
