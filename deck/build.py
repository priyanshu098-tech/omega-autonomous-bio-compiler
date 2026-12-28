"""Build OMEGA-4 GITAM AI Challenge 2026 deck: PPTX + PNG proofs from one geometry."""
from __future__ import annotations

import os
import sys

from pptx import Presentation
from pptx.util import Inches, Pt

import theme as T
from theme import (PillowCanvas, PptxCanvas, wrap, measure, rgba,
                   NEON, MINT, CYAN, LIME, AMBER, ROSE, INK, DIM, DIM2, WHITE,
                   SLIDE_W, SLIDE_H)

HERE = os.path.dirname(os.path.abspath(__file__))
A = os.path.join(HERE, "assets")
UI = os.path.join(A, "ui")
PROOFS = os.path.join(HERE, "proofs")
OUT_PPTX = os.path.join(HERE, os.pardir, "OMEGA_4_GITAM_AI_CHALLENGE_2026.pptx")

SECTIONS = [
    (1, "THE PROBLEM"),
    (2, "THE SOLUTION"),
    (3, "ARCHITECTURE"),
    (4, "PROTOTYPE"),
    (5, "SAFETY & PROVENANCE"),
    (6, "IMPACT"),
]

M = 0.62          # left margin
RIGHT = 12.72     # right edge
CW = RIGHT - M


# --------------------------------------------------------------------------- chrome
def chrome(cv, idx, title, kicker, bg="bg_base.png"):
    cv.bg(os.path.join(A, bg))
    cv.rect(0, 0, SLIDE_W, SLIDE_H, fill=rgba("#020a0d", 0.32))
    # header
    cv.text(M, 0.30, "OMEGA // AUTONOMOUS BIO-COMPILER", size=8.2, family="mono",
            bold=True, color=NEON, tracking=1.5)
    sec = SECTIONS[idx - 1]
    cv.text(RIGHT - 5.2, 0.30, f"GITAM AI CHALLENGE 2026  //  {sec[0]:02d}  {sec[1]}", size=8.2,
            family="mono", color=rgba(MINT, 0.62), tracking=1.2, width=5.2, align="r")
    cv.rect(M, 0.60, CW, 0.008, fill=rgba(NEON, 0.32))
    cv.rect(M, 0.60, 2.0, 0.014, fill=rgba(NEON, 0.9))
    # title block (auto-fit so long titles never clip)
    tsize = 31.0
    while tsize > 17 and measure(title, "sans", tsize, True, 0.2) > CW - 0.15:
        tsize -= 0.5
    cv.text(M, 0.78 + (31 - tsize) * 0.008, title, size=tsize, family="sans", bold=True,
            color=WHITE, tracking=0.2)
    cv.rect(M, 1.42, 1.05, 0.05, fill=NEON)
    cv.rect(M, 1.42, 1.05, 0.05, fill=rgba(NEON, 1))
    if kicker:
        cv.text(M, 1.55, kicker.upper(), size=8.6, family="mono", bold=True, color=rgba(MINT, 0.92),
                tracking=1.8)
    # footer
    cv.rect(M, 6.86, CW, 0.008, fill=rgba(NEON, 0.22))
    cv.text(M, 6.96, "CONCEPT + PROTOTYPE DEMONSTRATION   |   NOT A CLINICALLY VALIDATED THERAPEUTIC SYSTEM",
            size=7.4, family="mono", color=rgba(DIM, 0.62), tracking=1.0)
    cv.text(RIGHT - 1.4, 6.96, f"{idx} / 6", size=7.4, family="mono", color=rgba(DIM, 0.55),
            width=1.4, align="r", tracking=0.8)


def panel(cv, x, y, w, h, accent=NEON, fill=rgba("#04140f", 0.72), radius=0.09, glow=True, lw=1.1):
    if glow:
        cv.rect(x - 0.035, y - 0.035, w + 0.07, h + 0.07, fill=None, line=rgba(accent, 0.10), lw=3.0, radius=radius + 0.03)
    cv.rect(x, y, w, h, fill=fill, line=rgba(accent, 0.55), lw=lw, radius=radius)


