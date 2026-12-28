"use client";
import { motion } from "framer-motion";
import { Link2, ScrollText } from "lucide-react";
import type { ProvenanceEventUI } from "@/lib/types";
import { shortHash } from "@/lib/hash";

interface Props { events: ProvenanceEventUI[] }

export default function ProvenanceTimeline({ events }: Props) {
  return (
    <div className="hud-corners glass flex h-full flex-col overflow-hidden">
      <div className="flex items-center gap-2 border-b border-[#00ff88]/20 px-4 py-2.5">
        <ScrollText className="h-4 w-4 text-teal-300" />
        <h3 className="hud-label">Provenance Hash-Chain Timeline</h3>
        <span className="ml-auto font-mono text-[9px] uppercase tracking-widest text-emerald-100/40">append-only · tamper-evident</span>
      </div>
      <div className="relative flex-1 overflow-y-auto p-4" style={{ maxHeight: 460 }}>
        {events.length === 0 ? (
          <p className="font-mono text-[11px] text-emerald-100/40">Genesis pending. Every agent invocation, gate decision and token event will be hash-linked here.</p>
        ) : (
          <ol className="relative space-y-3 border-l border-[#00ff88]/25 pl-5">
            {events.map((e, i) => (
              <motion.li
                key={e.seq}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: Math.min(i * 0.04, 0.5) }}
                className="relative"
              >
                <span className="absolute -left-[29px] top-1 grid h-[17px] w-[17px] place-items-center rounded-full border border-[#00ff88] bg-[#02100a] shadow-[0_0_10px_rgba(0,255,136,.6)]">
                  <Link2 className="h-2.5 w-2.5 text-[#00ff88]" />
                </span>
                <div className="flex flex-wrap items-baseline gap-x-2 font-mono text-[10.5px]">
                  <span className="font-black text-[#00ff88]">#{e.seq}</span>
                  <span className="font-bold uppercase tracking-wider text-emerald-50">{e.type}</span>
                  <span className="text-[9px] uppercase tracking-widest text-[#00ffcc]/100">{e.agent}</span>
                  <span className="ml-auto text-[9px] text-emerald-100/35">{e.ts}</span>
                </div>
                <p className="mt-0.5 font-mono text-[10px] leading-relaxed text-emerald-100/60">{e.summary}</p>
                <p className="mt-0.5 break-all font-mono text-[8.5px] text-emerald-100/35">
                  prev {shortHash(e.prevHash, 8)} → hash <span className="text-[#00ffcc]/90">{shortHash(e.hash, 8)}</span>
                </p>
              </motion.li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
