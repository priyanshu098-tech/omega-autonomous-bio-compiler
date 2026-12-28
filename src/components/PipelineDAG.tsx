"use client";
import { motion } from "framer-motion";
import { Check, OctagonAlert, Loader2, Circle } from "lucide-react";
import { WORKFLOW_STATES } from "@/lib/types";

interface Props {
  stateIndex: number; // -1 idle, 0..15 active/completed
  halted: boolean;
}

export default function PipelineDAG({ stateIndex, halted }: Props) {
  return (
    <div className="hud-corners glass p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="hud-label">Pipeline State Machine · 16 Gates</h2>
        <span className={`font-mono text-[10px] uppercase tracking-widest ${halted ? "text-[#ff2a55]" : "text-emerald-200/60"}`}>
          {halted ? "■ SAFE_HALT — EXECUTION LOCKED" : stateIndex < 0 ? "STANDBY" : `STATE ${stateIndex + 1}/16 ▸ ${WORKFLOW_STATES[stateIndex]}`}
        </span>
      </div>

      <div className="overflow-x-auto pb-2">
        <div className="relative flex min-w-[1080px] items-start px-1 pt-1">
          {/* base rail */}
          <div className="absolute left-0 right-0 top-[19px] h-[3px] rounded-full bg-[#00ff88]/12" />
          {/* energised rail */}
          <motion.div
            className={`absolute left-0 top-[19px] h-[3px] rounded-full ${halted ? "bg-[#ff2a55] shadow-[0_0_12px_rgba(255,42,85,.8)]" : "bg-gradient-to-r from-[#00e676] to-[#00ffcc] shadow-[0_0_12px_rgba(0,255,136,.8)]"}`}
            animate={{ width: `${stateIndex < 0 ? 0 : (stateIndex / (WORKFLOW_STATES.length - 1)) * 100}%` }}
            transition={{ type: "spring", stiffness: 55, damping: 18 }}
          />
          {WORKFLOW_STATES.map((s, i) => {
            const done = !halted && i < stateIndex;
            const active = !halted && i === stateIndex;
            const upcoming = i > stateIndex;
            return (
              <div key={s} className="relative z-10 flex flex-1 flex-col items-center gap-2 px-0.5">
                <motion.div
                  animate={active ? { scale: [1, 1.18, 1] } : { scale: 1 }}
                  transition={active ? { repeat: Infinity, duration: 1.3 } : {}}
                  className={`grid h-10 w-10 place-items-center rounded-full border-2 backdrop-blur transition-all duration-500 ${
                    halted && i === stateIndex
                      ? "border-[#ff2a55] bg-[#ff2a55]/25 text-[#ff2a55] shadow-[0_0_22px_rgba(255,42,85,.7)]"
                      : done
                        ? "border-[#00ff88] bg-[#00ff88]/20 text-[#00ff88] shadow-[0_0_16px_rgba(0,255,136,.55)]"
                        : active
                          ? "border-[#00ffcc] bg-[#00ffcc]/20 text-[#00ffcc] shadow-[0_0_26px_rgba(0,255,204,.8)]"
                          : "border-[#00ff88]/25 bg-[#03150e] text-emerald-100/30"
                  }`}
                >
                  {halted && active ? (
                    <OctagonAlert className="h-5 w-5" />
                  ) : done ? (
                    <Check className="h-5 w-5" strokeWidth={3} />
                  ) : active ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <Circle className="h-3.5 w-3.5" />
                  )}
                  {active && !halted && (
                    <span className="absolute h-10 w-10 rounded-full border border-[#00ffcc]/100 animate-ping" />
                  )}
                </motion.div>
                {/* travelling beam on connector to next */}
                {active && !halted && i < WORKFLOW_STATES.length - 1 && (
                  <span className="pointer-events-none absolute left-[calc(50%+22px)] top-[17px] h-[7px] w-[7px] rounded-full bg-[#00ffcc] shadow-[0_0_12px_#00ffcc] animate-beam" />
                )}
                <span
                  className={`w-full text-center font-mono text-[8.5px] font-bold uppercase leading-tight tracking-wider ${
                    active ? (halted ? "text-[#ff2a55]" : "text-[#00ffcc] text-glow") : done ? "text-[#00ff88]" : upcoming ? "text-emerald-100/35" : "text-emerald-100/35"
                  }`}
                >
                  {s.replace(/_/g, " ")}
                </span>
                <span className="font-mono text-[8px] text-emerald-100/30">{String(i + 1).padStart(2, "0")}</span>
              </div>
            );
          })}
        </div>
      </div>

      {halted && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-3 flex items-center gap-2 rounded-lg border border-[#ff2a55]/50 bg-[#ff2a55]/10 px-3 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#ff8fa5]"
        >
          <OctagonAlert className="h-4 w-4 animate-pulse" />
          SAFE_HALT engaged — validation gate failed. Execution-token issuance is locked.
        </motion.div>
      )}
    </div>
  );
}