def bullets(cv, x, y, w, items, size=11.4, gap=0.20, lh=1.42, lead_color=NEON, body_color=rgba(INK, 0.90)):
    """items = [(LEAD, body)]; lead is a small mono label above the body."""
    cy = y
    for lead, body in items:
        cv.rect(x, cy + 0.055, 0.085, 0.085, fill=NEON, radius=0.012)
        cv.rect(x - 0.02, cy + 0.035, 0.125, 0.125, fill=None, line=rgba(NEON, 0.35), lw=1.0, radius=0.02)
        cv.text(x + 0.26, cy, lead.upper(), size=8.4, family="mono", bold=True, color=lead_color, tracking=1.1)
        lines = wrap(body, "sans", size, False, w - 0.26)
        for i, ln in enumerate(lines):
            cv.text(x + 0.26, cy + 0.19 + i * size / 72 * lh, ln, size=size, family="sans", color=body_color)
        cy += 0.19 + len(lines) * size / 72 * lh + gap
    return cy


def chip(cv, x, y, label, value, w=2.6, h=0.62, accent=NEON):
    panel(cv, x, y, w, h, accent=accent, fill=rgba("#04140f", 0.60), radius=0.07, glow=False, lw=1.0)
    cv.text(x + 0.16, y + 0.11, label.upper(), size=7.0, family="mono", color=rgba(DIM, 0.75), tracking=1.0)
    cv.text(x + 0.16, y + 0.26, value, size=10.6, family="mono", bold=True, color=accent)


def arrow(cv, x, y, w=0.30, color=NEON):
    cv.polygon([(x, y - 0.075), (x + w * 0.55, y - 0.075), (x + w * 0.55, y - 0.145),
                (x + w, y), (x + w * 0.55, y + 0.145), (x + w * 0.55, y + 0.075), (x, y + 0.075)],
               fill=rgba(color, 0.9))


# --------------------------------------------------------------------------- slides
def slide1(cv):
    chrome(cv, 1, "The 10-Year Gap in Biosecurity", "The biosecurity gap  /  reactive by design")
    items = [
        ("A decade per therapy", "Traditional drug discovery takes ten years or longer and demands massive capital, specialist infrastructure and sequential trial phases."),
        ("Reactive by design", "When a new biological threat emerges, research-to-validation pathways that were never built for speed delay the response by months or years."),
        ("The integration bottleneck", "AI can analyse sequences and design molecules, but turning a digital hypothesis into a safe, testable laboratory workflow is still human glue work."),
        ("The missing bridge", "Biological data, computational research, provenance, biosecurity screening and lab automation live in five disconnected silos — with no auditable handoff between them."),
    ]
    bullets(cv, M, 2.06, 7.05, items, size=11.2, gap=0.24)

    # right: timeline card
    px, py, pw, ph = 8.28, 2.02, 4.44, 3.72
    panel(cv, px, py, pw, ph, accent=ROSE, fill=rgba("#070d14", 0.72), lw=1.1)
    cv.text(px + 0.26, py + 0.26, "RESEARCH-TO-RESPONSE TIMELINE", size=8.2, family="mono",
            bold=True, color=rgba("#ffd7e2", 0.95), tracking=1.5)
    cv.text(px + pw / 2 - 1.4, py + 0.86, "10+ YEARS", size=30, family="sans", bold=True,
            color="#ff5c7d", width=2.8, align="c")
    tx0, tx1 = px + 0.52, px + pw - 0.52
    ty = py + 2.10
    cv.rect(tx0, ty - 0.012, tx1 - tx0, 0.024, fill=rgba("#ff5c7d", 0.85))
    for i, (num, lab) in enumerate([("01", "Pathogen\nemerges"), ("02", "Computational\nhypothesis"),
                                    ("03", "Therapy\nvalidated")]):
        cx = tx0 + (tx1 - tx0) * i / 2
        cv.rect(cx - 0.075, ty - 0.075, 0.15, 0.15, fill="#ff5c7d", radius=0.075)
        cv.text(cx - 0.5, ty - 0.34, num, size=8.0, family="mono", bold=True, color=rgba("#ffd7e2", 0.85),
                width=1.0, align="c", tracking=1.0)
        for j, part in enumerate(lab.split("\n")):
            cv.text(cx - 0.62, ty + 0.16 + j * 0.23, part, size=9.6, family="sans", color=rgba(INK, 0.85),
                    width=1.24, align="c")
    note = "Illustrative challenge framing — timelines vary by disease and development pathway."
    for j, ln in enumerate(wrap(note, "mono", 7.2, False, pw - 0.52)):
        cv.text(px + 0.26, py + ph - 0.58 + j * 0.15, ln, size=7.2, family="mono", color=rgba(DIM, 0.55))

    # bottom metric chips
    y = 5.98
    for i, (lab, val, w) in enumerate([
        ("Typical discovery cycle", "10+ YRS", 2.30),
        ("Auditable handoffs today", "0", 2.30),
        ("Missing layer", "INTEGRATION", 2.30),
    ]):
        chip(cv, M + i * 2.42, y, lab, val, w=w, h=0.62,
             accent=[ROSE, ROSE, NEON][i])


