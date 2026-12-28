<div align="center">

# 🧬 OMEGA-4

### Autonomous Bio-Compiler Command Center

**Closed-loop · Simulation-gated · Provenance-tracked autonomous bio-discovery workflow engine**

[![GITAM AI Challenge 2026](https://img.shields.io/badge/GITAM%20AI%20Challenge-2026-00ff88?style=for-the-badge&logo=graduation-cap&logoColor=010604)](https://github.com/priyanshu098-tech/omega-autonomous-bio-compiler)
[![Next.js](https://img.shields.io/badge/Next.js-15.5-black?style=for-the-badge&logo=next.js&logoColor=00ff88)](https://nextjs.org)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20RLS-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Status](https://img.shields.io/badge/Status-Prototype%20Demonstration-ffb300?style=for-the-badge)](https://github.com/priyanshu098-tech/omega-autonomous-bio-compiler)

> ### ⚠️ CONCEPT + PROTOTYPE DEMONSTRATION | NOT A CLINICALLY VALIDATED THERAPEUTIC SYSTEM
> All sequences are benign synthetic fixtures. All molecules, structures and docking results are
> deterministic **computational hypotheses**. No physical synthesis or hazardous sequence is executed.

</div>

---

## 🌐 Live Deployment

| Surface | URL |
|---|---|
| **Vercel Command Center (production)** | **[omega-autonomous-bio-compiler.vercel.app](https://omega-autonomous-bio-compiler.vercel.app)** |
| **Supabase project** | `lsxbilkxixqfkgrskbqy` · region `ap-south-1` (Mumbai) · schema `omega_*` |
| **GitHub repository** | [priyanshu098-tech/omega-autonomous-bio-compiler](https://github.com/priyanshu098-tech/omega-autonomous-bio-compiler) |

| **Judge deck (GITAM 2026)** | **[OMEGA_4_GITAM_AI_CHALLENGE_2026.pptx](OMEGA_4_GITAM_AI_CHALLENGE_2026.pptx)** · 6 slides, 3-minute speaker notes · rebuild with [`deck/`](deck/README.md) |

> **Why the `omega_` namespace?** This deployment lives inside an existing Supabase project
> (free-tier accounts are limited to 2 active projects). Every Omega-4 table is namespaced
> `omega_*` (19 tables), RLS-enabled, and fully isolated from the host project's own tables.

---

## ✨ What Is OMEGA-4?

OMEGA-4 compiles a biological research input into a **verified, auditable, simulation-gated
computational workflow** — with a human governing every irreversible gate.

```
DNA fixture ─► Virologist ─► Causal Biologist ─► Chemist ─► Physicist ─► Automation ─► Safety Officer
                                                                │              │              │
                     Provenance Auditor (SHA-256 hash chain) ◄┘              ▼              ▼
                     Critic / Red-Team (adversarial review)        Digital-twin sim   PASS / FLAG / BLOCK
                                                                                │              │
                                                              Human approval ──► Single-use token ──► Simulated robot run
                                                                                │                                   │
                                                              Assay feedback ◄──────────────────────────────────┘
                                                                                │
                                                              Model update → re-ranking → NEXT_CYCLE_READY ↺
```

Any failed validation, simulation, biosecurity screen, or missing approval routes the workflow to
**`SAFE_HALT`** and permanently locks execution-token issuance for that run.

---

## 🔁 The 16-State Pipeline

| # | State | Owner Agent | What Happens |
|---|-------|-------------|--------------|
| 01 | `CREATED` | Auditor | Run instantiated, genesis hash chained |
| 02 | `SEQUENCE_INGESTED` | Virologist | SHA-256 checksum, GC%, ingest manifest |
| 03 | `ORFS_ANNOTATED` | Virologist | 6-frame ORF scan + translation |
| 04 | `STRUCTURE_PREDICTED` | Virologist | pLDDT profile + secondary structure (mock) |
| 05 | `TARGETS_TRIAGED` | Causal Biologist | Causal intervention ranking (mock graph) |
| 06 | `CANDIDATES_GENERATED` | Chemist | Generative SMILES design, QED/SA/novelty |
| 07 | `POSES_SCORED` | Physicist | Consensus docking + PoseBusters-style filter |
| 08 | `PROTOCOL_COMPILED` | Automation Eng. | Schema-validated protocol JSON + OT-2 preview |
| 09 | `SIMULATION_PASSED` | Automation Eng. | Virtual deck digital-twin replay |
| 10 | `SAFETY_SCREENED` | Safety Officer | Dual-layer biosecurity screen |
| 11 | `HUMAN_APPROVED` | Human reviewer | Identity + signature hash recorded |
| 12 | `EXECUTION_TOKEN_ISSUED` | Auditor | Single-use, protocol-bound token minted |
| 13 | `EXECUTED_OR_SIMULATED` | Robot simulator | Token verified → virtual run → consumed |
| 14 | `ASSAY_RECORDED` | Causal Biologist | Simulated assay result injected |
| 15 | `MODEL_UPDATED` | Causal Biologist | Beliefs + scoring weights updated, re-ranked |
| 16 | `NEXT_CYCLE_READY` | System | Loop back with learned beliefs ↺ |
| ⛔ | `SAFE_HALT` | Safety / Critic | Any gate failure → execution locked |

---

## 🤖 The 8-Agent Architecture

Every agent boundary is a **Zod-validated contract** (`src/lib/types.ts`). Live status pills,
a streaming terminal console, and per-agent progress bars track execution in real time.

| Agent | Role | Deterministic Engine (zero API keys) |
|-------|------|--------------------------------------|
| 🧫 **Virologist** | Sequence · ORF · Structure | 6-frame ORF scan, translation, seeded pLDDT/SS mock |
| 🕸️ **Causal Biologist** | Target triage | PDGrapher/TwinCell-inspired causal scoring mock |
| ⚗️ **Chemist** | Molecular generation | REINVENT-inspired fragment assembly → SMILES, QED, SA, novelty |
| ⚛️ **Physicist** | Pose + docking | Vina/AutoDock/DiffDock-style consensus + PoseBusters checks |
| 🦾 **Automation Engineer** | Protocol + twin | Deck layout, volumes, Opentrons OT-2 draft preview |
| 🛡️ **Safety Officer** | Biosecurity | Layer A: sequence signatures · Layer B: function risk |
| 🔗 **Provenance Auditor** | Hash-chain ledger | `event_hash = sha256(prev_hash + agent + type + summary)` |
| 🕵️ **Critic / Red-Team** | Adversarial review | Hallucination / claim / provenance checks, severity score |

> The engine is **fully deterministic** (seeded from the sequence SHA-256): every reload reproduces
> identical candidates, poses, rankings and assay outcomes. No external bio-ML APIs, no keys, no cost.

---

## 🔐 Security Model (Supabase)

**19 tables · RLS enabled on every single table · verified live.**

```
omega_organizations   omega_profiles        omega_projects      omega_sequences
omega_runs            omega_structures      omega_targets       omega_candidates
omega_poses           omega_protocols       omega_simulations   omega_safety_checks
omega_approvals       omega_execution_tokens omega_assay_results omega_provenance_events
omega_model_updates   omega_eval_runs       omega_audit_logs
```

- **Explicit per-operation, per-role policies** (`authenticated` select/insert/update guarded by `auth.uid() is not null`, `service_role` full server-side access). No blanket `USING (true)` client policies.
- **`omega_execution_tokens` is client-invisible**: all privileges revoked from `anon` and `authenticated`. Tokens exist only behind security-definer RPCs callable by the server-side `service_role` key.
- **Secure RPCs**: `omega_start_run` · `omega_advance_workflow_step` · `omega_submit_human_approval` · `omega_issue_execution_token` · `omega_verify_and_consume_token` · `omega_record_assay_feedback` · `omega_append_provenance`
- **Gate enforcement in Postgres**: the token RPC refuses to mint unless the hash-chained ledger contains both `SIMULATION_PASSED` and `SAFETY_SCREENED` events for that run, plus a matching approval row.
- **Append-only ledger**: a trigger raises an exception on any `UPDATE`/`DELETE` of `omega_provenance_events`.
- **Verified end-to-end against the live database**: token issued → consumed → second consume rejected (`already_used`).

Migration source of truth: [`supabase/migrations/20261228000000_omega4_schema.sql`](supabase/migrations/20261228000000_omega4_schema.sql)

---

## 🎮 5-Step Demo for Judges (≈90 seconds)

1. **Initialize the autonomous run** — open the live URL and press
   **INITIALIZE AUTONOMOUS RUN**. Watch all 8 agents fire in sequence: ORF scan →
   structure hypothesis → target triage → 5 generated candidates → docked poses
   (one deliberately rejected by the physics filter) → protocol + twin simulation.
2. **Safety radar clears** — the dual-layer biosecurity screen sweeps PASS/PASS and the
   gate unlocks. Then press **🔒 Reset** and re-run with the
   **`SYN-DEMO-FLAGGED-QA`** fixture to watch the screen **BLOCK → SAFE_HALT** and the
   token stay permanently locked.
3. **Human authorization** — back on the benign fixture, enter any reviewer identity and
   press **AUTHORIZE EXECUTION TOKEN**. A single-use, protocol-hash-bound token is minted
   server-side with a 10-minute expiry countdown.
4. **Simulated robot execution** — press **EXECUTE SIMULATED RUN**. The virtual OT-2 deck
   replays the pipette path; the token verifies signature + hash binding + expiry, then is
   consumed (trying to reuse it is rejected).
5. **Close the loop** — select **OMG-CA-01**, inject **Low activity**. Its belief drops,
   **OMG-CA-02 is promoted to rank #1**, the model update is hash-chained, and
   **RUN NEXT CLOSED-LOOP ITERATION** re-runs the pipeline with the learned weights.

---

## 🎨 Command Center UI

A futuristic emerald holographic interface (`#010604` void · `#00ff88` neon · glassmorphism):

- Animated perspective grid floor, bioluminescent particle canvas, matrix-rain columns, scanlines
- Pulsing system-status orb + live telemetry ticker (hash-rate, agents, gate state)
- Interactive 16-node pipeline DAG with travelling energy beams and SAFE_HALT alarm state
- Streaming agent terminal with typewriter lines, agent badges and blinking cursor
- **Canvas 3D molecular hologram** — drag to rotate, glowing atoms/bonds, HUD rings, live descriptors
- Animated candidate × pose matrix with re-ranking springs and a provenance drawer
- SVG virtual OT-2 deck with animated pipette path and protocol JSON / OT-2 preview viewer
- Radar-sweep biosecurity panel with dual-layer verdicts and critic severity meter
- Token vault with gate checklist, expiry countdown, and live SHA-256 chain tail
- Closed-loop panel with animated re-ranking bars and model-update explanations
- Provenance timeline + evaluation dashboard with count-up metrics

---

## 🧰 Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 15.5 (App Router) · React 19 · TypeScript 5.8 |
| Styling / Motion | Tailwind CSS 3.4 · Framer Motion 12 · Lucide icons |
| Validation | Zod contracts at every agent boundary |
| Database | Supabase Postgres 17 · Row Level Security · security-definer RPCs |
| Auth model (demo) | Server-side service-role API routes only — **no keys ever reach the browser** |
| Simulation engine | Deterministic seeded TypeScript (`src/lib/engine.ts`) — zero external APIs |
| Hosting | Vercel (production) · GitHub (source) |

---

## 📁 Project Structure

```
src/
├── app/
│   ├── page.tsx               # Command Center orchestration (16-state loop)
│   ├── layout.tsx             # Metadata, fonts, viewport
│   ├── globals.css            # Holographic theme, scanlines, radar, grid FX
│   └── api/workflow/route.ts  # Server-only Supabase RPC bridge (service_role)
├── components/                # 13 holographic panels (DAG, console, hologram, deck…)
└── lib/
    ├── engine.ts              # Deterministic Virologist→Critic simulation engine
    ├── types.ts               # Workflow states + Zod agent contracts
    ├── hash.ts                # SHA-256 (WebCrypto) + seeded RNG
    └── supabase.ts            # Browser (anon) vs server (service_role) clients
supabase/migrations/           # 19-table schema, RLS, RPCs, seeds (source of truth)
```

---

## 🚀 Run Locally

```bash
git clone https://github.com/priyanshu098-tech/omega-autonomous-bio-compiler.git
cd omega-autonomous-bio-compiler
npm install
cp .env.local.example .env.local   # fill in your Supabase URL + keys
npm run dev                        # http://localhost:3000
```

| Variable | Exposure | Purpose |
|----------|----------|---------|
| `NEXT_PUBLIC_SUPABASE_URL` | public | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | public (anon key) | Browser client (RLS-guarded) |
| `SUPABASE_SERVICE_ROLE_KEY` | **server-only, never `NEXT_PUBLIC_`** | API routes → secure RPCs |

> With no Supabase configured the app still runs end-to-end in deterministic
> **local simulation mode** — the UI never hard-fails.

---

## 🛡️ Ethics & Boundaries

- Only **benign synthetic fixture sequences** exist in this system (constructed in-code, not from any organism).
- The "flagged" fixture is a QA cassette invented to demonstrate the BLOCK path — not a real sequence of concern.
- Generated molecules/structures are **hypotheses**; docking ≠ binding; nothing here is clinical evidence.
- Protocol code is emitted as **schema-validated JSON first**; the OT-2 Python is a labeled draft preview, never executed on hardware.
- Human approval + single-use tokens are enforced **in Postgres**, not just in the UI.

<div align="center">

**Built for GITAM AI Challenge 2026** · OMEGA-4 — because great discovery pipelines should be autonomous *and* accountable.

*Concept + Prototype Demonstration — Not a clinically validated therapeutic system.*

</div>
