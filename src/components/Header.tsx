"use client";
import { useEffect, useState } from "react";
import { Atom, ShieldCheck, Database, Cpu, Hash } from "lucide-react";

interface Props {
  systemStatus: "ONLINE" | "RUNNING" | "AWAITING_APPROVAL" | "SAFE_HALT" | "COMPLETE";
  stateLabel: string;
  supabaseMode: string;
  cycle: number;
  activeAgents: number;
}

export default function Header({ systemStatus, stateLabel, supabaseMode, cycle, activeAgents }: Props) {
  const [now, setNow] = useState("");
  const [hashRate, setHashRate] = useState(4820);
  const halted = systemStatus === "SAFE_HALT";

  useEffect(() => {
    const f = () => setNow(new Date().toISOString().slice(11, 19) + " UTC");
    f();
    const t = setInterval(f, 1000);
    const h = setInterval(() => setHashRate(4400 + Math.floor(Math.random() * 900)), 1400);
    return () => { clearInterval(t); clearInterval(h); };
  }, []);

  const dot = halted ? "bg-[#ff2a55]" : systemStatus === "AWAITING_APPROVAL" ? "bg-[#ffb300]" : "bg-[#00ff88]";
  const tickerItems = [
    `STATE ▸ ${stateLabel}`,
    `HASH-RATE ▸ ${hashRate.toLocaleString()} H/S`,
    `AGENTS ACTIVE ▸ ${activeAgents}/8`,
    `CYCLE ▸ #${cycle}`,
    `SUPABASE ▸ ${supabaseMode.toUpperCase()}`,
    `RENDER ▸ HOLOGRAPHIC v4`,
    `GATE ▸ ${halted ? "LOCKED — SAFE_HALT" : systemStatus === "AWAITING_APPROVAL" ? "HUMAN APPROVAL PENDING" : "ARMED"}`,
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-[#00ff88]/25 bg-[#010604]/105 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1680px] flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3 lg:px-8">
        {/* Logo */}
        <div className="flex items-center gap-3">
          <div className="relative grid h-12 w-12 place-items-center">
            <span className="absolute inset-0 rounded-full border border-dashed border-[#00ff88]/100 animate-ringspin" />
            <span className="absolute inset-[7px] rounded-full border border-[#00ffcc]/40" style={{ animation: "ringspin 9s linear infinite reverse" }} />
            <Atom className="h-6 w-6 text-[#00ff88] drop-shadow-[0_0_8px_rgba(0,255,136,0.9)]" />
          </div>
          <div>
            <div className="font-display text-lg font-black leading-none tracking-[0.18em] text-white text-glow">
              OMEGA<span className="text-[#00ff88]">-4</span>
            </div>
            <div className="font-mono text-[9px] uppercase tracking-[0.3em] text-[#00ff88]/70">
              Autonomous Bio-Compiler
            </div>
          </div>
        </div>

        {/* Status orb */}
        <div className="flex items-center gap-2.5 rounded-full border border-[#00ff88]/30 bg-[#03150e]/100 px-4 py-1.5">
          <span className={`relative flex h-2.5 w-2.5`}>
            <span className={`absolute inline-flex h-full w-full rounded-full ${dot} opacity-60 animate-ping`} />
            <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${dot} shadow-[0_0_10px_currentColor]`} />
          </span>
          <span className={`font-mono text-[11px] font-bold tracking-[0.18em] ${halted ? "text-[#ff2a55] text-glow-rose" : "text-[#00ff88] text-glow"}`}>
            SYSTEM: {systemStatus === "SAFE_HALT" ? "SAFE_HALT" : systemStatus === "AWAITING_APPROVAL" ? "AWAITING HUMAN GATE" : systemStatus}
          </span>
          <span className="hidden font-mono text-[11px] tracking-[0.18em] text-[#00ffcc]/100 md:inline">// SECURITY: MAXIMUM</span>
        </div>

        {/* Telemetry badges */}
        <div className="ml-auto flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-widest">
          <span className="hidden items-center gap-1.5 rounded-md border border-[#00ff88]/25 bg-[#03150e]/70 px-2.5 py-1 text-emerald-200/80 lg:flex">
            <Database className="h-3.5 w-3.5 text-[#00ff88]" /> {supabaseMode}
          </span>
          <span className="hidden items-center gap-1.5 rounded-md border border-[#00ff88]/25 bg-[#03150e]/70 px-2.5 py-1 text-emerald-200/80 md:flex">
            <Hash className="h-3.5 w-3.5 text-[#00ffcc]" /> {hashRate.toLocaleString()} h/s
          </span>
          <span className="hidden items-center gap-1.5 rounded-md border border-[#00ff88]/25 bg-[#03150e]/70 px-2.5 py-1 text-emerald-200/80 xl:flex">
            <Cpu className="h-3.5 w-3.5 text-[#a3ff12]" /> {activeAgents}/8 agents
          </span>
          <span className="flex items-center gap-1.5 rounded-md border border-[#00ff88]/30 bg-[#03150e]/70 px-2.5 py-1 text-emerald-100">
            <ShieldCheck className="h-3.5 w-3.5 text-[#00ff88]" /> {now || "—"}
          </span>
        </div>
      </div>

      {/* Ticker */}
      <div className="relative overflow-hidden border-t border-[#00ff88]/15 bg-[#02100a]/70 py-1">
        <div className="ticker-track flex w-max gap-10 whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.22em] text-[#00ff88]/105">
          {[...tickerItems, ...tickerItems].map((t, i) => (
            <span key={i}><span className="text-[#00ff88]">◆</span> {t}</span>
          ))}
        </div>
      </div>
    </header>
  );
}
