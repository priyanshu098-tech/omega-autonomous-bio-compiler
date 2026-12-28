"use client";
import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Bot, CheckCircle2, XCircle, FlaskConical } from "lucide-react";
import type { ProtocolDoc } from "@/lib/types";
import type { SimCheck } from "@/lib/engine";

interface Props {
  protocol: ProtocolDoc | null;
  simChecks: SimCheck[];
  simulating: boolean;
  executed: boolean;
}

const SLOT_POS: Record<string, { x: number; y: number }> = {
  "1": { x: 12, y: 16 },
  "2": { x: 38, y: 16 },
  "3": { x: 64, y: 16 },
  "4": { x: 88, y: 16 },
  "5": { x: 12, y: 66 },
  "6": { x: 88, y: 66 },
};

function slotCentre(slotish: string, layout: ProtocolDoc["deckLayout"]): { x: number; y: number } {
  const found = layout.find((d) => d.label === slotish) || layout.find((d) => d.slot === slotish);
  if (found && SLOT_POS[found.slot]) return SLOT_POS[found.slot];
  // heuristics for RESERVOIR / PLATE / TUBE names
  if (slotish.startsWith("RESERVOIR")) return SLOT_POS["1"];
  if (slotish.startsWith("PLATE-B")) return SLOT_POS["2"];
  if (slotish.startsWith("PLATE-D")) return SLOT_POS["4"];
  if (slotish.startsWith("TUBE")) return SLOT_POS["5"];
  if (slotish.startsWith("READER")) return SLOT_POS["6"];
  return SLOT_POS["2"];
}

