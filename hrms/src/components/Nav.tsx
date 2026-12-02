"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { GlassIcon3D } from "@/components/GlassIcon3D";
import { Logo } from "@/components/Logo";
import type { NavGroup, NavItem } from "@/lib/menu";

const isActive = (path: string, href: string) => path === href || path.startsWith(href + "/");

// Desktop: 3D glass grouped sidebar. Phone: 3D glass bottom bar plus a "More" glass drawer.
export function Nav({
  groups,
  primary,
  companyName,
}: {
  groups: NavGroup[];
  primary: string[];
  companyName?: string;
}) {
  const path = usePathname();
  const [more, setMore] = useState(false);
  const all = groups.flatMap((g) => g.items);
  const quick = primary.map((h) => all.find((i) => i.href === h)).filter((i): i is NavItem => !!i);

  return (
    <>
      {/* DESKTOP SIDEBAR: Elegant Frosted Glass Panel with 3D Tactile Elements */}
      <nav
        aria-label="Main"
        className="hidden w-64 shrink-0 flex-col gap-4 overflow-y-auto border-r border-line/60 bg-surface/75 p-3.5 backdrop-blur-xl shadow-[4px_0_24px_-4px_rgba(15,23,42,0.04)] dark:shadow-[4px_0_30px_-4px_rgba(0,0,0,0.4)] md:flex"
      >
        {/* Brand Header with 3D Glass Badge */}
        <div className="flex items-center gap-3 rounded-xl border border-line/60 bg-gradient-to-r from-surface/95 via-surface/80 to-surface/50 p-2.5 backdrop-blur-md shadow-xs">
          <div className="relative flex h-8 w-8 items-center justify-center rounded-xl border border-brand/30 bg-gradient-to-br from-indigo-500/20 via-brand/15 to-transparent shadow-xs">
            <Logo className="h-5 w-5" />
            <div className="pointer-events-none absolute inset-x-0 top-0 h-1/2 rounded-t-xl bg-gradient-to-b from-white/40 to-transparent" />
          </div>
          <div className="min-w-0">
            <p className="truncate font-headline text-sm font-bold tracking-tight text-ink" title={companyName || "HRMS"}>
              {companyName || "HRMS"}
            </p>
            <span className="rounded-md border border-brand/20 bg-brand/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-brand">
              Enterprise HRMS
            </span>
          </div>
        </div>

        {/* Grouped Navigation Links */}
        <div className="flex flex-col gap-3">
          {groups.map((g, gi) => (
            <div key={g.title ?? gi} className="flex flex-col gap-0.5">
              {g.title && (
                <p className="px-3 pb-1 pt-1.5 text-[11px] font-bold uppercase tracking-wider text-muted/80">
                  {g.title}
                </p>
              )}
              {g.items.map((i) => {
                const active = isActive(path, i.href);
                return (
                  <Link
                    key={i.href}
                    href={i.href}
                    aria-current={active ? "page" : undefined}
                    className="group relative flex items-center gap-3 rounded-xl px-2.5 py-1.5 text-[14px] font-medium text-muted transition-all duration-200 hover:text-ink hover:translate-x-0.5 aria-[current=page]:font-semibold aria-[current=page]:text-ink cursor-pointer"
                  >
                    {active && (
                      <motion.span
                        layoutId="nav-pill"
                        className="pointer-events-none absolute inset-0 rounded-xl border border-brand/25 bg-gradient-to-r from-brand/12 via-brand/6 to-transparent shadow-xs backdrop-blur-sm"
                        transition={{ type: "spring", stiffness: 400, damping: 32 }}
                      />
                    )}
                    <GlassIcon3D name={i.icon} active={active} size="md" />
                    <span className="relative pointer-events-none tracking-tight">
                      {i.label}
                    </span>
                  </Link>
                );
              })}
            </div>
          ))}
        </div>
      </nav>

      {/* MOBILE BOTTOM NAVIGATION: Frosted Glass Bar with 3D Icons */}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-20 flex border-t border-line/60 bg-surface/85 px-1 py-1 pb-[calc(0.25rem+env(safe-area-inset-bottom))] backdrop-blur-xl shadow-[0_-4px_24px_rgba(15,23,42,0.06)] md:hidden"
      >
        {quick.map((i) => {
          const active = isActive(path, i.href);
          return (
            <Link
              key={i.href}
              href={i.href}
              aria-current={active ? "page" : undefined}
              className="flex min-h-[52px] flex-1 flex-col items-center justify-center gap-1 text-[10px] font-medium text-muted transition-colors aria-[current=page]:font-semibold aria-[current=page]:text-brand"
            >
              <GlassIcon3D name={i.icon} active={active} size="sm" />
              <span className="truncate max-w-[64px]">{i.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMore(true)}
          aria-haspopup="dialog"
          className="flex min-h-[52px] flex-1 flex-col items-center justify-center gap-1 text-[10px] font-medium text-muted transition-colors hover:text-ink"
        >
          <GlassIcon3D name="menu" active={more} size="sm" />
          <span>More</span>
        </button>
      </nav>

      {/* MOBILE "MORE" SHEET: Frosted Glass Drawer with 3D Grid */}
      <AnimatePresence>
        {more && (
          <motion.div
            className="fixed inset-0 z-30 md:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <button
              type="button"
              aria-label="Close menu"
              className="absolute inset-0 bg-black/40 backdrop-blur-xs"
              onClick={() => setMore(false)}
            />
            <motion.div
              role="dialog"
              aria-label="All pages"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", stiffness: 300, damping: 32 }}
              className="absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-3xl border-t border-line/80 bg-surface/90 p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] shadow-2xl backdrop-blur-2xl"
            >
              <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-line/80" />
              {groups.map((g, gi) => (
                <div key={g.title ?? gi} className="mb-4">
                  {g.title && (
                    <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-muted/80">
                      {g.title}
                    </p>
                  )}
                  <div className="grid grid-cols-3 gap-2.5">
                    {g.items.map((i) => {
                      const active = isActive(path, i.href);
                      return (
                        <Link
                          key={i.href}
                          href={i.href}
                          onClick={() => setMore(false)}
                          aria-current={active ? "page" : undefined}
                          className={`flex flex-col items-center gap-1.5 rounded-2xl border p-3 text-center transition-all ${
                            active
                              ? "border-brand/40 bg-brand/10 text-brand shadow-sm"
                              : "border-line/60 bg-surface/60 text-muted hover:border-line hover:text-ink hover:bg-surface"
                          }`}
                        >
                          <GlassIcon3D name={i.icon} active={active} size="lg" />
                          <span className="text-xs font-semibold leading-tight line-clamp-2">
                            {i.label}
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
