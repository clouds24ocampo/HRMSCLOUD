"use client";

import React, { useEffect, useState } from "react";
import { Bot, X, Send, Volume2, Loader2, AlertTriangle, Scale } from "lucide-react";

const JAMAI_BASE_URL = "http://127.0.0.1:8000";

interface JamaiAgent {
  id: string;
  display_name: string;
  role_title: string;
  department: string;
}

export function JamaiTeamConnector() {
  const [open, setOpen] = useState(false);
  const [online, setOnline] = useState<boolean | null>(null);
  const [agents, setAgents] = useState<JamaiAgent[]>([]);
  const [selectedAgent, setSelectedAgent] = useState<string>("qcc-legal-expert");
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reply, setReply] = useState<{ agentId: string; name: string; text: string } | null>(null);

  useEffect(() => {
    if (!open) return;
    fetch(`${JAMAI_BASE_URL}/health`)
      .then((r) => {
        setOnline(r.ok);
        if (r.ok && agents.length === 0) {
          fetch(`${JAMAI_BASE_URL}/v1/connectors/upload/team`)
            .then((tr) => tr.json())
            .then((d) => setAgents(d.agents || []))
            .catch(() => {});
        }
      })
      .catch(() => setOnline(false));
  }, [open, agents.length]);

  const sendToJamai = async (overridePrompt?: string, overrideAgent?: string) => {
    const q = (overridePrompt ?? prompt).trim();
    if (!q || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`${JAMAI_BASE_URL}/v1/connectors/upload/business/ask`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          system_id: "hrmsv3",
          agent_id: (overrideAgent ?? selectedAgent) || undefined,
          prompt: q,
          execute_actions: true,
        }),
      });
      if (!res.ok) throw new Error(`J.A.M.A.I returned HTTP ${res.status}`);
      const data = await res.json();
      setReply({
        agentId: data.agent_id || "qcc-executive-support",
        name: data.display_name || "J.A.M.A.I",
        text: data.response || "",
      });
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not reach J.A.M.A.I on 127.0.0.1:8000 (make sure J.A.M.A.I Desktop is running).",
      );
    } finally {
      setBusy(false);
    }
  };

  const speakReply = async () => {
    if (!reply) return;
    try {
      const res = await fetch(`${JAMAI_BASE_URL}/v1/connectors/upload/team/speak`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agent_id: reply.agentId, text: reply.text.slice(0, 700) }),
      });
      if (!res.ok) return;
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audio.onended = () => URL.revokeObjectURL(url);
      await audio.play();
    } catch {
      // Ignore audio autoplay issues
    }
  };

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-20 right-3 md:bottom-5 md:right-5 z-50 flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full bg-brand px-3 py-2.5 sm:px-4 text-xs font-semibold text-brand-ink transition hover:brightness-110"
          aria-label="J.A.M.A.I team connector"
          title="Connected to J.A.M.A.I — All 19 Corporate AIs + Philippine Labor Code (PD 442) & Payroll Intelligence"
        >
          <Bot className="h-5 w-5 sm:h-4 sm:w-4" />
          <span className="hidden sm:inline">J.A.M.A.I · 19 AIs</span>
        </button>
      )}

      {open && (
        <div className="fixed bottom-4 right-4 z-50 flex max-h-[82vh] w-[420px] max-w-[94vw] flex-col overflow-hidden rounded-2xl border border-indigo-500/40 bg-slate-950 text-slate-100 shadow-2xl">
          <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900 px-4 py-3">
            <div className="flex items-center gap-2">
              <Bot className="h-5 w-5 text-indigo-400" />
              <div>
                <div className="flex items-center gap-2 text-xs font-bold">
                  <span>J.A.M.A.I · Quantum Cloud H.R.M.S. v3.0 Bridge</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] ${
                      online ? "bg-emerald-500/20 text-emerald-300" : "bg-rose-500/20 text-rose-300"
                    }`}
                  >
                    {online ? "19 AIs LIVE" : online === false ? "OFFLINE" : "..."}
                  </span>
                </div>
                <div className="text-[10px] text-slate-400">
                  All 19 Corporate AIs · PH Labor Code (PD 442), Payroll, HR & Security
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              aria-label="Close J.A.M.A.I Quantum Cloud H.R.M.S. Bridge"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-3.5 text-xs">
            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-rose-500/40 bg-rose-950/40 p-2 text-rose-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Choose Specialist AI</label>
              <select
                value={selectedAgent}
                onChange={(e) => setSelectedAgent(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 focus:border-indigo-400 focus:outline-none"
              >
                <option value="">Auto-Route (Best of All 19 AIs)</option>
                {agents.length > 0 ? (
                  agents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.display_name} — {a.role_title}
                    </option>
                  ))
                ) : (
                  <option value="qcc-legal-expert">Athena — All PH Laws & Labor Code</option>
                )}
              </select>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                { label: "DOLE Twin-Notice Check", agent: "qcc-legal-expert", q: "Explain the Philippine Labor Code Twin-Notice Rule for employee termination and exact deadlines." },
                { label: "13th Month (PD 851)", agent: "qcc-legal-expert", q: "Explain Presidential Decree No. 851 (13th Month Pay) rules and exemptions for Quantum Cloud H.R.M.S. payroll." },
                { label: "Payroll Finance Audit", agent: "qcc-financial-analyst", q: "Review our Quantum Cloud H.R.M.S. v3.0 payroll structure and suggest financial controls." },
              ].map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => {
                    setSelectedAgent(chip.agent);
                    setPrompt(chip.q);
                    sendToJamai(chip.q, chip.agent);
                  }}
                  className="flex items-center gap-1 rounded-full border border-slate-700 bg-slate-900 px-2.5 py-1 text-[10px] text-slate-300 hover:border-indigo-400 hover:text-indigo-300"
                >
                  <Scale className="h-3 w-3" />
                  {chip.label}
                </button>
              ))}
            </div>

            <div className="flex gap-2">
              <input
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && sendToJamai()}
                placeholder="Ask any of the 19 AIs about Quantum Cloud H.R.M.S., PH Labor Law, payroll..."
                className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => sendToJamai()}
                disabled={busy}
                className="flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-2 font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                Ask
              </button>
            </div>

            {reply && (
              <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/80 p-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-indigo-300">{reply.name}</span>
                  <button
                    type="button"
                    onClick={speakReply}
                    className="flex items-center gap-1 rounded-md bg-slate-800 px-2 py-1 text-[10px] text-indigo-300 hover:bg-slate-700"
                  >
                    <Volume2 className="h-3 w-3" />
                    Speak
                  </button>
                </div>
                <div className="whitespace-pre-wrap leading-relaxed text-slate-200">{reply.text}</div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
