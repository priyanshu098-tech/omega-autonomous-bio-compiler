"use client";
import { useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Orbit, MousePointer2 } from "lucide-react";
import type { Candidate, Pose } from "@/lib/types";
import { seededRng, shortHash } from "@/lib/hash";

interface Props {
  candidate: Candidate | null;
  pose: Pose | null;
  allPoses: Pose[];
}

type Atom3 = { x: number; y: number; z: number; el: "C" | "N" | "O" | "X"; r: number };
type Bond = [number, number];

function buildLayout(c: Candidate): { atoms: Atom3[]; bonds: Bond[] } {
  const rng = seededRng(`mol:${c.smiles}:${c.label}`);
  const n = Math.max(9, Math.min(26, c.atomCount + 6));
  const atoms: Atom3[] = [];
  // element assignment from SMILES composition (coarse but deterministic)
  const nN = (c.smiles.match(/N/g) || []).length;
  const nO = (c.smiles.match(/O/g) || []).length;
  const nX = (c.smiles.match(/F|Cl|Br/g) || []).length;
  const els: Atom3["el"][] = [];
  for (let i = 0; i < n; i++) {
    if (i < nO) els.push("O");
    else if (i < nO + nN) els.push("N");
    else if (i < nO + nN + nX) els.push("X");
    else els.push("C");
  }
  // ring atoms on circles, chain atoms on a helix — a convincing lattice
  const ringA = Math.max(5, Math.min(7, Math.round(n * (c.ringCount >= 2 ? 0.34 : 0.42))));
  const ringB = c.ringCount >= 2 ? Math.max(5, Math.round(n * 0.26)) : 0;
  for (let i = 0; i < ringA; i++) {
    const t = (i / ringA) * Math.PI * 2;
    atoms.push({ x: Math.cos(t) * 1.05, y: Math.sin(t) * 0.72, z: Math.sin(t * 2) * 0.16, el: els[atoms.length], r: 0.16 });
  }
  let idxBstart = atoms.length;
  for (let i = 0; i < ringB; i++) {
    const t = (i / Math.max(ringB, 1)) * Math.PI * 2;
    atoms.push({ x: 1.55 + Math.cos(t) * 0.8, y: 0.55 + Math.sin(t) * 0.55, z: 0.35 + Math.cos(t * 2) * 0.14, el: els[atoms.length] || "C", r: 0.16 });
  }
  if (ringB === 0) idxBstart = -1;
  const chainStart = atoms.length;
  for (let i = chainStart; i < n; i++) {
    const t = i * 0.95;
    atoms.push({
      x: -1.7 + (i - chainStart) * 0.42 + Math.cos(t) * 0.35,
      y: -0.75 + Math.sin(t) * 0.55,
      z: Math.sin(i * 1.7) * 0.8 + (rng() - 0.5) * 0.3,
      el: els[i] || "C",
      r: 0.15,
    });
  }
  // centre the cloud
  const cx = atoms.reduce((s, a) => s + a.x, 0) / atoms.length;
  const cy = atoms.reduce((s, a) => s + a.y, 0) / atoms.length;
  const cz = atoms.reduce((s, a) => s + a.z, 0) / atoms.length;
  atoms.forEach((a) => { a.x -= cx; a.y -= cy; a.z -= cz; });

  const bonds: Bond[] = [];
  const addBond = (a: number, b: number) => { if (a !== b && a >= 0 && b < atoms.length && !bonds.some(([x, y]) => (x === a && y === b) || (x === b && y === a))) bonds.push([a, b]); };
  for (let i = 0; i < ringA; i++) addBond(i, (i + 1) % ringA);
  if (idxBstart >= 0) {
    for (let i = 0; i < ringB; i++) addBond(idxBstart + i, idxBstart + ((i + 1) % ringB));
    addBond(ringA - 1, idxBstart);
  }
  let prev = ringA > 0 ? ringA - 1 : 0;
  for (let i = chainStart; i < atoms.length; i++) { addBond(prev, i); prev = i; if (i % 3 === 1) addBond(i, Math.max(0, i - 2)); }
  return { atoms, bonds };
}

const EL_COLOR: Record<Atom3["el"], { core: string; glow: string }> = {
  C: { core: "#00ff88", glow: "rgba(0,255,136," },
  N: { core: "#00ffcc", glow: "rgba(0,255,204," },
  O: { core: "#a3ff12", glow: "rgba(163,255,18," },
  X: { core: "#ffb300", glow: "rgba(255,179,0," },
};