OUT_TAGS = ["4 ORFs · pLDDT", "5 RANKED TARGETS", "9 POSES · QED/SA", "PROTOCOL + TOKEN", "BELIEF UPDATE"]


def slide2(cv):
    chrome(cv, 2, "Project Omega-4: The Autonomous Bio-Compiler",
           "Closed-loop  /  simulation-gated  /  provenance-tracked bio-discovery engine")
    cv.text(M, 1.86, "Omega-4 compiles a biological research input into a verified, auditable workflow — five compiled stages, one closed loop.",
            size=11.0, family="sans", color=rgba(INK, 0.88))

    stages = [
        ("01", "BIOLOGICAL DATA", "Sequence parse, 6-frame ORF detection, structure hypothesis (pLDDT)."),
        ("02", "CAUSAL TRIAGE", "Target prioritisation and intervention ranking on a simulated causal graph."),
        ("03", "MOLECULAR DESIGN", "Multi-objective candidate generation with QED / SA scoring and pose consensus."),
        ("04", "VERIFIED WORKFLOW", "Schema-first protocol, digital twin, biosecurity gate, single-use token."),
        ("05", "CLOSED LOOP", "Assay feedback → belief update → re-ranking → next iteration."),
    ]
    bw, gap = 2.24, 0.265
    y, bh = 2.42, 1.82
    for i, (num, name, desc) in enumerate(stages):
        x = M + i * (bw + gap)
        accent = MINT if i == 4 else NEON
        panel(cv, x, y, bw, bh, accent=accent, fill=rgba("#04140f", 0.74))
        cv.text(x + 0.20, y + 0.20, num, size=17, family="mono", bold=True, color=accent)
        cv.text(x + 0.20, y + 0.56, name, size=9.4, family="mono", bold=True, color=WHITE, tracking=0.9)
        lines = wrap(desc, "sans", 9.0, False, bw - 0.40)
        for j, ln in enumerate(lines):
            cv.text(x + 0.20, y + 0.82 + j * 0.185, ln, size=9.0, family="sans", color=rgba(INK, 0.72))
        cv.rect(x + 0.20, y + bh - 0.30, bw - 0.40, 0.012, fill=rgba(accent, 0.25))
        cv.text(x + 0.20, y + bh - 0.24, OUT_TAGS[i], size=6.8, family="mono", color=rgba(accent, 0.80), tracking=0.8)
        if i < 4:
            arrow(cv, x + bw + 0.045, y + bh / 2, w=0.19)

    # loop-back arrow
    lx0 = M + 4 * (bw + gap) + bw / 2
    lx1 = M + bw / 2
    lyb = y + bh + 0.34
    cv.line(lx0, y + bh + 0.06, lx0, lyb, rgba(MINT, 0.65), lw=1.4)
    cv.line(lx0, lyb, lx1, lyb, rgba(MINT, 0.65), lw=1.4)
    cv.polygon([(lx1 - 0.075, y + bh + 0.19), (lx1, y + bh + 0.05), (lx1 + 0.075, y + bh + 0.19)],
               fill=rgba(MINT, 0.85))
    cv.line(lx1, lyb, lx1, y + bh + 0.18, rgba(MINT, 0.65), lw=1.4)
    cv.text(lx1 + 0.2, lyb - 0.135, "ASSAY FEEDBACK  →  BELIEF UPDATE  →  RE-RANK  →  NEXT CYCLE", size=7.8,
            family="mono", bold=True, color=rgba(MINT, 0.95), tracking=1.0)

    # thesis
    ty = 5.06
    panel(cv, M, ty, CW, 1.44, accent=NEON, fill=rgba("#04140f", 0.80))
    cv.text(M + 0.30, ty + 0.24, "CORE THESIS", size=8.6, family="mono", bold=True, color=NEON, tracking=1.6)
    thesis = ("Omega-4 compiles research inputs into a simulation-verified, biosecurity-screened, provenance-tracked "
              "workflow — not a claim of a cure. Human authorization gates every irreversible step, and every agent "
              "action is sealed into an append-only SHA-256 hash chain.")
    for j, ln in enumerate(wrap(thesis, "sans", 11.2, False, CW - 0.60)):
        cv.text(M + 0.30, ty + 0.52 + j * 0.225, ln, size=11.2, family="sans", color=rgba(INK, 0.92))


