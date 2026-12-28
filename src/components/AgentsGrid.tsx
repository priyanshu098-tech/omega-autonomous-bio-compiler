"use client";
import { motion } from "framer-motion";
import { CheckCircle2, Loader2, CircleDashed, ShieldAlert } from "lucide-react";
import { AGENTS, type AgentId } from "@/lib/types";

interface Props {
  activeAgent: AgentId | null;
  completed: AgentId[];
  halted?: boolean;
}

export default function AgentsGrid({ activeAgent, completed, halted }: Props) {
  return (
    <div className="hud-corners glass p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="hud-label">8-Agent Orchestration</h3>
        <span className="font-mono text-[10px] text-emerald-100/50">{completed.length}/8 SEALED</span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {AGENTS.map((a, i) => {
          const isActive = activeAgent === a.id;
          const isDone = completed.includes(a.id);
          const danger = halted && a.id === "SAFETY";
          return (
            <motion.div
              key={a.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              className={`rounded-lg border p-2.5 transition-all duration-500 ${
                danger
                  ? "border-[#ff2a55]/100 bg-[#ff2a55]/10 shadow-[0_0_18px_rgba(255,42,85,.3)]"
                  : isActive
                    ? "border-[#00ff88]/70 bg-[#00ff88]/10 shadow-[0_0_20px_rgba(0,255,136,.3)]"
                    : isDone
                      ? "border-[#00ff88]/35 bg-[#03150e]/100"
                      : "border-[#00ff88]/15 bg-[#02100a]/50 opacity-55"
              }`}
            >
              <div className="flex items-start justify-between gap-1">
                <span className="font-mono text-[10px] font-black uppercase leading-tight tracking-wide" style={{ color: danger ? "#ff8fa5" : a.color }}>
                  {a.name}
                </span>
                {danger ? (
                  <ShieldAlert className="h-4 w-4 shrink-0 text-[#ff2a55] animate-pulse" />
                ) : isActive ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin" style={{ color: a.color }} />
                ) : isDone ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#00ff88]" />
                ) : (
                  <CircleDashed className="h-4 w-4 shrink-0 text-emerald-100/30" />
                )}
              </div>
              <p className="mt-1 font-mono text-[9px] uppercase leading-snug tracking-wider text-emerald-100/45">{a.role}</p>
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/5">
                <motion.div
                  className="h-full rounded-full"
                  style={{ background: danger ? "#ff2a55" : a.color }}
                  animate={{ width: danger || isDone ? "100%" : isActive ? "62%" : "4%" }}
                  transition={{ duration: 0.8 }}
                />
              </div>
              <span className="mt-1 block font-mono text-[8.5px] uppercase tracking-widest" style={{ color: danger ? "#ff8fa5" : isActive ? a.color : isDone ? "#00ff88" : "rgba(215,255,233,0.3)" }}>
                {danger ? "BLOCK ISSUED" : isActive ? "EXECUTING ▸▸" : isDone ? "SEALED ✓" : "STANDBY"}
              </span>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