export default function MoleculeViewer({ candidate, pose, allPoses }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef({ rx: 0.55, ry: 0.3, vx: 0.0035, vy: 0.005, dragging: false, lx: 0, ly: 0 });
  const layoutRef = useRef<{ atoms: Atom3[]; bonds: Bond[] } | null>(null);
  const fadeRef = useRef(1);

  // rebuild layout + morph fade when candidate changes
  useEffect(() => {
    if (candidate) {
      layoutRef.current = buildLayout(candidate);
      fadeRef.current = 0.15;
    }
  }, [candidate?.id, candidate?.label, candidate?.smiles]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    let t = 0;
    const parent = canvas.parentElement!;
    const resize = () => {
      const rect = parent.getBoundingClientRect();
      canvas.width = Math.max(280, rect.width);
      canvas.height = 330;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(parent);

    const draw = () => {
      t += 1;
      const d = dragRef.current;
      if (!d.dragging) { d.rx += d.vx; d.ry += d.vy; d.vx += (0.0035 - d.vx) * 0.02; d.vy += (0.005 - d.vy) * 0.02; }
      fadeRef.current = Math.min(1, fadeRef.current + 0.03);
      const W = canvas.width;
      const H = canvas.height;
      ctx.clearRect(0, 0, W, H);
      const cx = W / 2;
      const cy = H / 2;
      const scale = Math.min(W, H) * 0.30;

      // rotating HUD rings
      ctx.save();
      ctx.translate(cx, cy);
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        const rr = scale * (1.55 + k * 0.28) * (1 + 0.03 * Math.sin(t * 0.02 + k));
        ctx.ellipse(0, 0, rr, rr * (0.36 + k * 0.07), t * 0.004 * (k % 2 ? -1 : 1), 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(0,255,204,${0.20 - k * 0.045})`;
        ctx.setLineDash([6, 10]);
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.restore();

      // crosshair reticle
      ctx.strokeStyle = "rgba(0,255,136,0.35)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - 14, cy); ctx.lineTo(cx + 14, cy);
      ctx.moveTo(cx, cy - 14); ctx.lineTo(cx, cy + 14);
      ctx.stroke();

      const layout = layoutRef.current;
      if (layout) {
        const cosY = Math.cos(d.ry), sinY = Math.sin(d.ry), cosX = Math.cos(d.rx), sinX = Math.sin(d.rx);
        const proj = layout.atoms.map((a) => {
          const x1 = a.x * cosY + a.z * sinY;
          const z1 = -a.x * sinY + a.z * cosY;
          const y2 = a.y * cosX - z1 * sinX;
          const z2 = a.y * sinX + z1 * cosX;
          return { x: cx + x1 * scale, y: cy + y2 * scale, z: z2, r: a.r * scale * (1 + z2 * 0.18), el: a.el };
        });
        // bonds
        ctx.lineCap = "round";
        for (const [a, b] of layout.bonds) {
          const pa = proj[a], pb = proj[b];
          if (!pa || !pb) continue;
          const depth = ((pa.z + pb.z) / 2 + 2.4) / 4.8;
          ctx.beginPath();
          ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y);
          ctx.strokeStyle = `rgba(0,255,204,${(0.18 + depth * 0.55) * fadeRef.current})`;
          ctx.lineWidth = 1 + depth * 2.4;
          ctx.shadowColor = "rgba(0,255,136,0.7)";
          ctx.shadowBlur = depth * 7 * fadeRef.current;
          ctx.stroke();
        }
        ctx.shadowBlur = 0;
        // atoms back-to-front
        const order = proj.map((p, i) => i).sort((x, y) => proj[x].z - proj[y].z);
        for (const i of order) {
          const p = proj[i];
          const depth = (p.z + 2.4) / 4.8;
          const col = EL_COLOR[p.el];
          const rad = Math.max(2.5, p.r * (0.55 + depth * 0.7));
          const g = ctx.createRadialGradient(p.x - rad * 0.3, p.y - rad * 0.3, rad * 0.1, p.x, p.y, rad * 1.4);
          g.addColorStop(0, "#ffffff");
          g.addColorStop(0.25, col.core);
          g.addColorStop(1, `${col.glow}0)`);
          ctx.beginPath();
          ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
          ctx.fillStyle = g;
          ctx.globalAlpha = (0.45 + depth * 0.55) * fadeRef.current;
          ctx.shadowColor = col.core;
          ctx.shadowBlur = depth * 16 * fadeRef.current;
          ctx.fill();
          ctx.globalAlpha = 1;
          ctx.shadowBlur = 0;
        }
      } else {
        ctx.fillStyle = "rgba(0,255,136,0.5)";
        ctx.font = "12px 'JetBrains Mono', monospace";
        ctx.textAlign = "center";
        ctx.fillText("AWAITING CANDIDATE — RUN PIPELINE", cx, cy);
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);

    const down = (e: PointerEvent) => { dragRef.current.dragging = true; dragRef.current.lx = e.clientX; dragRef.current.ly = e.clientY; };
    const move = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d.dragging) return;
      d.vy = (e.clientX - d.lx) * 0.0009;
      d.vx = (e.clientY - d.ly) * 0.0009;
      d.ry += (e.clientX - d.lx) * 0.012;
      d.rx += (e.clientY - d.ly) * 0.012;
      d.lx = e.clientX; d.ly = e.clientY;
    };
    const up = () => { dragRef.current.dragging = false; };
    canvas.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
  }, []);

  const bestPose = pose || allPoses[0] || null;

  return (
    <div className="hud-corners glass flex h-full flex-col overflow-hidden">
      <div className="flex items-center gap-2 border-b border-[#00ff88]/20 px-4 py-2.5">
        <Orbit className="h-4 w-4 text-[#00ffcc]" />
        <h3 className="hud-label">3D Molecular Hologram</h3>
        <span className="ml-auto hidden items-center gap-1 font-mono text-[9px] uppercase tracking-widest text-emerald-100/40 xl:flex">
          <MousePointer2 className="h-3 w-3" /> drag to rotate
        </span>
      </div>
      <div className="relative bg-[radial-gradient(circle_at_center,rgba(0,255,136,0.07),transparent_65%)]">
        <canvas ref={canvasRef} className="block h-[330px] w-full cursor-grab active:cursor-grabbing" />
        <AnimatePresence mode="wait">
          {candidate && (
            <motion.div
              key={candidate.label}
              initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
              className="absolute left-3 top-3 rounded-md border border-[#00ff88]/40 bg-[#010604]/100 px-2.5 py-1.5 backdrop-blur"
            >
              <div className="font-mono text-[11px] font-black tracking-widest text-[#00ff88] text-glow">{candidate.label}</div>
              <div className="max-w-[240px] truncate font-mono text-[9.5px] text-emerald-100/60">{candidate.smiles}</div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      {/* descriptor overlay */}
      {candidate ? (
        <div className="grid grid-cols-3 gap-px bg-[#00ff88]/10 font-mono">
          {[
            ["MW", `${candidate.mw.toFixed(1)} Da`],
            ["LogP", candidate.logp.toFixed(2)],
            ["QED", candidate.qed.toFixed(2)],
            ["SA score", candidate.saScore.toFixed(1)],
            ["Novelty", candidate.novelty.toFixed(2)],
            ["Docking", candidate.dockConsensus == null ? "—" : `${candidate.dockConsensus.toFixed(1)} kcal`],
            ["PoseBusters", candidate.posePass == null ? "PENDING" : candidate.posePass ? "PASS" : "REJECTED"],
            ["Belief", candidate.belief.toFixed(2)],
            ["Adj. score", candidate.adjustedScore.toFixed(3)],
          ].map(([k, v]) => (
            <div key={k} className="bg-[#02100a]/90 px-3 py-2">
              <div className="text-[8.5px] uppercase tracking-[0.2em] text-emerald-100/40">{k}</div>
              <div className={`text-[12px] font-bold ${k === "PoseBusters" ? (v === "PASS" ? "text-[#00ff88]" : v === "REJECTED" ? "text-[#ff8fa5]" : "text-emerald-100/70") : "text-emerald-50"}`}>
                {v}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="px-4 py-3 font-mono text-[10.5px] text-emerald-100/45">
          Descriptors stream here once the Chemist + Physicist agents generate and pose-filter candidates. {bestPose ? "" : ""}
        </div>
      )}
      {candidate && (
        <div className="border-t border-[#00ff88]/10 px-4 py-2 font-mono text-[9px] text-emerald-100/35">
          smiles-sha {(shortHash(candidate.smiles, 8))} · scaffold: {candidate.scaffold} · rings {candidate.ringCount} · atoms {candidate.atomCount} · hypothesis only
        </div>
      )}
    </div>
  );
}