def slide3(cv):
    chrome(cv, 3, "8-Agent Orchestration & Production Stack",
           "Eight specialist agents  /  one auditable pipeline  /  nineteen RLS-protected tables")
    agents = [
        ("01", "VIROLOGIST", "Sequence · ORF · structure", "6-frame ORF scan, translation, pLDDT + secondary-structure hypothesis."),
        ("02", "CAUSAL BIOLOGIST", "Target triage", "Causal ranking of host / pathogen intervention nodes with uncertainty."),
        ("03", "CHEMIST", "Generative candidates", "Fragment-scaffold design → SMILES with QED, SA score and novelty."),
        ("04", "PHYSICIST", "Consensus scoring", "Vina / AutoDock / DiffDock-style consensus + PoseBusters-style filter."),
        ("05", "AUTOMATION ENGINEER", "Protocol + deck twin", "Schema-validated protocol JSON, OT-2 draft, virtual deck replay."),
        ("06", "SAFETY OFFICER", "Dual-layer screen", "Layer A signatures + Layer B function risk → PASS / FLAG / BLOCK."),
        ("07", "PROVENANCE AUDITOR", "SHA-256 hash chain", "event_hash = sha256(prev_hash + agent + type + summary)."),
        ("08", "CRITIC / RED-TEAM", "Adversarial review", "Claim, hallucination and gate-bypass checks with severity score."),
    ]
    cw_, ch_ = 3.02, 1.40
    gx, gy = 0.155, 0.145
    x0, y0 = M, 1.88
    accents = [NEON, MINT, LIME, NEON, MINT, AMBER, MINT, ROSE]
    for i, (num, name, role, desc) in enumerate(agents):
        r, c = divmod(i, 4)
        x = x0 + c * (cw_ + gx)
        y = y0 + r * (ch_ + gy)
        panel(cv, x, y, cw_, ch_, accent=accents[i], fill=rgba("#04140f", 0.72), radius=0.08)
        cv.text(x + 0.18, y + 0.15, "AGENT " + num, size=6.8, family="mono", bold=True,
                color=rgba(accents[i], 0.85), tracking=1.2)
        cv.text(x + 0.18, y + 0.33, name, size=9.8, family="mono", bold=True, color=WHITE, tracking=0.5)
        cv.text(x + 0.18, y + 0.55, role.upper(), size=7.2, family="mono", color=rgba(accents[i], 0.95), tracking=0.8)
        for j, ln in enumerate(wrap(desc, "sans", 8.2, False, cw_ - 0.36)[:3]):
            cv.text(x + 0.18, y + 0.76 + j * 0.165, ln, size=8.2, family="sans", color=rgba(INK, 0.70))
        cv.rect(x + 0.18, y + ch_ - 0.29, cw_ - 0.36, 0.012, fill=rgba(accents[i], 0.22))
        cv.text(x + 0.18, y + ch_ - 0.235, "ZOD-VALIDATED CONTRACT", size=6.4, family="mono",
                color=rgba(accents[i], 0.72), tracking=0.8)

    # stack badges
    by = 4.92
    cv.text(M, by, "PRODUCTION STACK", size=7.6, family="mono", bold=True, color=rgba(DIM, 0.8), tracking=1.4)
    badges = ["NEXT.JS 15 + VERCEL", "SUPABASE POSTGRES 17 + RLS", "19 TABLES", "SECURITY-DEFINER RPCs",
              "SHA-256 PROVENANCE", "ZERO-KEY DETERMINISTIC ENGINE"]
    bx = M
    for b in badges:
        w = measure(b, "mono", 7.4, True, 0.8) + 0.30
        if bx + w > RIGHT:
            bx = M
            by += 0.34
        cv.rect(bx, by + 0.17, w, 0.27, fill=rgba(NEON, 0.10), line=rgba(NEON, 0.45), lw=1.0, radius=0.05)
        cv.text(bx + 0.15, by + 0.225, b, size=7.4, family="mono", bold=True, color=rgba(NEON, 0.95), tracking=0.7)
        bx += w + 0.14

    # validation gate flow
    fy = 5.86
    panel(cv, M, fy, CW, 0.78, accent=ROSE, fill=rgba("#160b10", 0.55), lw=1.0)
    cv.text(M + 0.24, fy + 0.16, "VALIDATION GATE", size=8.0, family="mono", bold=True, color="#ff6b8b", tracking=1.4)
    gates = ["SEQUENCE QUALITY", "CAUSAL REVIEW", "POSE FILTER", "TWIN SIM", "BIOSECURITY", "HUMAN APPROVAL", "TOKEN"]
    gx2 = M + 1.86
    avail = RIGHT - gx2 - 1.42
    gs = 6.8
    widths = [measure(g, "mono", gs, True, 0.5) for g in gates]
    while sum(widths) + 0.26 * (len(gates) - 1) > avail and gs > 5.2:
        gs -= 0.2
        widths = [measure(g, "mono", gs, True, 0.5) for g in gates]
    pad = (avail - sum(widths)) / (len(gates) - 1)
    pad = min(pad, 0.34)
    cx2 = gx2
    for i, g in enumerate(gates):
        cv.text(cx2, fy + 0.155, g, size=gs, family="mono", bold=True, color=rgba(INK, 0.92), tracking=0.5)
        cx2 += widths[i]
        if i < len(gates) - 1:
            cv.text(cx2 + pad * 0.35, fy + 0.145, "›", size=9, family="mono", bold=True, color=rgba(NEON, 0.85))
            cx2 += pad
    cv.text(RIGHT - 1.34, fy + 0.155, "FAIL → SAFE_HALT", size=7.0, family="mono", bold=True, color="#ff5c7d",
            tracking=0.6, width=1.34, align="r")
    cv.text(M + 0.24, fy + 0.44, "Every gate is enforced twice: in the Next.js orchestration layer and inside Postgres RPCs — the token RPC refuses to mint without SIMULATION_PASSED, SAFETY_SCREENED and a matching approval row.",
            size=7.6, family="sans", color=rgba(INK, 0.62))


