"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { GlassIcon3D } from "@/components/GlassIcon3D";

const Badge = ({ n }: { n: number }) =>
  n > 0 ? (
    <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white shadow-xs">{n > 9 ? "9+" : n}</span>
  ) : null;

// The chat and notification icons in the header. The page gives the first numbers; after that they update on their own
// from a tiny endpoint, only while the tab is visible.
export function HeaderBadges({ unread: u0, chat: c0 }: { unread: number; chat: number }) {
  const propsKey = `${u0}:${c0}`;
  const propsKeyRef = useRef(propsKey);
  const [polled, setPolled] = useState<{ forKey: string; unread: number; chat: number } | null>(null);

  useEffect(() => {
    propsKeyRef.current = propsKey;
  }, [propsKey]);

  useEffect(() => {
    let stopped = false;
    const ask = async () => {
      if (document.visibilityState !== "visible" || !navigator.onLine) return;
      try {
        const r = await fetch("/api/badges", { cache: "no-store" });
        if (!r.ok || stopped) return;
        const d = (await r.json()) as { unread: number; chat: number };
        setPolled({ forKey: propsKeyRef.current, unread: d.unread, chat: d.chat });
      } catch {
        // offline or a hiccup: the next tick tries again
      }
    };
    const t = setInterval(ask, 20_000);
    document.addEventListener("visibilitychange", ask);
    return () => {
      stopped = true;
      clearInterval(t);
      document.removeEventListener("visibilitychange", ask);
    };
  }, []);

  const unread = polled?.forKey === propsKey ? polled.unread : u0;
  const chat = polled?.forKey === propsKey ? polled.chat : c0;

  return (
    <>
      <Link href="/chat" aria-label={chat ? `Chat, ${chat} unread` : "Chat"} className="relative flex items-center justify-center p-1 rounded-xl transition-transform hover:scale-105 active:scale-95">
        <GlassIcon3D name="chat" size="sm" active={chat > 0} />
        <Badge n={chat} />
      </Link>
      <Link href="/notifications" aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"} className="relative flex items-center justify-center p-1 rounded-xl transition-transform hover:scale-105 active:scale-95">
        <GlassIcon3D name="notification" size="sm" active={unread > 0} />
        <Badge n={unread} />
      </Link>
    </>
  );
}
