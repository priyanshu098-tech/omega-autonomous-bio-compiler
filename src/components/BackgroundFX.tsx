"use client";
import { useEffect, useRef } from "react";

/**
 * Global holographic background: rising bioluminescent particles (canvas),
 * breathing perspective grid, drifting pulse orbs, matrix rain columns
 * and a slow scan beam. Purely decorative — pointer-events disabled.
 */
export default function BackgroundFX() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    let w = window.innerWidth;
    let h = window.innerHeight;
    canvas.width = w;
    canvas.height = h;

    interface P { x: number; y: number; r: number; s: number; drift: number; tw: number; hue: number }
    const particles: P[] = Array.from({ length: 110 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: Math.random() * 2.1 + 0.4,
      s: Math.random() * 0.55 + 0.12,
      drift: (Math.random() - 0.5) * 0.35,
      tw: Math.random() * Math.PI * 2,
      hue: Math.random() > 0.82 ? 175 + Math.random() * 25 : 140 + Math.random() * 25,
    }));

    const onResize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w;
      canvas.height = h;
    };
    window.addEventListener("resize", onResize);

    const tick = () => {
      ctx.clearRect(0, 0, w, h);
      for (const p of particles) {
        p.y -= p.s;
        p.x += p.drift + Math.sin(p.tw) * 0.12;
        p.tw += 0.02;
        if (p.y < -6) { p.y = h + 6; p.x = Math.random() * w; }
        if (p.x < -6) p.x = w + 6;
        if (p.x > w + 6) p.x = -6;
        const a = 0.35 + 0.45 * Math.abs(Math.sin(p.tw));
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${p.hue}, 100%, 62%, ${a})`;
        ctx.shadowColor = "rgba(0,255,136,0.9)";
        ctx.shadowBlur = 8;
        ctx.fill();
        ctx.shadowBlur = 0;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden>
      {/* base gradient void */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,#041a11_0%,#02100a_45%,#010604_100%)]" />
      {/* perspective grid floor (animated) */}
      <div className="absolute inset-x-[-20%] bottom-[-12%] top-[38%] overflow-hidden opacity-45">
        <div className="grid-floor absolute inset-0 animate-gridmove" />
      </div>
      {/* pulsing orbs */}
      <div className="absolute -left-32 top-[12%] h-96 w-96 rounded-full bg-[#00ff88]/12 blur-[110px] animate-pulseorb" />
      <div className="absolute right-[-8rem] top-[45%] h-[28rem] w-[28rem] rounded-full bg-[#00ffcc]/10 blur-[120px] animate-pulseorb" style={{ animationDelay: "0.8s" }} />
      <div className="absolute bottom-[-10rem] left-[35%] h-80 w-80 rounded-full bg-[#10b981]/12 blur-[100px] animate-pulseorb" style={{ animationDelay: "1.4s" }} />
      {/* matrix rain columns */}
      {[6, 18, 34, 57, 71, 86, 94].map((left, i) => (
        <span key={i} className="matrix-col absolute top-0 h-40 opacity-25" style={{ left: `${left}%`, animationDuration: `${7 + i * 1.7}s`, animationDelay: `${i * 1.3}s` }} />
      ))}
      {/* particles */}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
      {/* vignette */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_52%,rgba(1,6,4,0.75)_100%)]" />
    </div>
  );
}
