"use client";
import { motion, AnimatePresence } from "framer-motion";
import { FlaskConical, ShieldX, ShieldCheck, ChevronDown, Dna } from "lucide-react";
import type { Candidate, Pose } from "@/lib/types";

interface Props {
  candidates: Candidate[];
  poses: Pose[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

function Bar({ value, color = "#00ff88" }: { value: number; color?: string }) {
  const pct = Math.max(0, Math.min(100, value * 100));
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
      <motion.div
        className="h-full rounded-full"
        style={{ background: `linear-gradient(90deg, ${color}99, ${color})`, boxShadow: `0 0 8px ${color}` }}
        animate={{ width: `${pct}%` }}
        transition={{ type: "spring", stiffness: 80, damping: 20 }}
      />
    </div>
  );
}

const STATUS_STYLE: Record<Candidate["status"], string> = {
  generated: "border-emerald-300/30 text-emerald-200/70",
  "pose-scored": "border-[#00ff88]/50 text-[#00ff88]",
  "rejected-pose": "border-[#ff2a55]/100 text-[#ff8fa5]",
  selected: "border-[#00ffcc] text-[#00ffcc]",
  demoted: "border-[#ffb300]/100 text-[#ffb300]",
  "toxic-flagged": "border-[#ff2a55] bg-[#ff2a55]/15 text-[#ff8fa5]",
};

export default function CandidateTable({ candidates, poses, selectedId, onSelect }: Props) {
  const poseOf = (c: Candidate) => {
    const ps = poses.filter((p) => p.candidateId === c.id && p.pass);
    const pool = ps.length ? ps : poses.filter((p) => p.candidateId === c.id);
    return pool.reduce<Pose | null>((a, b) => (!a || b.consensusKcal < a.consensusKcal ? b : a), null);
  };

  return (
    <div className="hud-corners glass overflow-hidden">
      <div className="flex items-center gap-2 border-b border-[#00ff88]/20 px-4 py-2.5">
        <FlaskConical className="h-4 w-4 text-[#a3ff12]" />
        <h3 className="hud-label">Candidate × Pose Scoring Matrix</h3>
        <span className="ml-auto font-mono text-[9.5px] uppercase tracking-widest text-emerald-100/40">
          click a row to load hologram + provenance drawer
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-left font-mono text-[11px]">
          <thead>
            <tr className="border-b border-[#00ff88]/15 text-[9px] uppercase tracking-[0.18em] text-emerald-100/45">
              <th className="px-3 py-2.5">#</th>
              <th className="px-3 py-2.5">Candidate</th>
              <th className="px-3 py-2.5">Consensus dock</th>
              <th className="px-3 py-2.5">QED</th>
              <th className="px-3 py-2.5">Novelty</th>
              <th className="px-3 py-2.5">Belief</th>
              <th className="px-3 py-2.5">Adj. score</th>
              <th className="px-3 py-2.5">Physics</th>
              <th className="px-3 py-2.5">Status</th>
            </tr>
          </thead>
          <tbody>
            <AnimatePresence initial={false}>
              {candidates.map((c) => {
                const sel = selectedId === c.id;
                const pose = poseOf(c);
                const dockNorm = c.dockConsensus == null ? 0 : Math.min(1, Math.max(0, (c.dockConsensus + 12) / 6));
                return (
                  <motion.tr
                    key={c.id}
                    layout
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ type: "spring", stiffness: 90, damping: 20 }}
                    onClick={() => onSelect(c.id)}
                    className={`cursor-pointer border-b border-[#00ff88]/10 transition-colors duration-200 hover:bg-[#00ff88]/10 ${
                      sel ? "bg-[#00ff88]/10 shadow-[inset_0_0_24px_rgba(0,255,136,0.12)]" : ""
                    } ${c.status === "rejected-pose" ? "opacity-60" : ""}`}
                  >
                    <td className="px-3 py-3">
                      <span className={`grid h-7 w-7 place-items-center rounded-full border text-[11px] font-black ${c.rank === 1 ? "border-[#00ff88] bg-[#00ff88]/20 text-[#00ff88] shadow-[0_0_12px_rgba(0,255,136,.6)]" : "border-white/15 text-emerald-100/60"}`}>
                        {c.rank}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-1.5 font-bold text-emerald-50">
                        {c.label}
                        <ChevronDown className={`h-3.5 w-3.5 transition-transform ${sel ? "rotate-180 text-[#00ff88]" : "text-emerald-100/30"}`} />
                      </div>
                      <div className="max-w-[230px] truncate text-[9.5px] text-emerald-100/45">{c.smiles}</div>
                    </td>
                    <td className="w-[150px] px-3 py-3">
                      {c.dockConsensus == null ? <span className="text-emerald-100/30">pending</span> : (
                        <>
                          <div className="mb-1 font-bold text-[#00ffcc]">{c.dockConsensus.toFixed(1)} kcal/mol</div>
                          <Bar value={dockNorm} color="#00ffcc" />
                        </>
                      )}
                    </td>
                    <td className="w-[110px] px-3 py-3">
                      <div className="mb-1 text-emerald-50">{c.qed.toFixed(2)}</div>
                      <Bar value={c.qed} color="#a3ff12" />
                    </td>
                    <td className="w-[110px] px-3 py-3">
                      <div className="mb-1 text-emerald-50">{c.novelty.toFixed(2)}</div>
                      <Bar value={c.novelty} />
                    </td>
                    <td className="w-[110px] px-3 py-3">
                      <div className={`mb-1 font-bold ${c.belief < 0.35 ? "text-[#ffb300]" : "text-emerald-50"}`}>{c.belief.toFixed(2)}</div>
                      <Bar value={c.belief} color={c.belief < 0.35 ? "#ffb300" : "#00ff88"} />
                    </td>
                    <td className="px-3 py-3 text-[13px] font-black text-white">{c.adjustedScore.toFixed(3)}</td>
                    <td className="px-3 py-3">
                      {c.posePass == null ? <span className="text-emerald-100/30">—</span> : c.posePass ? (
                        <span className="inline-flex items-center gap-1 rounded border border-[#00ff88]/50 bg-[#00ff88]/10 px-1.5 py-0.5 text-[9px] font-bold text-[#00ff88]"><ShieldCheck className="h-3 w-3" /> PASS</span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded border border-[#ff2a55]/100 bg-[#ff2a55]/10 px-1.5 py-0.5 text-[9px] font-bold text-[#ff8fa5]"><ShieldX className="h-3 w-3" /> REJECT</span>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <span className={`rounded border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${STATUS_STYLE[c.status]}`}>{c.status.replace(/-/g, " ")}</span>
                    </td>
                  </motion.tr>
                );
              })}
            </AnimatePresence>
            {candidates.length === 0 && (
              <tr><td colSpan={9} className="px-4 py-8 text-center text-emerald-100/40">No candidates yet — run the autonomous pipeline.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Provenance drawer for selected candidate */}
      <AnimatePresence>
        {candidates.filter((c) => c.id === selectedId).map((c) => {
          const pose = poseOf(c);
          return (
            <motion.div
              key={`drawer-${c.id}`}
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden border-t border-[#00ff88]/25 bg-[#02100a]/70"
            >
              <div className="grid gap-3 px-4 py-3 font-mono text-[10.5px] sm:grid-cols-2">
                <div>
                  <div className="hud-label mb-1.5 flex items-center gap-1.5"><Dna className="h-3.5 w-3.5" /> Provenance drawer · {c.label}</div>
                  <p className="break-all leading-relaxed text-emerald-100/70">SMILES <span className="text-[#00ffcc]">{c.smiles}</span></p>
                  <p className="mt-1 text-emerald-100/60">Scaffold {c.scaffold} · target {c.targetId} · MW {c.mw.toFixed(1)} · LogP {c.logp.toFixed(2)} · SA {c.saScore.toFixed(1)} (lower = easier)</p>
                  <p className="text-emerald-100/60">Validity {String(c.validity)} · constraint adherence {c.constraintAdherence.toFixed(2)} · belief {c.belief.toFixed(2)}</p>
                </div>
                <div>
                  <div className="hud-label mb-1.5">Best pose · physics filter</div>
                  {pose ? (
                    <p className="leading-relaxed text-emerald-100/70">
                      {pose.poseId}: Vina {pose.vinaKcal.toFixed(1)} · AutoDock {pose.autodockKcal.toFixed(1)} · DiffDock-like {pose.diffdockScore.toFixed(2)} kcal-equiv · consensus <span className="font-bold text-[#00ffcc]">{pose.consensusKcal.toFixed(1)}</span>
                      <br />clashes {String(pose.checks.clashes)} · bonds {String(pose.checks.bondLengths)} · ring-strain {String(pose.checks.ringStrain)} · stereo {String(pose.checks.stereochemistry)} → <span className={pose.pass ? "text-[#00ff88] font-bold" : "text-[#ff8fa5] font-bold"}>{pose.pass ? "ACCEPTED" : "REJECTED"}</span>
                    </p>
                  ) : (
                    <p className="text-emerald-100/45">Pose scoring pending — Physicist agent has not run yet.</p>
                  )}
                </div>
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
