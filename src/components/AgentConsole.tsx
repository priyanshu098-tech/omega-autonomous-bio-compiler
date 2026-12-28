"use client";
import { useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { TerminalSquare } from "lucide-react";
import type { ConsoleLine, AgentId } from "@/lib/types";

const AGENT_BADGE: Record<string, string> = {
  VIROLOGIST: "text-[#00ff88] border-[#00ff88]/40 bg-[#00ff88]/10",
  CAUSAL: "text-[#00ffcc] border-[#00ffcc]/40 bg-[#00ffcc]/10",
  CHEMIST: "text-[#a3ff12] border-[#a3ff12]/40 bg-[#a3ff12]/10",
  PHYSICIST: "text-[#39ff14] border-[#39ff14]/40 bg-[#39ff14]/10",
  AUTOMATION: "text-emerald-300 border-emerald-400/40 bg-emerald-400/10",
  SAFETY: "text-[#ffb300] border-[#ffb300]/40 bg-[#ffb300]/10",
  AUDITOR: "text-teal-300 border-teal-300/40 bg-teal-300/10",
  CRITIC: "text-[#ff8fa5] border-[#ff2a55]/40 bg-[#ff2a55]/10",
  SYSTEM: "text-white border-white/30 bg-white/10",
};

interface Props { lines: ConsoleLine[] }

export default function AgentConsole({ lines }: Props) {
  const boxRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = boxRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [lines.length]);

  return (
    <div className="hud-corners glass flex h-full min-h-[320px] flex-col overflow-hidden">
      <div className="flex items-center gap-2 border-b border-[#00ff88]/20 bg-[#02100a]/100 px-4 py-2.5">
        <TerminalSquare className="h-4 w-4 text-[#00ff88]" />
        <span className="hud-label">Agent Activity Console</span>
        <span className="ml-auto flex gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#ff2a55]/100" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#ffb300]/100" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#00ff88]/100" />
        </span>
      </div>
      <div className="scanlines relative flex-1">
        <div ref={boxRef} className="h-full max-h-[420px] overflow-y-auto scroll-smooth px-4 py-3 font-mono text-[11.5px] leading-relaxed">
          <AnimatePresence initial={false}>
            {lines.map((l) => (
              <motion.div
                key={l.id}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.25 }}
                className="mb-1.5 flex items-start gap-2"
              >
                <span className="shrink-0 text-emerald-100/35">{l.ts}</span>
                <span className={`shrink-0 rounded border px-1.5 py-px text-[9px] font-bold tracking-wider ${AGENT_BADGE[l.agent] || AGENT_BADGE.SYSTEM}`}>
                  {l.agent}
                </span>
                <span className={l.tone === "danger" ? "font-bold text-[#ff8fa5]" : l.tone === "warn" ? "text-[#ffb300]" : l.tone === "ok" ? "text-[#7dffbc]" : "text-emerald-100/85"}>
                  {l.text}
                </span>
              </motion.div>
            ))}
          </AnimatePresence>
          <span className="mt-1 inline-block h-4 w-2 translate-y-1 bg-[#00ff88] shadow-[0_0_8px_#00ff88] animate-blink" />
        </div>
        {/* moving scan beam */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-transparent via-[#00ff88]/7 to-transparent animate-scan" />
      </div>
    </div>
  );
}
