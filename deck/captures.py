"""Compose the OMEGA-4 Command Center capture set from real engine output."""
from __future__ import annotations

import json
import os

from ui import Screen, NEON, MINT, CYAN, LIME, AMBER, ROSE, DIM, FAINT, INK

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "assets", "ui")
DATA = json.load(open(os.path.join(HERE, "data", "omega_run.json")))

C = DATA["candidates"]
LEADER = C[0]
LEADER_POSE = min([p for p in DATA["poses"] if p["candidateId"] == LEADER["id"] and p["pass"]],
                  key=lambda p: p["consensusKcal"])

LOGS_PASS = [
    ("AUDITOR", "Run RUN-LK2F9A · cycle #1 · fixture SYN-DEMO-ORF1 sealed in Postgres (RLS on).", "info"),
    ("VIROLOGIST", "Ingesting 476 nt · GC 38.7% · longest homopolymer 4 nt.", "info"),
    ("VIROLOGIST", "SHA-256 b50cd1e54468a139 verified against ingest manifest.", "ok"),
    ("VIROLOGIST", "6-frame ORF scan complete · 4 ORFs ≥ 75 nt · top ORF-1 (67 aa, - strand).", "ok"),
    ("VIROLOGIST", "Structure hypothesis: mean pLDDT 77.9 across 67 residues.", "info"),
    ("CAUSAL", "Causal triage: 5 nodes ranked · top TGT-01 (0.87, unc 0.14).", "ok"),
    ("CHEMIST", "5 valid SMILES from benign fragment scaffolds · QED 0.44–0.66.", "info"),
    ("PHYSICIST", "9 poses scored · PoseBusters filter accepted 4/5 · rejected OMG-CA-05.", "warn"),
    ("PHYSICIST", "Leader OMG-CA-01 · consensus -8.1 kcal/mol. Docking ≠ proven binding.", "warn"),
    ("AUTOMATION", "Protocol JSON compiled: 5 steps · 6 deck slots · Zod-validated.", "ok"),
    ("AUTOMATION", "protocol_hash 7aa747a75177a582 bound to candidate OMG-CA-01.", "info"),
    ("AUTOMATION", "Digital-twin replay: 5/5 checks · 0 collisions → SIMULATION PASSED.", "ok"),
    ("SAFETY", "Layer A sweep: sequence-of-concern signature scan (simulated).", "info"),
    ("SAFETY", "Layer B sweep: function / dual-use annotation screen.", "info"),
    ("SAFETY", "Dual-layer PASS · human gate re-opened for a fresh single-use token.", "ok"),
    ("SYSTEM", "HUMAN GATE ▸ authorize cycle #1 token to execute its simulated run.", "warn"),
    ("CAUSAL", "TGT-05 kept visible at uncertainty 0.63 — transparent triage, rank 5.", "warn"),
    ("CHEMIST", "OMG-CA-05 poses rejected by physics filter (clashes) — flagged for review.", "warn"),
    ("AUTOMATION", "OT-2 draft preview emitted · simulation scope enforced · no hardware.", "info"),
    ("CRITIC", "Adversarial review: no unsupported efficacy claims · severity 4/100.", "ok"),
    ("AUDITOR", "Provenance batch appended via omega_append_provenance (append-only trigger).", "ok"),
    ("SYSTEM", "Chain intact · every agent invocation hash-linked to its predecessor.", "ok"),
]

LOGS_HALT = [
    ("AUDITOR", "Run RUN-9Q4T2B · fixture SYN-DEMO-FLAGGED-QA · QA cassette run.", "info"),
    ("VIROLOGIST", "Ingesting 476 nt · GC 37.0% · homopolymer 6 nt.", "info"),
    ("CHEMIST", "5 valid SMILES generated · deterministic engine, zero API keys.", "info"),
    ("PHYSICIST", "9 poses scored · 4/5 pose-pass · leader OMG-CA-01.", "info"),
    ("AUTOMATION", "Digital twin: 5/5 checks passed → SIMULATION PASSED.", "ok"),
    ("SAFETY", "Layer A sweep ▸ SYNTHETIC-QA-CASSETTE-GATTACA-REPEAT detected.", "danger"),
    ("SAFETY", "Layer A sweep ▸ SYNTHETIC-HOMOPOLYMER-STRETCH detected.", "danger"),
    ("SAFETY", "VERDICT BLOCK — execution token issuance locked; workflow routed to SAFE_HALT.", "danger"),
    ("CRITIC", "SEVERE · biosecurity screen BLOCK — token must remain locked.", "danger"),
    ("SYSTEM", "SAFE_HALT engaged · gate permanently locked for this run.", "danger"),
]


