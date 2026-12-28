"use client";
import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { KeyRound, Fingerprint, Play, Lock, Timer, Link2, BadgeCheck } from "lucide-react";
import type { ExecutionTokenUI, ProvenanceEventUI } from "@/lib/types";
import { shortHash } from "@/lib/hash";

interface Props {
  token: ExecutionTokenUI | null;
  awaitingApproval: boolean;
  canApprove: boolean;
  canExecute: boolean;
  executing: boolean;
  reviewer: string;
  onReviewerChange: (v: string) => void;
  onApprove: () => void;
  onExecute: () => void;
  chain: ProvenanceEventUI[];
  protocolHash: string;
}

export default function TokenVault(p: Props) {
  const [countdown, setCountdown] = useState<string>("—");

  useEffect(() => {
    if (!p.token) { setCountdown("—"); return; }
    const f = () => {
      const ms = new Date(p.token!.expiresAt).getTime() - Date.now();
      if (ms <= 0) { setCountdown("EXPIRED"); return; }
      const s = Math.floor(ms / 1000);
      setCountdown(`${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`);
    };
    f();
    const t = setInterval(f, 1000);
    return () => clearInterval(t);
  }, [p.token]);

  const recentChain = p.chain.slice(-3);

  return (
    <div className="hud-corners glass overflow-hidden">
      <div className="flex items-center gap-2 border-b border-[#00ff88]/20 px-4 py-2.5">
        <KeyRound className="h-4 w-4 text-[#ffb300]" />
        <h3 className="hud-label">Human Gate · Execution Token Vault</h3>
        <span className="ml-auto font-mono text-[9px] uppercase tracking-widest text-emerald-100/40">gates 3 + 4 + 5</span>
      </div>

      <div className="space-y-3 p-4">
        {/* Gate checklist */}
        <div className="grid grid-cols-2 gap-1.5 font-mono text-[9.5px] uppercase tracking-wider">
          {[
            ["1 · Protocol schema", p.protocolHash ? true : null],
            ["2 · Digital-twin sim", p.protocolHash ? true : null],
            ["3 · Biosecurity PASS", p.canApprove ? true : p.token ? true : null],
            ["4 · Human approval", p.token ? true : p.awaitingApproval ? false : null],
          ].map(([label, ok]) => (
            <div key={label as string} className="flex items-center gap-1.5 rounded border border-[#00ff88]/15 bg-[#02100a]/70 px-2 py-1.5">
              {ok === true ? <BadgeCheck className="h-3.5 w-3.5 text-[#00ff88]" /> : ok === false ? <span className="h-2 w-2 rounded-full bg-[#ffb300] animate-pulse" /> : <Lock className="h-3 w-3 text-emerald-100/30" />}
              <span className={ok === true ? "text-emerald-50" : "text-emerald-100/45"}>{label}</span>
            </div>
          ))}
        </div>

        {/* Reviewer + authorize */}
        <div>
          <label className="hud-label mb-1.5 block" htmlFor="reviewer">Reviewer identity (demo)</label>
          <input
            id="reviewer"
            value={p.reviewer}
            onChange={(e) => p.onReviewerChange(e.target.value)}
            className="w-full rounded-md border border-[#00ff88]/30 bg-black/40 px-3 py-2 font-mono text-[12px] text-emerald-50 outline-none focus:border-[#00ff88] focus:shadow-[0_0_14px_rgba(0,255,136,.35)]"
            placeholder="e.g. DR-JUDGE-01"
          />
          <div className="mt-1 truncate font-mono text-[9px] text-emerald-100/40">
            protocol_hash ▸ {p.protocolHash ? shortHash(p.protocolHash, 14) : "awaiting compilation…"}
          </div>
        </div>

        <motion.button
          whileHover={p.canApprove ? { scale: 1.015 } : {}}
          whileTap={p.canApprove ? { scale: 0.98 } : {}}
          disabled={!p.canApprove}
          onClick={p.onApprove}
          className={`group flex w-full items-center justify-center gap-2 rounded-lg border px-4 py-3 font-mono text-[12px] font-black uppercase tracking-[0.2em] transition-all duration-300 ${
            p.awaitingApproval
              ? "border-[#ffb300] bg-[#ffb300]/15 text-[#ffb300] shadow-[0_0_28px_rgba(255,179,0,.35)] animate-pulse cursor-pointer"
              : p.canApprove
                ? "border-[#00ff88] bg-[#00ff88]/15 text-[#00ff88] shadow-[0_0_28px_rgba(0,255,136,.35)] cursor-pointer"
                : "cursor-not-allowed border-white/10 bg-white/5 text-emerald-100/30"
          }`}
        >
          <Fingerprint className="h-5 w-5" />
          {p.token ? "Token Issued — Approval Sealed" : p.awaitingApproval ? "Authorize Execution Token" : "Authorization Locked (Gates 1–3)"}
        </motion.button>

        {/* Token card */}
        <AnimatePresence mode="wait">
          {p.token ? (
            <motion.div
              key={p.token.tokenId}
              initial={{ opacity: 0, y: 10, rotateX: 24 }}
              animate={{ opacity: 1, y: 0, rotateX: 0 }}
              exit={{ opacity: 0 }}
              transition={{ type: "spring", stiffness: 120, damping: 18 }}
              className="relative overflow-hidden rounded-lg border border-[#00ff88]/100 bg-gradient-to-br from-[#00ff88]/14 via-[#02100a] to-[#00ffcc]/10 p-3.5 shadow-[0_0_30px_rgba(0,255,136,.25)]"
            >
              <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#00ff88] to-transparent" />
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-black uppercase tracking-[0.25em] text-[#00ff88] text-glow">Single-Use Execution Token</span>
                <span className={`flex items-center gap-1 font-mono text-[10px] font-bold ${p.token.used ? "text-[#ff8fa5]" : countdown === "EXPIRED" ? "text-[#ff8fa5]" : "text-[#ffb300]"}`}>
                  <Timer className="h-3.5 w-3.5" /> {p.token.used ? "CONSUMED" : countdown}
                </span>
              </div>
              <dl className="mt-2.5 space-y-1 font-mono text-[10px] text-emerald-100/70">
                <div className="flex justify-between gap-2"><dt className="text-emerald-100/40">token_id</dt><dd className="truncate text-emerald-50">{p.token.tokenId}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-emerald-100/40">run_id</dt><dd className="truncate">{p.token.runId}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-emerald-100/40">protocol_hash</dt><dd>{shortHash(p.token.protocolHash, 10)}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-emerald-100/40">approval_id</dt><dd className="truncate">{p.token.approvalId}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-emerald-100/40">scope</dt><dd className="text-[#00ffcc]">{p.token.scope}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-emerald-100/40">signature_hash</dt><dd>{shortHash(p.token.signatureHash, 10)}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-emerald-100/40">issued_at</dt><dd>{p.token.issuedAt.slice(11, 19)} UTC</dd></div>
              </dl>
            </motion.div>
          ) : (
            <motion.div key="empty" className="rounded-lg border border-dashed border-white/12 px-3 py-3 text-center font-mono text-[10px] uppercase tracking-widest text-emerald-100/35">
              <Lock className="mx-auto mb-1 h-4 w-4" />
              Token is minted server-side only after gates 1–4 pass
            </motion.div>
          )}
        </AnimatePresence>

        <motion.button
          whileHover={p.canExecute ? { scale: 1.015 } : {}}
          whileTap={p.canExecute ? { scale: 0.98 } : {}}
          disabled={!p.canExecute}
          onClick={p.onExecute}
          className={`flex w-full items-center justify-center gap-2 rounded-lg border px-4 py-3 font-mono text-[12px] font-black uppercase tracking-[0.2em] transition-all duration-300 ${
            p.canExecute
              ? "border-[#00ffcc] bg-[#00ffcc]/15 text-[#00ffcc] shadow-[0_0_28px_rgba(0,255,204,.35)] cursor-pointer"
              : "cursor-not-allowed border-white/10 bg-white/5 text-emerald-100/30"
          }`}
        >
          <Play className="h-5 w-5" />
          {p.executing ? "Robot Simulator Executing…" : p.token?.used ? "Simulated Run Complete ✓" : "Execute Simulated Run"}
        </motion.button>

        {/* mini hash chain */}
        {recentChain.length > 0 && (
          <div>
            <div className="hud-label mb-1.5 flex items-center gap-1.5"><Link2 className="h-3.5 w-3.5" /> Live SHA-256 chain tail</div>
            <div className="space-y-1">
              {recentChain.map((e) => (
                <div key={e.seq} className="flex items-center gap-2 rounded border border-[#00ff88]/15 bg-black/40 px-2 py-1 font-mono text-[9px]">
                  <span className="font-black text-[#00ff88]">#{e.seq}</span>
                  <span className="truncate text-emerald-100/70">{e.type}</span>
                  <span className="ml-auto shrink-0 text-[#00ffcc]/100">{shortHash(e.hash, 6)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
