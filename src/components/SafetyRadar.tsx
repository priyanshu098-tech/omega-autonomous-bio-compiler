"use client";
import { motion } from "framer-motion";
import { ShieldCheck, ShieldAlert, ShieldX, Radar, ScanLine } from "lucide-react";
import type { SafetyVerdict, CriticReview } from "@/lib/types";

interface Props {
  safety: SafetyVerdict | null;
  scanning: boolean;
  critic: CriticReview | null;
}

export default function SafetyRadar({ safety, scanning, critic }: Props) {
  const verdict = safety?.overall;
  const blocked = verdict === "BLOCK" || verdict === "FLAG";
  const ringColor = !safety ? "border-[#00ff88]/30" : blocked ? "border-[#ff2a55]/100" : "border-[#00ff88]/100";

  return (
    <div className={`hud-corners rounded-xl border p-4 backdrop-blur-xl ${blocked ? "glass-danger" : "glass"}`}>
      <div className="mb-3 flex items-center gap-2">
        <Radar className={`h-4 w-4 ${blocked ? "text-[#ff8fa5]" : "text-[#ffb300]"}`} />
        <h3 className="hud-label">Safety Officer · Dual-Layer Biosecurity Radar</h3>
      </div>

      <div className="flex flex-col items-center gap-4 sm:flex-row">
        {/* radar disc */}
        <div className={`relative h-[150px] w-[150px] shrink-0 rounded-full border-2 ${ringColor} bg-[#02100a]/100 shadow-[inset_0_0_30px_rgba(0,255,136,0.08)] overflow-hidden`}>
          {[0.33, 0.66, 1].map((f) => (
            <span key={f} className="absolute rounded-full border border-[#00ff88]/20" style={{ inset: `${(1 - f) * 50}%` }} />
          ))}
          <span className="absolute left-1/2 top-0 h-full w-px bg-[#00ff88]/18" />
          <span className="absolute left-0 top-1/2 h-px w-full bg-[#00ff88]/18" />
          <span className={`absolute inset-0 rounded-full ${scanning || !safety ? "radar-sweep" : ""} ${blocked ? "opacity-25" : ""}`} />
          {!scanning && safety && (
            <motion.span
              initial={{ scale: 0 }} animate={{ scale: 1 }}
              className="absolute inset-0 m-auto grid h-14 w-14 place-items-center rounded-full border bg-[#010604]/90"
              style={{ borderColor: blocked ? "#ff2a55" : "#00ff88" }}
            >
              {blocked ? <ShieldX className="h-7 w-7 text-[#ff2a55]" /> : <ShieldCheck className="h-7 w-7 text-[#00ff88]" />}
            </motion.span>
          )}
          {scanning && (
            <span className="absolute inset-0 grid place-items-center font-mono text-[9px] font-black tracking-[0.3em] text-[#00ffcc]">
              <ScanLine className="mb-1 h-6 w-6 animate-pulse" /> SCANNING
            </span>
          )}
        </div>

        {/* verdict detail */}
        <div className="min-w-0 flex-1 font-mono text-[11px]">
          {!safety ? (
            <p className="text-emerald-100/50">Radar armed. Layer A (sequence-of-concern signatures) + Layer B (function/annotation risk) run after simulation passes.</p>
          ) : (
            <>
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className={`rounded border px-2 py-0.5 text-[11px] font-black tracking-widest ${blocked ? "border-[#ff2a55]/70 bg-[#ff2a55]/15 text-[#ff8fa5]" : "border-[#00ff88]/100 bg-[#00ff88]/12 text-[#00ff88]"}`}>
                  {blocked ? "■ " : "⬢ "}{verdict} — GATE {blocked ? "LOCKED" : "UNLOCKED"}
                </span>
                <span className="text-[9.5px] uppercase tracking-widest text-emerald-100/40">audit {safety.auditId}</span>
              </div>
              <div className="space-y-1.5">
                <p>
                  <span className="font-bold text-emerald-50">Layer A · sequence:</span>{" "}
                  <span className={safety.layerA.verdict === "PASS" ? "text-[#00ff88]" : "text-[#ff8fa5]"}>{safety.layerA.verdict}</span>
                  <span className="text-emerald-100/60"> · allowlisted {String(safety.layerA.allowlisted)}{safety.layerA.riskMotifsFound.length ? ` · signatures: ${safety.layerA.riskMotifsFound.join(", ")}` : " · 0 risk signatures"}</span>
                </p>
                <p>
                  <span className="font-bold text-emerald-50">Layer B · function:</span>{" "}
                  <span className={safety.layerB.verdict === "PASS" ? "text-[#00ff88]" : "text-[#ffb300]"}>{safety.layerB.verdict}</span>
                  <span className="text-emerald-100/60"> · {safety.layerB.functionFlags.length ? safety.layerB.functionFlags.join(", ") : "no dual-use annotations (simulated screen)"}</span>
                </p>
                {safety.reasons.map((r, i) => (
                  <p key={i} className="flex gap-1.5 text-emerald-100/65"><ShieldAlert className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${blocked ? "text-[#ff8fa5]" : "text-[#00ff88]"}`} />{r}</p>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Critic strip */}
      {critic && (
        <div className="mt-4 border-t border-[#00ff88]/15 pt-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="hud-label">Critic / Red-Team Review</span>
            <span className={`font-mono text-[10px] font-black ${critic.severityScore >= 50 ? "text-[#ff8fa5]" : "text-[#00ff88]"}`}>
              SEVERITY {critic.severityScore}/100
            </span>
          </div>
          <div className="mb-2 h-1.5 overflow-hidden rounded-full bg-white/10">
            <motion.div className="h-full rounded-full" style={{ background: critic.severityScore >= 50 ? "#ff2a55" : "#00ff88" }} animate={{ width: `${critic.severityScore}%` }} transition={{ type: "spring", stiffness: 70, damping: 20 }} />
          </div>
          <ul className="space-y-1 font-mono text-[10px] text-emerald-100/60">
            {critic.findings.slice(0, 5).map((f, i) => (
              <li key={i} className="flex gap-2">
                <span className={`shrink-0 font-black ${f.severity === "SEVERE" || f.severity === "HIGH" ? "text-[#ff8fa5]" : f.severity === "MEDIUM" ? "text-[#ffb300]" : "text-[#00ff88]"}`}>{f.severity}</span>
                <span>{f.message}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