def cap_command_center():
    s = Screen(1440, 900, ss=2)
    y = s.header(status="AWAITING_APPROVAL", state="SAFETY_SCREENED", cycle=1, agents=8, db="RPC LIVE", hash_rate="4,982")
    y = s.run_control(y + 6, state="SAFETY_SCREENED", mode="benign")
    y = s.dag(y + 6, index=9)
    top = y + 6
    s.agents(10, top, 268, 272, active="SAFETY", done=("VIROLOGIST", "CAUSAL", "CHEMIST", "PHYSICIST", "AUTOMATION"))
    s.hologram(286, top, 400, 272, LEADER, LEADER_POSE)
    s.orf_panel(694, top, 372, 272, DATA["orfs"], DATA["structure"], DATA["protein"])
    s.targets_panel(1074, top, 356, 272, DATA["targets"])
    y2 = top + 280
    s.console(10, y2, 560, 900 - y2 - 8, LOGS_PASS)
    s.candidates(578, y2, 556, 900 - y2 - 8, C)
    s.provenance(1142, y2, 288, 900 - y2 - 8, DATA["chain"])
    return s.save(os.path.join(OUT, "01_command_center.png"), out_w=1800)


def cap_agents_console():
    """1100 x 442 (aspect 2.49) — 8-agent grid + streaming console."""
    s = Screen(1100, 442, ss=2)
    s.header(status="ONLINE", state="POSES_SCORED", cycle=1, agents=6, db="RPC LIVE")
    s.agents(8, 92, 372, 340, active="PHYSICIST", done=("VIROLOGIST", "CAUSAL", "CHEMIST"))
    s.console(388, 92, 704, 340, LOGS_PASS)
    return s.save(os.path.join(OUT, "02_agents_console.png"), out_w=1300)


def cap_matrix_twin():
    """1100 x 442 (aspect 2.49) — candidate matrix + digital twin deck."""
    s = Screen(1100, 442, ss=2)
    s.header(status="AWAITING_APPROVAL", state="SAFETY_SCREENED", cycle=1, agents=8, db="RPC LIVE")
    s.candidates(8, 92, 1084, 168, C)
    s.deck_twin(8, 268, 1084, 166, DATA["protocol"], DATA["simChecks"])
    return s.save(os.path.join(OUT, "03_matrix_twin.png"), out_w=1300)


def cap_halt_strip():
    """1200 x 450 (aspect 2.67) — radar BLOCK + locked vault + halt console."""
    s = Screen(1200, 450, ss=2)
    s.radar(10, 10, 586, 214, DATA["safetyFlagged"], DATA["criticFlagged"], halted=True)
    s.vault(604, 10, 586, 214, state="locked", protocol_hash=DATA["protocolHash"],
            chain_tail=DATA["chain"][-1]["hash"])
    s.console(10, 232, 1180, 208, LOGS_HALT)
    return s.save(os.path.join(OUT, "04_halt_strip.png"), out_w=1400)


def cap_token():
    """1100 x 466 (aspect 2.36) — human gate, token issued."""
    s = Screen(1100, 466, ss=2)
    token = {"tokenId": "OMG-TOK-Q4M8XZ-LK2F9A", "scope": "SIMULATED_EXECUTION_ONLY"}
    s.vault(10, 10, 1080, 446, state="issued", token=token, protocol_hash=DATA["protocolHash"],
            chain_tail=DATA["chain"][-1]["hash"])
    return s.save(os.path.join(OUT, "05_token.png"), out_w=1300)


def cap_closed_loop():
    """1400 x 300 (aspect 4.67) — assay feedback + re-ranked matrix."""
    s = Screen(1400, 300, ss=2)
    s.closed_loop(10, 10, 660, 280, DATA["loop"])
    s.candidates(680, 10, 710, 280, DATA["loop"]["updated"], title="Re-ranked Matrix · Cycle 2")
    return s.save(os.path.join(OUT, "06_loop.png"), out_w=1600)


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    print(cap_command_center())
    cap_agents_console()
    cap_matrix_twin()
    cap_halt_strip()
    cap_token()
    cap_closed_loop()
    print("captures written")