def labeled_capture(cv, path, x, y, w, h, label, tag=None):
    lsize = 8.0
    while lsize > 5.6 and measure(label, "mono", lsize, True, 1.0) > w * (0.62 if tag else 1.0):
        lsize -= 0.2
    cv.text(x, y, label, size=lsize, family="mono", bold=True, color=NEON, tracking=1.0)
    if tag:
        tsize = 7.4
        while tsize > 5.2 and measure(tag, "mono", tsize, True, 0.9) > w * 0.34:
            tsize -= 0.2
        cv.text(x, y + 0.005, tag, size=tsize, family="mono", bold=True, color=rgba(MINT, 0.85),
                tracking=0.9, width=w, align="r")
    cv.image(path, x, y + 0.24, w=w, h=h)
    cv.rect(x, y + 0.24, w, h, fill=None, line=rgba(NEON, 0.45), lw=1.0, radius=0.02)


def slide4(cv):
    chrome(cv, 4, "Live Command Center Execution", "Live prototype execution  /  next.js 15 + supabase + vercel")
    big_w = 6.86
    big_h = big_w / 1.6
    labeled_capture(cv, os.path.join(UI, "01_command_center.png"), M, 1.86, big_w, big_h,
                    "01 / COMMAND CENTER + PIPELINE DAG + HOLOGRAM", tag="STATE 10/16")
    rx = M + big_w + 0.26
    rw = RIGHT - rx
    labeled_capture(cv, os.path.join(UI, "02_agents_console.png"), rx, 1.86, rw, rw / 2.49,
                    "02 / 8-AGENT CONSOLE", tag="PHYSICIST · POSES")
    labeled_capture(cv, os.path.join(UI, "03_matrix_twin.png"), rx, 4.34, rw, rw / 2.49,
                    "03 / MATRIX + DIGITAL TWIN", tag="4/5 POSE-PASS")

    sy = 1.86 + big_h + 0.30
    panel(cv, M, sy, big_w, 0.36, accent=MINT, fill=rgba("#04140f", 0.6), radius=0.05, glow=False, lw=1.0)
    cv.rect(M + 0.14, sy + 0.155, 0.06, 0.06, fill=NEON, radius=0.03)
    cv.text(M + 0.30, sy + 0.105, "LIVE  ▸  omega-autonomous-bio-compiler.vercel.app", size=8.2,
            family="mono", bold=True, color=rgba(MINT, 0.98), tracking=0.7)
    cv.text(M + big_w - 3.30, sy + 0.11, "PRODUCTION · READY · 0 CLIENT KEYS", size=6.8, family="mono",
            color=rgba(DIM, 0.62), width=3.18, align="r", tracking=0.7)

