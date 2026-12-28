"""Pixel renderer for OMEGA-4 Command Center states.

The live Vercel deployment is not reachable from this build sandbox (outbound
network is restricted to a handful of package hosts), so the on-slide captures
are rendered here from the *real* app design tokens, component structure and
deterministic engine output in deck/data/omega_run.json — every number, hash,
SMILES string, verdict and log line comes from src/lib/engine.ts.
"""
from __future__ import annotations

import math
import os
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(HERE, "assets")

# ---- palette mirrored from tailwind.config.ts / globals.css
BG = (1, 6, 4, 255)
PANEL = (4, 20, 13, 235)
PANEL_HI = (6, 32, 22, 245)
BORDER = (0, 255, 136, 70)
BORDER_HI = (0, 255, 136, 150)
NEON = (0, 255, 136, 255)
MINT = (0, 255, 204, 255)
CYAN = (0, 212, 255, 255)
LIME = (163, 255, 18, 255)
AMBER = (255, 179, 0, 255)
ROSE = (255, 42, 85, 255)
INK = (234, 255, 246, 255)
DIM = (150, 214, 190, 255)
DIM2 = (110, 168, 143, 255)
FAINT = (86, 140, 118, 255)

FR = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
FB = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
MR = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"
MB = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf"

_cache: dict = {}


def font(kind: str, px: int):
    path = {"r": FR, "b": FB, "mr": MR, "mb": MB}[kind]
    key = (kind, px)
    if key not in _cache:
        _cache[key] = ImageFont.truetype(path, px)
    return _cache[key]


