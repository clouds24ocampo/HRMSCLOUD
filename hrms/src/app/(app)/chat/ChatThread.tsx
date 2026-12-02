"use client";

import { Icon, ICON_INLINE } from "@/components/Icon";
import { useEffect, useRef, useState, useTransition } from "react";
import { sendAttachment, sendMessage, type ChatMessage } from "./actions";

// In the company's time zone, so the server's HTML and every browser agree (the browser's own zone made the page fail to hydrate
// on a server running in UTC).
const time = (iso: string, timeZone: string) => new Intl.DateTimeFormat("en-US", { timeZone, month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(iso));

const size = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const FILE_ACCEPT = ".pdf,.png,.jpg,.jpeg,.docx,.xlsx,.pptx,.txt,.csv";
const pick = "cursor-pointer rounded-lg border border-line px-3 py-2.5 text-sm font-semibold transition hover:bg-bg";

export function CallButtons({ conversationId, name }: { conversationId: string; name: string }) {
  const call = (kind: "VOICE" | "VIDEO") => window.dispatchEvent(new CustomEvent("hrms:call", { detail: { conversationId, kind, name } }));
  return (
    <div className="flex gap-2">
      <button type="button" onClick={() => call("VOICE")} className="rounded-lg border border-line px-3 py-2 text-sm font-semibold transition hover:bg-bg" aria-label={`Voice call ${name}`}><Icon name="phone" className={ICON_INLINE} /> Voice</button>
      <button type="button" onClick={() => call("VIDEO")} className="rounded-lg border border-line px-3 py-2 text-sm font-semibold transition hover:bg-bg" aria-label={`Video call ${name}`}><Icon name="video" className={ICON_INLINE} /> Video</button>
    </div>
  );
}

// Messages arrive by polling every 2 s while the tab is visible. Sending shows the message right away.
export function ChatThread({ conversationId, initial, timezone }: { conversationId: string; initial: ChatMessage[]; timezone: string }) {
  const [messages, setMessages] = useState(initial);
  const [text, setText] = useState("");
  const [error, setError] = useState<string>();
  const [file, setFile] = useState<File | null>(null);
  const [pending, start] = useTransition();
  const end = useRef<HTMLDivElement>(null);
  const lastAt = messages.at(-1)?.at;

  useEffect(() => {
    const t = setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      const q = new URLSearchParams({ c: conversationId, ...(lastAt && { after: lastAt }) });
      const fresh = await fetch(`/api/chat/messages?${q}`, { cache: "no-store" })
        .then((r) => (r.ok ? (r.json() as Promise<{ messages: ChatMessage[] }>) : null))
        .then((d) => d?.messages ?? null)
        .catch(() => null);
      if (fresh?.length) setMessages((m) => [...m, ...fresh.filter((f) => !m.some((x) => x.id === f.id))]);
    }, 3000);
    return () => clearInterval(t);
  }, [conversationId, lastAt]);

  // Braces matter: newer browsers return a Promise from scrollIntoView, and an effect may only return a cleanup function.
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    const body = text.trim();
    if (!body && !file) return;
    setError(undefined);
    start(async () => {
      let r;
      if (file) {
        const fd = new FormData();
        fd.set("file", file);
        fd.set("caption", body);
        r = await sendAttachment(conversationId, fd);
      } else r = await sendMessage(conversationId, body);
      if (r.message) {
        setMessages((m) => [...m, r.message!]);
        setText("");
        setFile(null);
      } else setError(r.error);
    });
  };
  const choose = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFile(e.target.files?.[0] ?? null);
    e.target.value = ""; // the same file can be chosen again after it was removed
  };

  return (
    <div className="flex h-[calc(100dvh-19rem)] min-h-80 flex-col md:h-[65vh]">
      <div className="flex-1 space-y-2 overflow-y-auto p-4" aria-live="polite" aria-label="Messages">
        {messages.length === 0 && <p className="text-center text-sm text-muted">No messages yet. Say hello.</p>}
        {messages.map((m) => (
          <div key={m.id} className={`flex ${m.mine ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm ${m.mine ? "bg-brand text-brand-ink" : "bg-bg"}`}>
              {m.file && (m.file.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <a href={`/chat/file/${m.id}`} target="_blank" rel="noreferrer"><img src={`/chat/file/${m.id}`} alt={m.file.name} className="mb-1 max-h-64 rounded-lg object-contain" /></a>
              ) : (
                <a href={`/chat/file/${m.id}`} download className="mb-1 flex items-center gap-2 rounded-lg bg-black/10 px-2.5 py-2 font-medium underline-offset-2 hover:underline"><Icon name="file" className={ICON_INLINE} /><span className="min-w-0 truncate">{m.file.name}</span><span className="shrink-0 text-xs opacity-80">{size(m.file.size)}</span></a>
              ))}
              {m.body && <p className="whitespace-pre-wrap wrap-break-word">{m.body}</p>}
              <p className={`mt-0.5 text-[11px] ${m.mine ? "opacity-80" : "text-muted"}`}>{m.mine ? "" : `${m.sender} · `}{time(m.at, timezone)}</p>
            </div>
          </div>
        ))}
        <div ref={end} />
      </div>
      {file && (
        <div className="mx-3 mb-1 flex items-center justify-between gap-2 rounded-lg bg-bg px-3 py-2 text-sm">
          <span className="min-w-0 truncate"><Icon name="attach" className={ICON_INLINE} /> {file.name} <span className="text-muted">({size(file.size)})</span></span>
          <button type="button" onClick={() => setFile(null)} aria-label="Remove attachment" className="px-1 text-muted hover:text-danger">×</button>
        </div>
      )}
      <form onSubmit={send} className="sticky bottom-20 z-10 flex flex-wrap items-center gap-2 rounded-b-2xl border-t border-line bg-surface p-3 md:static">
        <label className={pick} title="Take a photo"><Icon name="camera" className="h-5 w-5" /><span className="sr-only">Use camera</span><input type="file" accept="image/*" capture="environment" onChange={choose} className="sr-only" /></label>
        <label className={pick} title="Attach a photo"><Icon name="image" className="h-5 w-5" /><span className="sr-only">Attach photo</span><input type="file" accept="image/png,image/jpeg" onChange={choose} className="sr-only" /></label>
        <label className={pick} title="Attach a file"><Icon name="attach" className="h-5 w-5" /><span className="sr-only">Attach file</span><input type="file" accept={FILE_ACCEPT} onChange={choose} className="sr-only" /></label>
        <label htmlFor="chat-text" className="sr-only">Message</label>
        <textarea
          id="chat-text" value={text} onChange={(e) => setText(e.target.value)} rows={1} maxLength={4000} placeholder={file ? "Add a caption (optional)…" : "Write a message…"}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) send(e); }}
          className="order-first min-h-11 w-full resize-none rounded-lg border border-line bg-surface px-3 py-2.5 text-base md:order-none md:w-auto md:min-w-0 md:flex-1"
        />
        <button disabled={pending || (!text.trim() && !file)} className="ml-auto min-h-11 rounded-lg bg-brand px-5 py-2.5 font-semibold text-brand-ink transition active:scale-95 disabled:opacity-60 md:ml-0">Send</button>
      </form>
      {error && <p role="alert" className="px-3 pb-2 text-sm text-danger">{error}</p>}
    </div>
  );
}