def slide5(cv):
    chrome(cv, 5, "Verified Autonomy: Safety Gates, Provenance & Active Learning",
           "Safety  /  provenance  /  closed-loop active learning")
    lw = 6.30
    labeled_capture(cv, os.path.join(UI, "04_halt_strip.png"), M, 1.86, lw, lw / 2.67,
                    "04 / SAFE_HALT · BLOCK → TOKEN LOCKED", tag="FLAGGED QA FIXTURE")
    labeled_capture(cv, os.path.join(UI, "06_loop.png"), M, 4.62, lw, lw / 4.67,
                    "05 / CLOSED-LOOP ASSAY FEEDBACK", tag="CA-01 → #2 · CA-03 → #1")

    rx = M + lw + 0.26
    rw = RIGHT - rx
    labeled_capture(cv, os.path.join(UI, "05_token.png"), rx, 1.86, rw, rw / 2.36,
                    "06 / AUTHORIZE EXECUTION TOKEN", tag="SINGLE-USE · 10 MIN")

    hy = 4.62
    cols = [
        ("19 / 19 RLS", "Every omega_* table has row-level security enabled; execution tokens are client-invisible and reachable only through security-definer RPCs.", NEON),
        ("APPEND-ONLY LEDGER", "A trigger rejects UPDATE / DELETE on provenance events; every agent step is sealed with the SHA-256 hash of its predecessor.", NEON),
        ("4-GATE CONTROL", "Schema → digital twin → biosecurity screen → human approval → single-use, protocol-hash-bound token with a 10-minute expiry.", "#ff6b8b"),
    ]
    y = hy
    for lead, body, col in cols:
        hh = 0.66
        panel(cv, rx, y, rw, hh, accent=col, fill=rgba("#04140f", 0.66), radius=0.06, glow=False, lw=1.0)
        cv.text(rx + 0.16, y + 0.10, lead, size=7.6, family="mono", bold=True, color=col, tracking=1.0)
        for j, ln in enumerate(wrap(body, "sans", 7.6, False, rw - 0.32)[:2]):
            cv.text(rx + 0.16, y + 0.28 + j * 0.165, ln, size=7.6, family="sans", color=rgba(INK, 0.72))
        y += hh + 0.10