export default function DeckSimulator({ protocol, simChecks, simulating, executed }: Props) {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!simulating) return;
    const t = setInterval(() => setTick((v) => v + 1), 900);
    return () => clearInterval(t);
  }, [simulating]);

  const layout = protocol?.deckLayout || [];
  const stepIdx = protocol ? tick % protocol.steps.length : 0;
  const currentStep = protocol?.steps[stepIdx];
  const pipPos = protocol && currentStep ? slotCentre(currentStep.source, layout) : SLOT_POS["2"];
  const dropPos = protocol && currentStep ? slotCentre(currentStep.destination, layout) : SLOT_POS["2"];
  const allPass = simChecks.length > 0 && simChecks.every((c) => c.pass);

  return (
    <div className="hud-corners glass overflow-hidden">
      <div className="flex items-center gap-2 border-b border-[#00ff88]/20 px-4 py-2.5">
        <Bot className="h-4 w-4 text-[#00ff88]" />
        <h3 className="hud-label">Digital Twin · Virtual OT-2 Deck</h3>
        <span className="ml-auto font-mono text-[9px] uppercase tracking-widest text-emerald-100/40">simulation only — no hardware</span>
      </div>

      <div className="grid gap-0 lg:grid-cols-[1.35fr_1fr]">
        {/* Deck */}
        <div className="relative p-4">
          <div className="relative aspect-[16/10] overflow-hidden rounded-lg border border-[#00ff88]/30 bg-[#02100a] shadow-[inset_0_0_40px_rgba(0,255,136,0.06)]">
            {/* grid lines */}
            <div className="absolute inset-0 bg-[linear-gradient(rgba(0,255,136,0.07)_1px,transparent_1px),linear-gradient(90deg,rgba(0,255,136,0.07)_1px,transparent_1px)] bg-[size:36px_36px]" />
            {/* slots */}
            {deckSlots(layout).map((s) => (
              <motion.div
                key={s.slot}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="absolute w-[21%] -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${SLOT_POS[s.slot]?.x ?? 50}%`, top: `${SLOT_POS[s.slot]?.y ?? 40}%` }}
              >
                <div className={`rounded-md border px-1.5 py-2 text-center backdrop-blur ${s.label === "WASTE" ? "border-[#ff2a55]/40 bg-[#ff2a55]/10" : "border-[#00ff88]/45 bg-[#00ff88]/10"}`}>
                  <FlaskConical className={`mx-auto h-3.5 w-3.5 ${s.label === "WASTE" ? "text-[#ff8fa5]" : "text-[#00ff88]"}`} />
                  <div className="mt-0.5 truncate font-mono text-[8px] font-bold uppercase tracking-wider text-emerald-50">{s.label}</div>
                  <div className="truncate font-mono text-[7px] text-emerald-100/40">{s.labware}</div>
                </div>
                <div className="mt-0.5 text-center font-mono text-[7px] text-emerald-100/35">SLOT {s.slot}</div>
              </motion.div>
            ))}
            {!protocol && (
              <div className="absolute inset-0 grid place-items-center font-mono text-[11px] uppercase tracking-[0.25em] text-emerald-100/35">
                Deck twin offline — compile a protocol
              </div>
            )}
            {/* pipette path */}
            <AnimatePresence>
              {protocol && (simulating || executed) && (
                <motion.div key="path" exit={{ opacity: 0 }}>
                  <motion.svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 62.5" preserveAspectRatio="none">
                    <motion.line
                      x1={pipPos.x} y1={pipPos.y * 0.625}
                      x2={dropPos.x} y2={dropPos.y * 0.625}
                      stroke="#00ffcc" strokeWidth="0.7" strokeDasharray="2.5 1.8"
                      initial={{ opacity: 0 }} animate={{ opacity: simulating ? 0.95 : 0.35 }}
                    />
                  </motion.svg>
                  <motion.div
                    className="absolute z-10"
                    animate={{ left: `${dropPos.x}%`, top: `${dropPos.y}%` }}
                    transition={{ type: "spring", stiffness: 60, damping: 16 }}
                    style={{ transform: "translate(-50%, -130%)" }}
                  >
                    <motion.div animate={simulating ? { y: [0, 8, 0] } : {}} transition={{ repeat: Infinity, duration: 0.9 }} className="flex flex-col items-center">
                      <Bot className="h-7 w-7 text-[#00ffcc] drop-shadow-[0_0_10px_rgba(0,255,204,.9)]" />
                      <span className="mt-0.5 h-2 w-1 rounded-full bg-[#00ffcc] shadow-[0_0_8px_#00ffcc]" />
                    </motion.div>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          {/* current step readout */}
          <div className="mt-3 flex min-h-[34px] items-center gap-2 rounded-md border border-[#00ff88]/20 bg-[#02100a]/100 px-3 py-1.5 font-mono text-[10.5px] text-emerald-100/75">
            {protocol && currentStep ? (
              <>
                <span className="font-black text-[#00ff88]">STEP {currentStep.step}/{protocol.steps.length}</span>
                <span className="truncate">{currentStep.action} · {currentStep.source} → {currentStep.destination}{currentStep.volumeUl > 0 ? ` · ${currentStep.volumeUl} µL` : ""}</span>
              </>
            ) : (
              <span className="text-emerald-100/40">No protocol loaded. Automation Engineer compiles validated JSON before any twin replay.</span>
            )}
          </div>
        </div>

        {/* Checks */}
        <div className="border-t border-[#00ff88]/15 p-4 lg:border-l lg:border-t-0">
          <div className="mb-2 flex items-center justify-between">
            <span className="hud-label">Gate 1 + 2 · Schema & Twin</span>
            {simChecks.length > 0 && (
              <span className={`rounded border px-1.5 py-0.5 font-mono text-[9px] font-black tracking-widest ${allPass ? "border-[#00ff88]/50 text-[#00ff88]" : "border-[#ff2a55]/100 text-[#ff8fa5]"}`}>
                {allPass ? "SIMULATION PASSED" : "SIMULATION FAILED"}
              </span>
            )}
          </div>
          <ul className="space-y-2">
            {simChecks.map((c, i) => (
              <motion.li key={c.name} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.12 }} className="flex items-start gap-2 font-mono text-[10.5px]">
                {c.pass ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#00ff88]" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#ff2a55]" />}
                <span>
                  <span className="font-bold text-emerald-50">{c.name}</span>
                  <span className="block text-emerald-100/50">{c.detail}</span>
                </span>
              </motion.li>
            ))}
            {simChecks.length === 0 && (
              <li className="font-mono text-[10.5px] text-emerald-100/40">Twin checks appear after PROTOCOL_COMPILED.</li>
            )}
          </ul>
          {protocol && (
            <details className="group mt-4">
              <summary className="cursor-pointer font-mono text-[10px] font-bold uppercase tracking-widest text-[#00ffcc] hover:text-[#00ff88]">
                ▸ Protocol JSON + OT-2 draft preview
              </summary>
              <pre className="mt-2 max-h-[260px] overflow-auto rounded-md border border-[#00ff88]/20 bg-black/50 p-3 font-mono text-[9.5px] leading-relaxed text-emerald-100/70">
                {JSON.stringify({ protocolId: protocol.protocolId, title: protocol.title, steps: protocol.steps, reagents: protocol.reagents }, null, 2)}
                {"\n\n"}{protocol.opentronsPreview}
              </pre>
            </details>
          )}
        </div>
      </div>
    </div>
  );
}

function deckSlots(layout: ProtocolDoc["deckLayout"]) {
  if (layout.length) return layout;
  return [
    { slot: "1", labware: "—", label: "RESERVOIR-A" },
    { slot: "2", labware: "—", label: "PLATE-B" },
    { slot: "3", labware: "—", label: "TIPRACK" },
    { slot: "4", labware: "—", label: "PLATE-D" },
    { slot: "5", labware: "—", label: "TUBE-C" },
    { slot: "6", labware: "—", label: "WASTE" },
  ];
}