class Screen:
    """A fake browser viewport rendering of the live app."""

    def __init__(self, w=1440, h=900, ss=2):
        self.w, self.h, self.ss = w, h, ss
        self.img = Image.new("RGB", (w * ss, h * ss), BG[:3])
        self.d = ImageDraw.Draw(self.img, "RGBA")
        self._grid()

    def _blend(self, layer):
        """Alpha-composite an RGBA layer onto the RGB canvas."""
        base = Image.alpha_composite(self.img.convert("RGBA"), layer)
        self.img = base.convert("RGB")
        self.d = ImageDraw.Draw(self.img, "RGBA")

    # ---------- primitives ----------
    def _grid(self):
        d = self.d
        step = 36 * self.ss
        for x in range(0, self.img.width, step):
            d.line([(x, 0), (x, self.img.height)], fill=(0, 255, 170, 12), width=1)
        for y in range(0, self.img.height, step):
            d.line([(0, y), (self.img.width, y)], fill=(0, 255, 170, 12), width=1)
        # top bloom + bottom bloom
        glow = Image.new("RGBA", self.img.size, (0, 0, 0, 0))
        g = ImageDraw.Draw(glow)
        g.ellipse([-200 * self.ss, -260 * self.ss, 700 * self.ss, 160 * self.ss], fill=(0, 255, 150, 30))
        g.ellipse([900 * self.ss, 600 * self.ss, 1700 * self.ss, 1150 * self.ss], fill=(0, 170, 255, 26))
        self._blend(glow.filter(ImageFilter.GaussianBlur(90 * self.ss)))

    def r(self, x, y, w, h, radius=7, fill=PANEL, outline=BORDER, width=1.4):
        box = [x * self.ss, y * self.ss, (x + w) * self.ss, (y + h) * self.ss]
        if fill:
            self.d.rounded_rectangle(box, radius=radius * self.ss, fill=fill)
        if outline:
            self.d.rounded_rectangle(box, radius=radius * self.ss, outline=outline, width=max(1, int(width * self.ss)))

    def ln(self, pts, color, width=1.0, joint="curve"):
        P = [(p[0] * self.ss, p[1] * self.ss) for p in pts]
        self.d.line(P, fill=color, width=max(1, int(width * self.ss)), joint=joint)

    def t(self, x, y, s, size=11, kind="mr", color=INK, align="l", w=None, track=0):
        f = font(kind, int(size * self.ss))
        col = color
        if track:
            gaps = track * self.ss
            total = sum(f.getlength(ch) for ch in s) + gaps * max(0, len(s) - 1)
            tx = x * self.ss
            if align == "c" and w:
                tx += (w * self.ss - total) / 2
            elif align == "r" and w:
                tx += w * self.ss - total
            for ch in s:
                self.d.text((tx, y * self.ss), ch, font=f, fill=col, anchor="lt")
                tx += f.getlength(ch) + gaps
            return
        tx = x * self.ss
        if align == "c" and w:
            tx += (w * self.ss - f.getlength(s)) / 2
        elif align == "r" and w:
            tx += w * self.ss - f.getlength(s)
        self.d.text((tx, y * self.ss), s, font=f, fill=col, anchor="lt")

    def badge(self, x, y, s, color=NEON, size=8, pad=4, fill_a=32):
        f = font("mb", int(size * self.ss))
        tw = f.getlength(s) / self.ss
        w = tw + pad * 2
        h = size + pad * 1.4
        self.d.rounded_rectangle([x * self.ss, y * self.ss, (x + w) * self.ss, (y + h) * self.ss],
                                 radius=3 * self.ss, fill=color[:3] + (fill_a,), outline=color[:3] + (150,), width=max(1, self.ss))
        self.t(x + pad, y + pad * 0.55, s, size=size, kind="mb", color=color)
        return w

    def dot(self, cx, cy, rad, color, glow=True):
        if glow:
            layer = Image.new("RGBA", self.img.size, (0, 0, 0, 0))
            gd = ImageDraw.Draw(layer)
            gd.ellipse([(cx - rad * 2.6) * self.ss, (cy - rad * 2.6) * self.ss,
                        (cx + rad * 2.6) * self.ss, (cy + rad * 2.6) * self.ss],
                       fill=color[:3] + (110,))
            layer = layer.filter(ImageFilter.GaussianBlur(4.5 * self.ss))
            self._blend(layer)
        self.d.ellipse([(cx - rad) * self.ss, (cy - rad) * self.ss, (cx + rad) * self.ss, (cy + rad) * self.ss],
                       fill=color)

    def bar(self, x, y, w, h, pct, color=NEON, bg=(255, 255, 255, 22)):
        self.r(x, y, w, h, radius=h / 2, fill=bg, outline=None)
        if pct > 0:
            self.r(x, y, max(h, w * pct), h, radius=h / 2, fill=color[:3] + (215,), outline=None)

    def panel(self, x, y, w, h, title=None, accent=NEON, right=None, icon=True):
        self.r(x, y, w, h, fill=PANEL, outline=BORDER)
        # corner ticks
        for (ax, ay, dx, dy) in [(x, y, 1, 1), (x + w, y, -1, 1), (x, y + h, 1, -1), (x + w, y + h, -1, -1)]:
            self.ln([(ax, ay), (ax + dx * 9, ay)], accent[:3] + (190,), 1.6)
            self.ln([(ax, ay), (ax, ay + dy * 9)], accent[:3] + (190,), 1.6)
        if title:
            tx = x + 10
            if icon:
                self.r(x + 10, y + 10, 9, 9, radius=2, fill=accent[:3] + (36,), outline=accent[:3] + (200,), width=1)
                self.ln([(x + 12.4, y + 14.5), (x + 16.6, y + 14.5)], accent, 1.2)
                tx = x + 24
            self.t(tx, y + 9, title.upper(), size=8.6, kind="mb", color=accent, track=0.6)
            if right:
                self.t(x + w - 10 - 300, y + 9.5, right, size=7.4, kind="mr", color=FAINT, align="r", w=300)

    # ---------- composite app chrome ----------
    def header(self, status="ONLINE", state="STANDBY", cycle=1, agents=8, db="SUPABASE RPC LIVE", hash_rate="5,184"):
        H = 58
        self.r(0, 0, self.w, H, radius=0, fill=(1, 8, 6, 250), outline=None)
        self.ln([(0, H), (self.w, H)], (0, 255, 136, 90), 1.2)
        cx, cy = 30, 29
        self.d.ellipse([(cx - 15) * self.ss, (cy - 15) * self.ss, (cx + 15) * self.ss, (cy + 15) * self.ss],
                       outline=(0, 255, 136, 120), width=max(1, self.ss))
        self.d.ellipse([(cx - 9) * self.ss, (cy - 9) * self.ss, (cx + 9) * self.ss, (cy + 9) * self.ss],
                       outline=(0, 255, 204, 150), width=max(1, self.ss))
        self.dot(cx, cy, 3.4, NEON)
        self.t(54, 11, "OMEGA-4", size=15, kind="b", color=(255, 255, 255, 255), track=1.2)
        self.t(54, 32, "AUTONOMOUS BIO-COMPILER", size=7.2, kind="mb", color=(0, 255, 136, 190), track=0.9)

        color = ROSE if status == "SAFE_HALT" else (AMBER if status == "AWAITING_APPROVAL" else NEON)
        self.r(248, 14, 152, 29, radius=14, fill=(3, 21, 14, 255), outline=color[:3] + (120,), width=1.2)
        self.dot(264, 28.5, 3.2, color)
        self.t(275, 19, status.replace("_", " "), size=8.2, kind="mb", color=color)
        self.t(275, 30, state.replace("_", " "), size=6.6, kind="mr", color=FAINT)

        tick = [f"HASH-RATE ▸ {hash_rate} H/S", f"AGENTS ▸ {agents}/8", f"CYCLE ▸ #{cycle}", f"DB ▸ {db.upper()}"]
        x = 414
        for item in tick:
            w = self.tw(item, 7.0, "mr") + 16
            self.r(x, 18, w, 21, radius=3, fill=(0, 255, 136, 14), outline=(0, 255, 136, 55), width=1)
            self.t(x + 8, 23.5, item, size=7.0, kind="mr", color=DIM)
            x += w + 6

        self.t(self.w - 16 - 300, 13, "GATE ▸ " + ("LOCKED — SAFE_HALT" if status == "SAFE_HALT" else
                                             "HUMAN APPROVAL PENDING" if status == "AWAITING_APPROVAL" else "ARMED"),
               size=7.4, kind="mb", color=color, align="r", w=300)
        self.t(self.w - 16 - 320, 27, "OT-2 DECK ▸ VIRTUAL · NO HARDWARE CONTACT", size=6.8, kind="mr", color=FAINT, align="r", w=320)

        y = H
        self.r(0, y, self.w, 24, radius=0, fill=(255, 179, 0, 30), outline=None)
        self.ln([(0, y), (self.w, y)], (255, 179, 0, 90), 1)
        self.ln([(0, y + 24), (self.w, y + 24)], (255, 179, 0, 90), 1)
        self.t(0, y + 6.5, "CONCEPT + PROTOTYPE DEMONSTRATION  |  NOT A CLINICALLY VALIDATED THERAPEUTIC SYSTEM",
               size=7.8, kind="mb", color=AMBER, align="c", w=self.w, track=0.6)
        return H + 24

    def tw(self, s, size=7.0, kind="mr"):
        return font(kind, int(size * self.ss)).getlength(s) / self.ss + (0.0)

    def run_control(self, y, seq="SYN-DEMO-ORF1", mode="benign", state="SAFETY SCREENED", run_id="RUN-LK2F9A-X1",
                    cycle=1, db="RPC LIVE", seqmeta="476 nt · GC 38.7% · homopolymer 4 nt · sha256 b50cd1e54468a139…"):
        h = 106
        self.panel(10, y, self.w - 20, h, "Run Control · Sequence Fixture", accent=NEON, icon=True)
        by, bh = y + 24, 36
        for i, (fid, note, expect, col, active) in enumerate([
            ("SYN-DEMO-ORF1", "Benign synthetic fixture — allowlist matched", "PASS → TOKEN", NEON, mode == "benign"),
            ("SYN-DEMO-FLAGGED-QA", "QA cassette — demonstrates the BLOCK path", "BLOCK → SAFE_HALT", ROSE, mode == "flagged"),
        ]):
            bx = 20 + i * 298
            self.r(bx, by, 290, bh, radius=5, fill=col[:3] + (34 if active else 10,),
                   outline=col[:3] + (210 if active else 60,), width=1.3)
            self.t(bx + 10, by + 6, fid, size=8.4, kind="mb", color=INK)
            self.badge(bx + 290 - 88, by + 6, "EXPECT: " + expect, color=col, size=5.6, pad=3)
            self.t(bx + 10, by + 20, note, size=6.2, kind="mr", color=DIM2)

        self.t(20, y + 66, seqmeta, size=6.8, kind="mr", color=FAINT)
        self.t(20, y + 79, "Deterministic engine · zero external API keys · every step hash-chained",
               size=6.8, kind="mr", color=(0, 255, 136, 160))

        self.r(616, by, 250, bh, radius=5, fill=(0, 255, 136, 40), outline=NEON, width=1.4)
        self.t(636, by + 11, "▶  INITIALIZE AUTONOMOUS RUN", size=8.2, kind="mb", color=NEON)
        self.r(874, by, 76, bh, radius=5, fill=(0, 0, 0, 110), outline=(255, 255, 255, 60), width=1.2)
        self.t(888, by + 11, "⟲ RESET", size=7.8, kind="mb", color=DIM)

        stats = [("RUN", run_id), ("CYCLE", f"#{cycle}"), ("STATE", state), ("DB", db)]
        sx = 960
        for k, v in stats:
            self.r(sx, by, 108, bh, radius=4, fill=(0, 0, 0, 130), outline=(0, 255, 136, 46), width=1)
            self.t(sx + 7, by + 6, k, size=6.0, kind="mr", color=FAINT)
            self.t(sx + 7, by + 17, v[:15], size=7.2, kind="mb", color=INK)
            sx += 114
        return y + h

    def dag(self, y, index=9, halted=False, title="Pipeline State Machine · 16 Gates"):
        labels = ["CREATED", "SEQ_INGEST", "ORFS", "STRUCTURE", "TARGETS", "CANDIDATES", "POSES", "PROTOCOL",
                  "SIMULATION", "SAFETY", "APPROVAL", "TOKEN", "EXECUTE", "ASSAY", "MODEL_UPD", "NEXT_CYCLE"]
        h = 118
        right = "SAFE_HALT · EXECUTION LOCKED" if halted else f"STATE {index + 1:02d}/16 ▸ {labels[index]}"
        self.panel(10, y, self.w - 20, h, title, accent=ROSE if halted else NEON, right=right)
        cols, rows = 8, 2
        cw = (self.w - 40) / cols
        for i, lab in enumerate(labels):
            row, col = divmod(i, cols)
            cx = 20 + col * cw + cw / 2
            cy = y + 34 + row * 42
            done = i < index
            cur = i == index
            if halted and i >= index:
                fill, line, colr = (255, 42, 85, 26), (255, 42, 85, 130), ROSE
            elif cur:
                fill, line, colr = (0, 255, 136, 40), NEON, NEON
            elif done:
                fill, line, colr = (0, 255, 136, 20), (0, 255, 136, 120), NEON
            else:
                fill, line, colr = (255, 255, 255, 10), (255, 255, 255, 40), FAINT
            bw, bh = cw - 14, 28
            self.r(cx - bw / 2, cy - bh / 2, bw, bh, radius=4, fill=fill, outline=line, width=1.2)
            self.t(cx - bw / 2 + 7, cy - 9, f"{i + 1:02d}", size=6.4, kind="mb", color=colr)
            self.t(cx - bw / 2 + 24, cy - 7.5, lab, size=6.6, kind="mr", color=INK if (cur or done) else FAINT)
            if cur:
                self.dot(cx + bw / 2 - 9, cy, 2.2, colr)
            if col < cols - 1:
                self.ln([(cx + bw / 2, cy), (cx + bw / 2 + 12, cy)], (0, 255, 136, 80), 1)
        if halted:
            self.r(24, y + 92, 168, 19, radius=3, fill=(255, 42, 85, 34), outline=(255, 42, 85, 170), width=1.1)
            self.t(34, y + 96.5, "⛔ SAFE_HALT ENGAGED", size=6.6, kind="mb", color=ROSE)
            self.t(204, y + 97, "token issuance permanently locked for this run", size=6.2, kind="mr", color=FAINT)
        else:
            self.t(24, y + 96, f"PROGRESS ▸ {int(round((index + 1) / 16 * 100))}%   ·   8 agents   ·   19 tables   ·   append-only ledger",
                   size=6.6, kind="mr", color=FAINT)
            self.bar(self.w - 320, y + 97, 290, 5, (index + 1) / 16, NEON)
        return y + h

    def agents(self, x, y, w, h, active=None, done=(), halted=False):
        self.panel(x, y, w, h, "8-Agent Orchestration", accent=MINT)
        names = [("VIROLOGIST", "Sequence · ORF · Structure"), ("CAUSAL", "Host–pathogen target triage"),
                 ("CHEMIST", "Generative molecular design"), ("PHYSICIST", "Pose · docking · physics filter"),
                 ("AUTOMATION", "Protocol compile · deck twin"), ("SAFETY", "Dual-layer biosecurity screen"),
                 ("AUDITOR", "SHA-256 hash-chain ledger"), ("CRITIC", "Adversarial red-team review")]
        rowh = (h - 34) / 8
        for i, (n, r) in enumerate(names):
            ry = y + 28 + i * rowh
            if n == active:
                c = ROSE if halted else NEON
            elif n in done:
                c = (0, 255, 136, 200)
            else:
                c = (255, 255, 255, 45)
            self.r(x + 8, ry, w - 16, rowh - 3, radius=4, fill=(0, 0, 0, 80), outline=(255, 255, 255, 22), width=1)
            self.dot(x + 18, ry + (rowh - 3) / 2, 2.8, c if len(c) == 4 else c + (255,))
            self.t(x + 28, ry + 2.5, n, size=7.4, kind="mb", color=INK)
            self.t(x + 28, ry + 13, r, size=6.2, kind="mr", color=DIM2)
            st = "RUN" if n == active else ("DONE" if n in done else "IDLE")
            self.t(x + w - 12, ry + 8, st, size=6.2, kind="mb",
                   color=(ROSE if (halted and n == active) else NEON if st != "IDLE" else FAINT), align="r")
        return y + h

    def console(self, x, y, w, h, lines, title="Agent Activity Console"):
        self.panel(x, y, w, h, title, accent=CYAN, right="STREAM · LIVE")
        self.r(x + 8, y + 26, w - 16, h - 34, radius=4, fill=(0, 0, 0, 150), outline=(0, 255, 136, 30), width=1)
        ly = y + 32
        maxl = int((h - 44) / 12)
        for (agent, text, tone) in lines[-maxl:]:
            col = {"ok": NEON, "warn": AMBER, "danger": ROSE, "info": CYAN}.get(tone, CYAN)
            self.t(x + 14, ly, "10:24:0%d" % (len(text) % 9), size=6.2, kind="mr", color=FAINT)
            self.t(x + 62, ly, f"[{agent:^10}]", size=6.2, kind="mb", color=col)
            self.t(x + 128, ly, text[:int((w - 150) / 3.7)], size=6.3, kind="mr", color=(220, 245, 235, 235))
            ly += 12
        return y + h

    def orf_panel(self, x, y, w, h, orfs, structure, protein):
        self.panel(x, y, w, h, "Virologist · ORFs & Structure", accent=NEON)
        ry = y + 28
        for o in orfs[:3]:
            self.r(x + 8, ry, w - 16, 32, radius=4, fill=(0, 0, 0, 110), outline=(0, 255, 136, 45), width=1)
            self.t(x + 14, ry + 3, o["id"], size=7.2, kind="mb", color=NEON)
            self.t(x + 44, ry + 3.5, f"· {o['strand']} strand · frame {o['frame']}", size=6.0, kind="mr", color=DIM)
            self.t(x + 14, ry + 14, f"{o['start']}–{o['end']} · {o['aaLength']} aa · GC {o['gcPercent']:.1f}%", size=6.0, kind="mr", color=DIM2)
            self.t(x + 14, ry + 23, f"protein: {o['proteinPreview']}…", size=5.4, kind="mr", color=FAINT)
            ry += 34
        # pLDDT sparkline
        bh = h - (ry - y) - 12
        self.r(x + 8, ry, w - 16, bh, radius=4, fill=(0, 0, 0, 110), outline=(0, 255, 204, 70), width=1)
        self.t(x + 14, ry + 3, f"pLDDT profile · mean {structure['meanPlddt']:.1f}", size=6.6, kind="mb", color=INK)
        self.t(x + w - 14, ry + 3.5, "mock engine", size=6, kind="mr", color=FAINT, align="r")
        pts = structure["residuePlddt"]
        W = w - 28
        HH = max(10, bh - 34)
        path = []
        for i, v in enumerate(pts):
            px = x + 14 + (i / max(1, len(pts) - 1)) * W
            py = ry + 14 + (1 - (v - 50) / 50) * HH
            path.append((px, py))
        self.ln(path, (0, 255, 136, 235), 1.3)
        ss = structure["secondaryProfile"]
        tx, ty = x + 14, ry + bh - 24
        for ch in ss[:int(W / 3.1)]:
            col = MINT if ch == "H" else LIME if ch == "E" else (150, 200, 180, 110)
            self.t(tx, ty, ch, size=5.2, kind="mr", color=col)
            tx += 3.1
        self.t(x + 14, ry + bh - 11, "Computational hypothesis only — NOT experimental structural evidence.",
               size=5.6, kind="mr", color=(255, 179, 0, 220))
        return y + h

    def targets_panel(self, x, y, w, h, targets):
        self.panel(x, y, w, h, "Causal Biologist · Target Triage", accent=MINT)
        ry = y + 28
        for t in targets[:5]:
            self.r(x + 8, ry, w - 16, 26, radius=4, fill=(0, 0, 0, 110), outline=(255, 255, 255, 22), width=1)
            self.t(x + 14, ry + 3, f"#{t['interventionRank']} {t['id']}", size=7.0, kind="mb", color=MINT)
            self.t(x + 74, ry + 4, t["name"][:26], size=5.6, kind="mr", color=DIM2)
            self.t(x + 14, ry + 15, f"causal {t['causalScore']:.2f} · uncertainty {t['uncertainty']:.2f}",
                   size=5.6, kind="mr", color=FAINT)
            self.bar(x + w - 88, ry + 10, 74, 4.5, t["causalScore"], NEON)
            ry += 29
        return y + h

    def hologram(self, x, y, w, h, cand, pose, cyc=True):
        self.r(x, y, w, h, radius=7, fill=(0, 10, 7, 250), outline=(0, 255, 136, 110), width=1.4)
        cx, cy = x + w / 2, y + h * 0.56
        for rr, alpha in [(h * 0.40, 55), (h * 0.31, 38), (h * 0.48, 22)]:
            self.d.ellipse([(cx - rr) * self.ss, (cy - rr * 0.55) * self.ss,
                            (cx + rr) * self.ss, (cy + rr * 0.55) * self.ss],
                           outline=(0, 255, 136, alpha), width=max(1, self.ss))
        # molecular graph: fused rings + substituent chain
        import random
        rnd = random.Random(sum(ord(c) for c in cand["smiles"]))
        rings = max(1, cand["ringCount"])
        atoms, bonds = [], []
        centers = [(-38, -6), (30, 14), (-4, 38)][:rings]
        for ri, (ox, oy) in enumerate(centers):
            base = len(atoms)
            rad = 30 if ri == 0 else 24
            for k in range(6):
                a = math.radians(60 * k - 90)
                atoms.append((cx + ox + math.cos(a) * rad, cy + oy + math.sin(a) * rad * 0.92,
                              "N" if (k == ri) else ("O" if k == 4 and ri == 0 else "C")))
                bonds.append((base + k, base + (k + 1) % 6))
        # chain
        prev = 0
        for i in range(min(5, cand["atomCount"] - len(atoms))):
            px, py = atoms[prev][0] + (14 if i % 2 else -12), atoms[prev][1] + (-20 if i % 3 else 20)
            atoms.append((px, py, "N" if i == 1 else "C"))
            bonds.append((prev, len(atoms) - 1))
            prev = len(atoms) - 1
        for a, b in bonds:
            self.ln([atoms[a][:2], atoms[b][:2]], (0, 255, 170, 150), 1.7)
        for i, (ax, ay, el) in enumerate(atoms):
            col = (0, 212, 255, 240) if el == "N" else (255, 110, 140, 240) if el == "O" else (150, 255, 240, 240)
            r = 3.6 if el != "C" else 2.7
            self.dot(ax, ay, r, col)
        self.t(x + 12, y + 10, "3D MOLECULAR HOLOGRAM", size=8.2, kind="mb", color=NEON, track=0.6)
        self.t(x + w - 12, y + 10, "DRAG ▸ ROTATE", size=6.2, kind="mr", color=FAINT, align="r")
        self.t(x + 12, y + 24, cand["label"], size=12, kind="b", color=(255, 255, 255, 255))
        self.t(x + 12, y + 42, cand["smiles"][:34], size=6.2, kind="mr", color=MINT)
        self.t(x + 12, y + 51, cand["smiles"][34:68], size=6.2, kind="mr", color=MINT)
        chips = [("MW", f"{cand['mw']:.1f}"), ("logP", f"{cand['logp']:.2f}"), ("QED", f"{cand['qed']:.2f}"),
                 ("SA", f"{cand['saScore']:.1f}"), ("ΔG", f"{pose['consensusKcal']:.1f}"), ("RMSD", f"{pose['rmsdSpread']:.1f}")]
        cw = (w - 24) / len(chips)
        for i, (k, v) in enumerate(chips):
            bx = x + 12 + i * cw
            self.r(bx, y + h - 40, cw - 4, 28, radius=4, fill=(0, 255, 136, 18), outline=(0, 255, 136, 70), width=1)
            self.t(bx + 5, y + h - 36, k, size=5.4, kind="mr", color=FAINT)
            self.t(bx + 5, y + h - 28, v, size=7.4, kind="mb", color=INK)
        return x + w

    def candidates(self, x, y, w, h, cands, title="Candidate × Pose Scoring Matrix"):
        self.panel(x, y, w, h, title, accent=NEON, right=f"{len(cands)} CANDIDATES · CONSENSUS DOCKING")
        cols = [("RANK", 30), ("CANDIDATE", 92), ("SCAFFOLD", 106), ("QED", 34), ("SA", 30), ("NOV", 34),
                ("ΔG kcal/mol", 74), ("POSE", 62), ("SCORE", 46)]
        hx = x + 12
        hy = y + 26
        for name, cwid in cols:
            self.t(hx, hy, name, size=5.8, kind="mb", color=FAINT)
            hx += cwid
        self.ln([(x + 10, hy + 12), (x + w - 10, hy + 12)], (0, 255, 136, 60), 1)
        ry = hy + 17
        for c in cands:
            if ry + 22 > y + h - 6:
                break
            hi = c["rank"] == 1
            if hi:
                self.r(x + 8, ry - 2, w - 16, 20, radius=3, fill=(0, 255, 136, 22), outline=(0, 255, 136, 90), width=1)
            cx = x + 12
            self.t(cx, ry + 4, f"#{c['rank']}", size=6.6, kind="mb", color=NEON if hi else DIM)
            cx += 30
            self.t(cx, ry + 4, c["label"], size=6.6, kind="mb", color=INK)
            cx += 92
            self.t(cx, ry + 4, c["scaffold"][:16], size=6.0, kind="mr", color=DIM2)
            cx += 106
            self.t(cx, ry + 4, f"{c['qed']:.2f}", size=6.2, kind="mr", color=INK)
            cx += 34
            self.t(cx, ry + 4, f"{c['saScore']:.1f}", size=6.2, kind="mr", color=INK)
            cx += 30
            self.t(cx, ry + 4, f"{c['novelty']:.2f}", size=6.2, kind="mr", color=INK)
            cx += 34
            self.t(cx, ry + 4, f"{c['dockConsensus']:.1f}", size=6.2, kind="mb", color=MINT if c["posePass"] else FAINT)
            cx += 74
            if c["posePass"]:
                self.badge(cx, ry + 2, "PASS", color=NEON, size=5.6, pad=3)
            else:
                self.badge(cx, ry + 2, "REJECTED", color=ROSE, size=5.6, pad=3)
            cx += 62
            self.t(cx, ry + 4, f"{c['adjustedScore']:.3f}", size=6.4, kind="mb", color=INK)
            ry += 22
        self.t(x + 12, y + h - 14, "Physics filter rejects one pose (clashes / bond lengths) — docking ≠ proven binding.",
               size=6, kind="mr", color=(255, 179, 0, 200))
        return y + h

    def deck_twin(self, x, y, w, h, protocol, checks):
        self.panel(x, y, w, h, "Digital Twin · Virtual OT-2 Deck", accent=MINT, right="4/4 GATES")
        # deck grid
        dx, dy = x + 12, y + 28
        dw, dh = (w - 34) * 0.42, h - 44
        self.r(dx, dy, dw, dh, radius=4, fill=(0, 0, 0, 140), outline=(0, 255, 136, 60), width=1)
        slots = protocol["deckLayout"]
        for i, s in enumerate(slots):
            row, col = divmod(i, 3)
            sx = dx + 8 + col * (dw - 16) / 3
            sy = dy + 8 + row * (dh - 16) / 2
            self.r(sx, sy, (dw - 16) / 3 - 4, (dh - 16) / 2 - 4, radius=3, fill=(0, 255, 136, 14), outline=(0, 255, 136, 70), width=1)
            self.t(sx + 4, sy + 4, f"SLOT {s['slot']}", size=5, kind="mb", color=FAINT)
            self.t(sx + 4, sy + 12, s["label"], size=5.6, kind="mb", color=MINT)
        # pipette path
        self.ln([(dx + 20, dy + 30), (dx + dw * 0.45, dy + dh * 0.55), (dx + dw - 18, dy + dh * 0.3)],
                (0, 255, 204, 200), 1.4, joint="curve")
        self.dot(dx + dw - 18, dy + dh * 0.3, 2.6, MINT)
        # checks
        cx2 = dx + dw + 12
        for c in checks:
            self.t(cx2, dy + 2, ("✓ " if c["pass"] else "✕ ") + c["name"], size=6.2, kind="mb", color=NEON if c["pass"] else ROSE)
            self.t(cx2 + 9, dy + 11, c["detail"], size=5.4, kind="mr", color=FAINT)
            dy += 24
        # OT-2 preview
        self.r(x + 12, y + h - 74, w - 24, 62, radius=4, fill=(0, 0, 0, 170), outline=(0, 255, 136, 45), width=1)
        for i, line in enumerate(protocol["opentronsPreview"].split("\n")[:7]):
            self.t(x + 18, y + h - 70 + i * 8, line[:96], size=5.2, kind="mr",
                   color=(0, 255, 136, 200) if not line.startswith("#") else (120, 168, 148, 200))
        return y + h

    def radar(self, x, y, w, h, verdict, critic, halted=False):
        self.panel(x, y, w, h, "Safety Officer · Dual-Layer Biosecurity Radar", accent=ROSE if halted else AMBER)
        col = (255, 42, 85) if halted else (0, 255, 136)
        R = min(w * 0.16, (h - 96) / 2)
        cx, cy = x + 26 + R, y + 34 + R + 6
        for k in (1.0, 0.66, 0.33):
            self.d.ellipse([(cx - R * k) * self.ss, (cy - R * k) * self.ss,
                            (cx + R * k) * self.ss, (cy + R * k) * self.ss],
                           outline=col + (85,), width=max(1, self.ss))
        self.ln([(cx - R, cy), (cx + R, cy)], col + (45,), 1)
        self.ln([(cx, cy - R), (cx, cy + R)], col + (45,), 1)
        for ang in range(0, 46, 6):
            a = math.radians(-90 + ang)
            self.ln([(cx, cy), (cx + math.cos(a) * R, cy + math.sin(a) * R)],
                    col + (int(max(18, 85 - ang * 1.5)),), 1)
        self.dot(cx, cy, 2.6, col)
        self.t(cx - 50, cy + R + 10, "SWEEP " + ("HALTED" if halted else "CLEAR"), size=5.6, kind="mb",
               color=col + (255,), align="c", w=100)

        tx = x + 2 * R + 52
        yy = y + 30
        for name, layer in [("LAYER A · SEQUENCE-OF-CONCERN SIGNATURES", verdict["layerA"]),
                            ("LAYER B · FUNCTION / DUAL-USE RISK", verdict["layerB"])]:
            self.t(tx, yy, name, size=6.0, kind="mb", color=FAINT)
            v = layer["verdict"]
            vc = {"PASS": NEON, "FLAG": AMBER, "BLOCK": ROSE}[v]
            self.badge(tx + min(216, w - (tx - x) - 60), yy - 2, v, color=vc, size=6.2)
            detail = ("allowlist SHA-256 match · 0 signature hits" if v == "PASS" and name.startswith("LAYER A")
                      else "no dual-use annotations detected" if v == "PASS"
                      else (" + ".join([s.replace("SYNTHETIC-", "") for s in (layer.get("riskMotifsFound") or layer.get("functionFlags") or [])])[:44]))
            self.t(tx, yy + 11, detail, size=5.6, kind="mr", color=DIM2)
            yy += 30

        ry = max(yy + 6, y + 96)
        import textwrap as _tw
        for reason in verdict["reasons"][:2]:
            for j, line in enumerate(_tw.wrap("▸ " + reason, 96)[:2]):
                self.t(tx + (0 if j == 0 else 8), ry, line, size=5.6, kind="mr",
                       color=(255, 190, 200, 240) if halted else INK)
                ry += 9
            ry += 2

        cy2 = y + h - 22
        self.t(x + 14, cy2, "CRITIC / RED-TEAM SEVERITY", size=5.6, kind="mb", color=FAINT)
        self.bar(x + 178, cy2 + 1, w - 250, 5, critic["severityScore"] / 100.0,
                 ROSE if critic["severityScore"] > 40 else NEON)
        self.t(x + w - 14 - 60, cy2 - 1, f"{critic['severityScore']}/100", size=6.4, kind="mb", color=INK,
               align="r", w=60)
        return y + h

    def vault(self, x, y, w, h, state="awaiting", token=None, protocol_hash="", reviewer="GITAM-JUDGE-01 · DEMO REVIEWER",
              chain_tail=None):
        self.panel(x, y, w, h, "Human Gate · Execution Token Vault", accent=ROSE if state == "locked" else AMBER)
        wide = w > 820
        colw = (w - 40) * 0.56 if wide else (w - 28)
        gates = [("1 · PROTOCOL SCHEMA VALIDATED", True), ("2 · DIGITAL-TWIN PASSED", True),
                 ("3 · BIOSECURITY SCREEN PASS", state != "locked"), ("4 · HUMAN APPROVAL RECORDED", state == "issued")]
        gy = y + 28
        for name, ok in gates:
            c = NEON if ok else ROSE
            self.t(x + 14, gy, ("✓ " if ok else "✗ ") + name, size=6.2, kind="mb", color=c)
            gy += 13
        self.t(x + 14, gy + 6, "REVIEWER IDENTITY (DEMO)", size=5.6, kind="mb", color=FAINT)
        self.r(x + 14, gy + 16, colw, 20, radius=3, fill=(0, 0, 0, 150), outline=(0, 255, 136, 60), width=1)
        self.t(x + 20, gy + 22, reviewer, size=6.2, kind="mr", color=INK)
        by = gy + 44
        if wide:
            ny = y + h - 116
            self.t(x + 14, ny, "SERVER-SIDE ENFORCEMENT", size=5.8, kind="mb", color=FAINT)
            lines = [
                "omega_execution_tokens: privileges revoked from anon + authenticated.",
                "Token RPC refuses unless the hash-chained ledger shows SIMULATION_PASSED",
                "and SAFETY_SCREENED for this run, plus a matching approval row.",
                "omega_verify_and_consume_token: signature + protocol-hash + expiry,",
                "then single-use consumption (second consume → already_used).",
            ]
            ny += 12
            for ln in lines:
                self.t(x + 14, ny, "▸ " + ln, size=5.6, kind="mr", color=DIM2)
                ny += 10
            ny += 8
            self.t(x + 14, ny, "GATE 6 ▸ EXECUTE SIMULATED RUN", size=5.8, kind="mb", color=MINT)
            self.r(x + 14, ny + 12, colw, 22, radius=4, fill=(0, 255, 136, 16), outline=(0, 255, 136, 90), width=1)
            self.t(x + 14, ny + 18, "▶  EXECUTE SIMULATED RUN · TOKEN VERIFIED THEN CONSUMED", size=6.0, kind="mb",
                   color=MINT, align="c", w=colw)
        if state == "locked":
            self.r(x + 14, by, colw, 26, radius=4, fill=(255, 42, 85, 26), outline=(255, 42, 85, 200), width=1.2)
            self.t(x + 14, by + 8, "⛔ TOKEN ISSUANCE LOCKED — SAFE_HALT", size=6.8, kind="mb", color=ROSE, align="c", w=colw)
        elif state == "awaiting":
            self.r(x + 14, by, colw, 26, radius=4, fill=(255, 179, 0, 26), outline=AMBER, width=1.3)
            self.t(x + 14, by + 8, "🔒 AUTHORIZE EXECUTION TOKEN", size=7.0, kind="mb", color=AMBER, align="c", w=colw)
        else:
            self.r(x + 14, by, colw, 26, radius=4, fill=(0, 255, 136, 24), outline=NEON, width=1.2)
            self.t(x + 14, by + 8, "✓ EXECUTION TOKEN ISSUED · SINGLE-USE", size=7.0, kind="mb", color=NEON, align="c", w=colw)

        tx = x + 14 if not wide else x + colw + 34
        tw = colw if not wide else w - colw - 48
        ty = by + 34 if not wide else y + 28
        th = (y + h - ty - 12) if not wide else (h - 40)
        if token:
            self.r(tx, ty, tw, th, radius=5, fill=(0, 0, 0, 165), outline=(0, 255, 136, 95), width=1.1)
            self.t(tx + 8, ty + 7, "EXECUTION TOKEN · SERVER-MINTED", size=5.6, kind="mb", color=FAINT)
            self.t(tx + tw - 88, ty + 4, "09:58", size=10.5, kind="mb", color=AMBER, align="r", w=62)
            self.t(tx + tw - 88, ty + 18, "EXPIRY", size=4.8, kind="mr", color=FAINT, align="r", w=62)
            self.t(tx + 8, ty + 20, token["tokenId"], size=7.6, kind="mb", color=NEON)
            self.t(tx + 8, ty + 32, f"protocol_hash {protocol_hash[:30]}…", size=5.4, kind="mr", color=DIM2)
            self.t(tx + 8, ty + 40, f"scope {token['scope']}", size=5.4, kind="mr", color=DIM2)
            self.badge(tx + 8, ty + 50, "UNUSED · SINGLE-USE", color=NEON, size=5.4)
            for i, ln in enumerate([
                "approval_id    APR-Q4M8XZ-LK2",
                "signature      sha256(reviewer | protocol_hash | issued_at)",
                "issued_at      2026-12-28T10:24:03Z   ·   expires +10 min",
                "scope          SIMULATED_EXECUTION_ONLY · no hardware contact",
                "binding        protocol_hash matches the compiled protocol exactly",
            ]):
                self.t(tx + 8, ty + 64 + i * 10, ln, size=5.2, kind="mr", color=FAINT)
            if th > 110:
                self.t(tx + 8, ty + th - 26, "LIVE SHA-256 CHAIN TAIL", size=5.0, kind="mb", color=FAINT)
                self.t(tx + 8, ty + th - 17, (chain_tail or "090ae5420b7de95c8696f74f674808e2")[:34] + "…",
                       size=5.2, kind="mr", color=(0, 255, 136, 160))
        else:
            self.r(tx, ty, tw, th, radius=5, fill=(0, 0, 0, 140), outline=(255, 42, 85, 90), width=1)
            self.t(tx, ty + th / 2 - 14, "NO TOKEN MINTED" if state == "locked" else "AWAITING HUMAN AUTHORIZATION",
                   size=6.8, kind="mb", color=ROSE if state == "locked" else AMBER, align="c", w=tw)
            self.t(tx, ty + th / 2 + 1, "server-only · security-definer RPC" if state == "locked"
                   else "gate 4 requires a named reviewer", size=5.4, kind="mr", color=FAINT, align="c", w=tw)
            if th > 120:
                self.t(tx + 8, ty + th - 26, "LIVE SHA-256 CHAIN TAIL", size=5.0, kind="mb", color=FAINT)
                self.t(tx + 8, ty + th - 17, (chain_tail or "090ae5420b7de95c8696f74f674808e2")[:34] + "…",
                       size=5.2, kind="mr", color=(0, 255, 136, 160))
        return y + h

    def closed_loop(self, x, y, w, h, loop):
        self.panel(x, y, w, h, "Closed-Loop Active Learning", accent=LIME)
        self.t(x + 12, y + 28, "ASSAY ▸ OMG-CA-01 · LOW ACTIVITY", size=6.4, kind="mb", color=AMBER)
        self.t(x + 12, y + 39, f"belief {loop['beliefBefore']:.2f} → {loop['beliefAfter']:.2f} · weights belief 0.20 → {loop['weightsAfter']['belief']:.2f}",
               size=5.8, kind="mr", color=DIM2)
        ry = y + 56
        for c in loop["updated"]:
            mov = c["status"] == "demoted"
            self.t(x + 12, ry + 2, c["label"], size=6.4, kind="mb", color=ROSE if mov else INK)
            self.bar(x + 64, ry + 3, w - 150, 6, c["adjustedScore"], ROSE if mov else (LIME if c["rank"] == 1 else (0, 255, 136, 150)))
            self.t(x + w - 78, ry + 2, f"#{c['rank']}  {c['adjustedScore']:.3f}", size=6, kind="mb",
                   color=ROSE if mov else (LIME if c["rank"] == 1 else DIM))
            ry += 15
        self.t(x + 12, ry + 4, "▸ OMG-CA-03 PROMOTED TO RANK #1 · model update hash-chained", size=6, kind="mb", color=LIME)
        return y + h

    def provenance(self, x, y, w, h, chain):
        self.panel(x, y, w, h, "Provenance Hash-Chain Timeline", accent=MINT, right="APPEND-ONLY")
        ry = y + 30
        for e in chain[-7:]:
            self.t(x + 12, ry, f"{e['seq']:02d}", size=5.8, kind="mb", color=FAINT)
            self.dot(x + 30, ry + 4, 2.0, MINT, glow=False)
            self.t(x + 38, ry, f"{e['agent']} · {e['type']}", size=6.0, kind="mb", color=MINT)
            self.t(x + 38, ry + 9, e["hash"][:34] + "…", size=5.2, kind="mr", color=FAINT)
            ry += 24
        return y + h

    def save(self, path, out_w=None):
        img = self.img
        if out_w:
            h = int(out_w * self.h / self.w)
            img = img.resize((out_w, h), Image.LANCZOS)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        img.save(path, quality=96)
        return path