def slide6(cv):
    chrome(cv, 6, "The Operating System for the Bio-Economy", "vision  /  responsible automation")
    gw = 3.05
    gx, gy = M - 0.02, 2.02
    cv.image(os.path.join(A, "globe.png"), gx, gy, w=gw, h=gw)
    cv.text(gx, gy + gw - 0.06, "CONNECTED BIO-ECOSYSTEM", size=8.0, family="mono",
            bold=True, color=rgba(MINT, 0.9), tracking=1.5, width=gw, align="c")

    tx = M + gw + 0.46
    tw = RIGHT - tx
    blocks = [
        ("NEAR-TERM VALUE", "Connected, inspectable, reproducible early-stage computational workflows — with provenance a reviewer can actually audit.", NEON),
        ("NEXT MILESTONES", "Benchmark ORF and triage outputs against expert-reviewed datasets; validate protocol compilation inside controlled cloud-lab sandboxes.", MINT),
        ("LONG-TERM VISION", "Connect approved cloud-lab workflows with continuous safety monitoring and a human at every irreversible gate.", LIME),
    ]
    y = 1.92
    for lead, body, col in blocks:
        cv.text(tx, y, lead, size=8.2, family="mono", bold=True, color=col, tracking=1.4)
        lines = wrap(body, "sans", 10.4, False, tw)
        for j, ln in enumerate(lines):
            cv.text(tx, y + 0.24 + j * 0.215, ln, size=10.4, family="sans", color=rgba(INK, 0.90))
        y += 0.24 + len(lines) * 0.215 + 0.26

    # links panel
    ly = 5.34
    panel(cv, M, ly, CW, 1.36, accent=NEON, fill=rgba("#04140f", 0.84))
    cv.text(M + 0.28, ly + 0.17, "LIVE ARTIFACTS", size=8.2, family="mono", bold=True, color=NEON, tracking=1.5)
    rows = [
        ("LIVE PROTOTYPE", "https://omega-autonomous-bio-compiler.vercel.app"),
        ("GITHUB REPOSITORY", "https://github.com/priyanshu098-tech/omega-autonomous-bio-compiler"),
        ("DATABASE", "Supabase · Postgres 17 · ap-south-1 · 19 tables · RLS verified live (19/19)"),
    ]
    ry = ly + 0.44
    for k, v in rows:
        cv.text(M + 0.28, ry + 0.03, k, size=7.2, family="mono", bold=True, color=rgba(DIM, 0.78), tracking=1.1)
        cv.text(M + 2.16, ry, v, size=9.2, family="mono", color=rgba(MINT, 0.96))
        ry += 0.28
    cv.rect(RIGHT - 1.42, ly + 0.14, 1.10, 1.10, fill=rgba("#02100a", 0.95), line=rgba(NEON, 0.5), lw=1.0, radius=0.04)
    cv.image(os.path.join(A, "qr_github.png"), RIGHT - 1.36, ly + 0.20, w=0.98, h=0.98)
    cv.text(RIGHT - 1.70, ly + 1.28, "SCAN → GITHUB REPO", size=6.2, family="mono", bold=True,
            color=rgba(DIM, 0.75), width=1.66, align="c", tracking=0.6)


