"use client";
import { motion, AnimatePresence } from "framer-motion";
import { RefreshCcw, TrendingDown, TrendingUp, Skull, Zap, ArrowRight, Repeat } from "lucide-react";
import type { Candidate, AssayResult, ModelUpdateUI } from "@/lib/types";

interface Props {
  candidates: Candidate[];
  selectedId: string | null;
  canAssay: boolean;
  onAssay: (candidateId: string, result: AssayResult) => void;
  onNextCycle: () => void;
  canNextCycle: boolean;
  busy: boolean;
  updates: ModelUpdateUI[];
}

export default function ClosedLoopPanel({ candidates, selectedId, canAssay, onAssay, onNextCycle, canNextCycle, busy, updates }: Props) {
  const sel = candidates.find((c) => c.id === selectedId) || candidates[0] || null;
  const maxScore = Math.max(0.001, ...candidates.map((c) => c.adjustedScore));

  return (
    <div className="hud-corners glass flex h-full flex-col overflow-hidden">
      <div className="flex items-center gap-2 border-b border-[#00ff88]/20 px-4 py-2.5">
        <RefreshCcw className="h-4 w-4 text-[#00ffcc]" />
        <h3 className="hud-label">Closed-Loop Active Learning</h3>
        <span className="ml-auto font-mono text-[9px] uppercase tracking-widest text-emerald-100/40">assay → belief → re-rank</span>
      </div>

      <div className="flex-1 space-y-4 p-4">
        {/* live re-ranking bars */}
        <div>
          <div className="mb-2 font-mono text-[9.5px] uppercase tracking-[0.2em] text-emerald-100/45">Live ranking (animated)</div>
          <div className="space-y-1.5">
            <AnimatePresence initial={false}>
              {candidates.map((c) => (
                <motion.div
                  key={c.id}
                  layout
                  transition={{ type: "spring", stiffness: 70, damping: 20 }}
                  className="flex items-center gap-2 font-mono text-[10.5px]"
                >
                  <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border text-[9px] font-black ${c.rank === 1 ? "border-[#00ff88] bg-[#00ff88]/20 text-[#00ff88]" : "border-white/15 text-emerald-100/60"}`}>{c.rank}</span>
                  <span className={`w-[74px] shrink-0 font-bold ${sel?.id === c.id ? "text-[#00ffcc]" : "text-emerald-100/75"}`}>{c.label}</span>
                  <div className="h-4 flex-1 overflow-hidden rounded bg-white/5">
                    <motion.div
                      className={`h-full rounded ${c.status === "toxic-flagged" ? "bg-[#ff2a55]" : c.status === "demoted" ? "bg-[#ffb300]" : "bg-gradient-to-r from-[#00e676] to-[#00ffcc]"}`}
                      animate={{ width: `${Math.max(3, (c.adjustedScore / maxScore) * 100)}%` }}
                      transition={{ type: "spring", stiffness: 60, damping: 18 }}
                      style={{ boxShadow: "0 0 10px rgba(0,255,136,.5)" }}
                    />
                  </div>
                  <span className="w-12 shrink-0 text-right text-emerald-100/70">{c.adjustedScore.toFixed(3)}</span>
                </motion.div>
              ))}
            </AnimatePresence>
            {candidates.length === 0 && <p className="font-mono text-[10.5px] text-emerald-100/40">Ranking populates after the Chemist + Physicist agents run.</p>}
          </div>
        </div>

        {/* assay injection */}
        <div>
          <div className="mb-2 font-mono text-[9.5px] uppercase tracking-[0.2em] text-emerald-100/45">
            Simulate assay feedback {sel ? <>for <span className="font-black text-[#00ffcc]">{sel.label}</span> (belief {sel.belief.toFixed(2)})</> : ""}
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            <button
              disabled={!canAssay || !sel || busy}
              onClick={() => sel && onAssay(sel.id, "HIGH_POTENCY")}
              className="flex flex-col items-center gap-1 rounded-md border border-[#00ff88]/50 bg-[#00ff88]/10 px-2 py-2.5 font-mono text-[10px] font-black uppercase tracking-wider text-[#00ff88] transition-all hover:bg-[#00ff88]/25 disabled:cursor-not-allowed disabled:opacity-30"
            >
              <Zap className="h-4 w-4" /> High potency
            </button>
            <button
              disabled={!canAssay || !sel || busy}
              onClick={() => sel && onAssay(sel.id, "LOW_ACTIVITY")}
              className="flex flex-col items-center gap-1 rounded-md border border-[#ffb300]/50 bg-[#ffb300]/10 px-2 py-2.5 font-mono text-[10px] font-black uppercase tracking-wider text-[#ffb300] transition-all hover:bg-[#ffb300]/25 disabled:cursor-not-allowed disabled:opacity-30"
            >
              <TrendingDown className="h-4 w-4" /> Low activity
            </button>
            <button
              disabled={!canAssay || !sel || busy}
              onClick={() => sel && onAssay(sel.id, "TOXICITY_FLAG")}
              className="flex flex-col items-center gap-1 rounded-md border border-[#ff2a55]/100 bg-[#ff2a55]/10 px-2 py-2.5 font-mono text-[10px] font-black uppercase tracking-wider text-[#ff8fa5] transition-all hover:bg-[#ff2a55]/25 disabled:cursor-not-allowed disabled:opacity-30"
            >
              <Skull className="h-4 w-4" /> Toxicity flag
            </button>
          </div>
          <p className="mt-1.5 font-mono text-[9.5px] leading-relaxed text-emerald-100/40">
            Demo script: select <b className="text-emerald-100/70">OMG-CA-01</b> above → <b className="text-[#ffb300]">Low activity</b> → watch CA-01 demote and CA-02 promote, with the hash-chained explanation in Provenance.
          </p>
        </div>

        {/* model update log */}
        {updates.length > 0 && (
          <div className="space-y-1.5">
            {updates.slice(-3).map((u) => (
              <motion.div key={u.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="rounded-md border border-[#00ffcc]/30 bg-[#00ffcc]/10 px-3 py-2 font-mono text-[10px] leading-relaxed text-emerald-100/75">
                <span className="font-black text-[#00ffcc]">MODEL_UPDATE</span> · {u.explanation}
              </motion.div>
            ))}
          </div>
        )}

        <button
          disabled={!canNextCycle || busy}
          onClick={onNextCycle}
          className={`flex w-full items-center justify-center gap-2 rounded-lg border px-4 py-3 font-mono text-[11.5px] font-black uppercase tracking-[0.18em] transition-all duration-300 ${
            canNextCycle ? "border-[#00ff88] bg-[#00ff88]/15 text-[#00ff88] shadow-[0_0_26px_rgba(0,255,136,.35)] hover:bg-[#00ff88]/25 cursor-pointer" : "cursor-not-allowed border-white/10 bg-white/5 text-emerald-100/30"
          }`}
        >
          <Repeat className="h-4 w-4" /> Run Next Closed-Loop Iteration <ArrowRight className="h-4 w-4" />
        </button>
        <p className="flex items-center gap-1.5 font-mono text-[9.5px] text-emerald-100/40">
          <TrendingUp className="h-3.5 w-3.5 text-[#00ff88]" />
          Each iteration re-triages targets, re-scores poses with assay-updated weights, recompiles the protocol and re-opens the human gate.
        </p>
      </div>
    </div>
  );
}