NOTES = {
1: """[0:00–0:25] THE PROBLEM
Ten years. That is the distance between a pathogen emerging and a validated therapy — if we are lucky, and if the pathogen is one the system has already seen. Drug discovery is sequential, capital-heavy and manual: a decade of capital per therapy. AI changed design speed, but it did not change the pipeline around it. A model can output a molecule in seconds and that molecule still dies in a spreadsheet, because the bridge between digital hypothesis and a safe, testable lab workflow does not exist as one auditable system. That missing bridge — data, computation, provenance, safety screening and automation in one chain — is the gap Omega-4 attacks.""",

2: """[0:25–0:55] THE SOLUTION
Omega-4 is a compiler, not a chatbot. You give it a biological input: it ingests and annotates the sequence, triages causal targets, designs and scores candidate molecules, compiles a schema-validated lab protocol, replays it on a digital twin, screens it for biosecurity risk, and then stops and waits for a human. Five stages, one closed loop: assay feedback updates belief, weights shift, candidates re-rank, and the next iteration begins. Note the wording on the slide: we compile a verified workflow. We do not claim a cure. Every irreversible step has a human gate.""",

3: """[0:55–1:35] ARCHITECTURE
Eight agents, each with one job and a Zod-validated contract at every boundary: virologist, causal biologist, chemist, physicist, automation engineer, safety officer, provenance auditor and a red-team critic that attacks the other seven. Underneath: Next.js 15 on Vercel, Supabase Postgres 17 with row-level security on all nineteen tables, and security-definer RPCs so execution tokens never exist in the browser. The gate chain is enforced twice — in the orchestration layer and again inside Postgres. The token RPC literally refuses to mint unless the hash-chained ledger shows simulation passed and safety screened, plus a matching human approval. Fail anywhere and the workflow routes to SAFE_HALT.""",

4: """[1:35–2:10] LIVE PROTOTYPE
This is the live command center, not a mockup — same deterministic engine that runs on Vercel. Left: the sixteen-gate state machine at gate ten, awaiting human approval, with the 3D molecular hologram for the leading candidate OMG-CA-01. Right: the agent console with real ORF output — ORF-1, minus strand, sixty-seven amino acids, mean pLDDT 77.9 as a hypothesis with the caveat printed on screen — and the candidate-by-pose matrix where the physics filter rejects OMG-CA-05. Same input, same output, every single reload: the engine is seeded from the sequence SHA-256.""",

5: """[2:10–2:45] SAFETY, PROVENANCE, CLOSED LOOP
Watch the gate work. We re-run with the flagged QA cassette; Layer A detects the synthetic signature, verdict is BLOCK, and the workflow hard-stops in SAFE_HALT with the token vault permanently locked — no override path in the UI. On the benign fixture the reviewer authorizes a single-use, protocol-hash-bound token with a ten-minute expiry, and the simulated OT-2 run consumes it. Then the loop closes: a low-activity assay drops OMG-CA-01's belief from 0.74 to 0.40, the empirical-belief weight rises, and OMG-CA-03 is promoted to rank one. Nineteen RLS tables, an append-only ledger, zero keys in the client.""",

6: """[2:45–3:00] IMPACT
Near term, Omega-4 is the connective tissue: connected, inspectable, reproducible early-stage computational workflows with provenance a reviewer can audit. Next we benchmark against expert-reviewed datasets and validate protocol compilation in cloud-lab sandboxes. Long term, this is the operating system for the bio-economy: approved cloud-lab workflows, continuous safety monitoring, a human at every irreversible gate. The prototype is live at omega-autonomous-bio-compiler.vercel.app — scan the code and run the demo with us.""",
}


# --------------------------------------------------------------------------- build
def build():
    prs = Presentation()
    prs.slide_width = Inches(SLIDE_W)
    prs.slide_height = Inches(SLIDE_H)
    blank = prs.slide_layouts[6]

    os.makedirs(PROOFS, exist_ok=True)
    for i, fn in enumerate([slide1, slide2, slide3, slide4, slide5, slide6], start=1):
        # proof render
        pc = PillowCanvas(ppi=150, supersample=2)
        fn(pc)
        pc.save(os.path.join(PROOFS, f"slide{i}.png"), size=(1920, 1080))
        # pptx render
        slide = prs.slides.add_slide(blank)
        slide.background.fill.solid()
        from pptx.dml.color import RGBColor
        slide.background.fill.fore_color.rgb = RGBColor(5, 16, 22)
        pxc = PptxCanvas(slide, prs, A)
        fn(pxc)
        slide.notes_slide.notes_text_frame.text = NOTES[i]
        print(f"slide {i} done")

    prs.save(OUT_PPTX)
    print("saved", OUT_PPTX, os.path.getsize(OUT_PPTX) / 1e6, "MB")


if __name__ == "__main__":
    build()
