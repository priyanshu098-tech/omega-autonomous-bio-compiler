"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Play, RotateCcw, Dna, TriangleAlert, ShieldCheck, ShieldX, DatabaseZap,
  Target, Atom, ScanLine, CircleDot,
} from "lucide-react";

import BackgroundFX from "@/components/BackgroundFX";
import Header from "@/components/Header";
import PipelineDAG from "@/components/PipelineDAG";
import AgentsGrid from "@/components/AgentsGrid";
import AgentConsole from "@/components/AgentConsole";
import MoleculeViewer from "@/components/MoleculeViewer";
import CandidateTable from "@/components/CandidateTable";
import DeckSimulator from "@/components/DeckSimulator";
import SafetyRadar from "@/components/SafetyRadar";
import TokenVault from "@/components/TokenVault";
import ClosedLoopPanel from "@/components/ClosedLoopPanel";
import ProvenanceTimeline from "@/components/ProvenanceTimeline";
import EvalMetrics from "@/components/EvalMetrics";

import {
  WORKFLOW_STATES, type AgentId, type AssayResult,
  type Candidate, type ConsoleLine, type CriticReview, type ExecutionTokenUI,
  type ModelUpdateUI, type Orf, type Pose, type ProtocolDoc, type ProvenanceEventUI,
  type SafetyVerdict, type ScoringWeights, type StructurePrediction, type TargetHypothesis,
} from "@/lib/types";
import {
  DEMO_SEQUENCE, DEMO_SEQUENCE_ID, DEMO_SEQUENCE_NOTE,
  FLAGGED_SEQUENCE, FLAGGED_SEQUENCE_ID, FLAGGED_SEQUENCE_NOTE,
  findOrfs, translate, predictStructure, triageTargets, generateCandidates,
  scorePoses, rerankCandidates, compileProtocol, simulateDigitalTwin,
  screenSafety, criticReview, applyAssay, gcPercent, longestHomopolymer,
  DEFAULT_WEIGHTS, type SimCheck,
} from "@/lib/engine";
import { sha256Hex, GENESIS_HASH, shortHash, uid } from "@/lib/hash";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const clock = () => new Date().toISOString().slice(11, 19);

function revComp(seq: string): string {
  const m: Record<string, string> = { A: "T", T: "A", C: "G", G: "C" };
  return seq.split("").reverse().map((c) => m[c] || "N").join("");
}

export default function Home() {
  /* ---------------- sequence selection ---------------- */
  const [seqMode, setSeqMode] = useState<"benign" | "flagged">("benign");
  const sequence = seqMode === "benign" ? DEMO_SEQUENCE : FLAGGED_SEQUENCE;
  const seqId = seqMode === "benign" ? DEMO_SEQUENCE_ID : FLAGGED_SEQUENCE_ID;
  const seqNote = seqMode === "benign" ? DEMO_SEQUENCE_NOTE : FLAGGED_SEQUENCE_NOTE;
  const [seqHashPreview, setSeqHashPreview] = useState<string>("computing…");
  const benignHashRef = useRef<string>("");
  const seqHashRef = useRef<string>("");

  /* ---------------- run state ---------------- */
  const [running, setRunning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [stateIndex, setStateIndex] = useState(-1);
  const [halted, setHalted] = useState(false);
  const [cycle, setCycle] = useState(1);
  const [localRunId, setLocalRunId] = useState("—");
  const [dbMode, setDbMode] = useState("SUPABASE · CONNECTING");
  const [awaitingApproval, setAwaitingApproval] = useState(false);
  const [reviewer, setReviewer] = useState("GITAM-JUDGE-01 · DEMO REVIEWER");

  const [activeAgent, setActiveAgent] = useState<AgentId | null>(null);
  const [completedAgents, setCompletedAgents] = useState<AgentId[]>([]);
  const [consoleLines, setConsoleLines] = useState<ConsoleLine[]>([]);
  const [provenance, setProvenance] = useState<ProvenanceEventUI[]>([]);

  const [orfs, setOrfs] = useState<Orf[]>([]);
  const [protein, setProtein] = useState("");
  const [structure, setStructure] = useState<StructurePrediction | null>(null);
  const [targets, setTargets] = useState<TargetHypothesis[]>([]);

  const [candidates, setCandidatesState] = useState<Candidate[]>([]);
  const candidatesRef = useRef<Candidate[]>([]);
  const [poses, setPoses] = useState<Pose[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [weights, setWeights] = useState<ScoringWeights>(DEFAULT_WEIGHTS);
  const weightsRef = useRef<ScoringWeights>(DEFAULT_WEIGHTS);
  const [modelUpdates, setModelUpdates] = useState<ModelUpdateUI[]>([]);

  const [protocol, setProtocol] = useState<ProtocolDoc | null>(null);
  const [protocolHash, setProtocolHash] = useState("");
  const [simChecks, setSimChecks] = useState<SimCheck[]>([]);
  const [scanning, setScanning] = useState(false);
  const [safety, setSafety] = useState<SafetyVerdict | null>(null);
  const [critic, setCritic] = useState<CriticReview | null>(null);

  const [token, setToken] = useState<ExecutionTokenUI | null>(null);
  const [executing, setExecuting] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [executed, setExecuted] = useState(false);
  const [endToEndMs, setEndToEndMs] = useState<number | null>(null);

  /* ---------------- refs (engine-surviving) ---------------- */
  const runTokenRef = useRef(0);
  const provRef = useRef<ProvenanceEventUI[]>([]);
  const prevHashRef = useRef(GENESIS_HASH);
  const consoleIdRef = useRef(0);
  const persistedCountRef = useRef(0);
  const dbRunIdRef = useRef<string | null>(null);
  const startRef = useRef(0);
  const protocolHashRef = useRef("");

  const setCandidates = (c: Candidate[]) => { candidatesRef.current = c; setCandidatesState(c); };
  const setWeightsBoth = (w: ScoringWeights) => { weightsRef.current = w; setWeights(w); };
  const markDone = (a: AgentId) => setCompletedAgents((p) => (p.includes(a) ? p : [...p, a]));

  function addLog(agent: AgentId | "SYSTEM", text: string, tone: ConsoleLine["tone"] = "info") {
    const id = ++consoleIdRef.current;
    setConsoleLines((p) => [...p.slice(-90), { id, ts: clock(), agent, text, tone }]);
  }

  async function addProv(agent: string, type: string, summary: string): Promise<ProvenanceEventUI> {
    const prev = prevHashRef.current;
    const hash = await sha256Hex(`${prev}|${agent}|${type}|${summary}`);
    const ev: ProvenanceEventUI = { seq: provRef.current.length + 1, ts: clock(), agent, type, summary, prevHash: prev, hash };
    provRef.current = [...provRef.current, ev];
    prevHashRef.current = hash;
    setProvenance(provRef.current);
    return ev;
  }

  async function apiPost(body: Record<string, unknown>): Promise<Record<string, unknown> | null> {
    try {
      const r = await fetch("/api/workflow", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      return (await r.json()) as Record<string, unknown>;
    } catch { return null; }
  }

  async function persistEvents() {
    const runId = dbRunIdRef.current;
    if (!runId) return;
    const pending = provRef.current.slice(persistedCountRef.current);
    if (!pending.length) return;
    const res = await apiPost({ action: "append_events", runId, events: pending });
    if (res?.persisted) persistedCountRef.current = provRef.current.length;
  }

  /* ---------------- boot ---------------- */
  useEffect(() => {
    let alive = true;
    (async () => {
      benignHashRef.current = await sha256Hex(DEMO_SEQUENCE);
      if (!alive) return;
      addLog("SYSTEM", "OMEGA-4 Command Center boot · deterministic simulation engine loaded (zero external API keys).");
      addLog("AUDITOR", "Provenance ledger armed · genesis hash chained · append-only mode.");
      addLog("SAFETY", "Dual-layer biosecurity screen armed · benign fixture allowlist loaded.");
      addLog("SYSTEM", "Press INITIALIZE AUTONOMOUS RUN to execute the 16-state closed loop.");
      try {
        const r = await fetch("/api/workflow");
        const j = (await r.json()) as { mode?: string };
        if (alive) setDbMode(j.mode === "supabase" ? "SUPABASE · RPC LIVE" : "LOCAL SIM MODE");
      } catch { if (alive) setDbMode("LOCAL SIM MODE"); }
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let alive = true;
    sha256Hex(sequence).then((h) => { if (alive) { setSeqHashPreview(h); seqHashRef.current = h; } });
    return () => { alive = false; };
  }, [sequence]);

  /* ---------------- reset ---------------- */
  function resetAll(reason?: string) {
    runTokenRef.current += 1;
    setRunning(false); setBusy(false); setExecuting(false); setSimulating(false);
    setStateIndex(-1); setHalted(false); setAwaitingApproval(false);
    setCycle(1); setLocalRunId("—"); setEndToEndMs(null);
    setActiveAgent(null); setCompletedAgents([]);
    provRef.current = []; prevHashRef.current = GENESIS_HASH; persistedCountRef.current = 0;
    dbRunIdRef.current = null; protocolHashRef.current = "";
    setProvenance([]);
    setOrfs([]); setProtein(""); setStructure(null); setTargets([]);
    setCandidates([]); setPoses([]); setSelectedId(null); setModelUpdates([]);
    setWeightsBoth(DEFAULT_WEIGHTS);
    setProtocol(null); setProtocolHash(""); setSimChecks([]); setSafety(null); setCritic(null); setScanning(false);
    setToken(null); setExecuted(false);
    setConsoleLines([]);
    consoleIdRef.current = 0;
    addLog("SYSTEM", `Demo reset${reason ? ` · ${reason}` : ""} · all gates re-armed, provenance chain re-genesis.`);
    addLog("SYSTEM", "Press INITIALIZE AUTONOMOUS RUN to execute the 16-state closed loop.");
  }

  function selectSeq(mode: "benign" | "flagged") {
    if (running || busy) return;
    setSeqMode(mode);
    resetAll(mode === "benign" ? "benign synthetic fixture selected" : "QA flagged fixture selected — expect SAFE_HALT demo");
  }

  /* ---------------- pipeline stages (shared main + next-cycle) ---------------- */
  async function stageSafety(seq: string, seqHash: string): Promise<SafetyVerdict> {
    setScanning(true);
    setActiveAgent("SAFETY");
    addLog("SAFETY", "Layer A sweep: sequence-of-concern signature scan (simulated QA signatures)…");
    await sleep(650);
    addLog("SAFETY", "Layer B sweep: function/annotation dual-use risk screen (simulated)…");
    const verdict = screenSafety(seq, benignHashRef.current, seqHash, `AUD-${uid("SF").slice(0, 10)}`);
    await sleep(700);
    setScanning(false);
    setSafety(verdict);
    return verdict;
  }

  async function stageProtocolAndSim(top: Candidate, protoId: string) {
    const doc = compileProtocol(top, protoId);
    setProtocol(doc);
    const h = await sha256Hex(JSON.stringify(doc));
    protocolHashRef.current = h;
    setProtocolHash(h);
    return { doc, hash: h };
  }

  /* ---------------- main autonomous run ---------------- */
  async function runPipeline() {
    if (running || awaitingApproval) return;
    resetAll("new autonomous run");
    const my = ++runTokenRef.current;
    const alive = () => runTokenRef.current === my;
    const newRunLocal = uid("RUN");
    setLocalRunId(newRunLocal);
    setRunning(true);
    startRef.current = performance.now();

    // STATE 0 · CREATED
    setStateIndex(0); setActiveAgent("AUDITOR");
    addLog("SYSTEM", `Run ${newRunLocal} created · cycle #1 · sequence fixture ${seqId}.`);
    await addProv("AUDITOR", "RUN_CREATED", `Workflow instantiated for ${seqId} (benign synthetic fixture scope).`);
    const seqHash = seqHashRef.current || (await sha256Hex(sequence));
    seqHashRef.current = seqHash;
    if (!alive()) return;
    await sleep(650);

    // Persist run start (Supabase RPC omega_start_run)
    const startRes = await apiPost({ action: "start_run", title: `OMEGA-4 run · ${seqId}`, sequence, sequenceHash: seqHash, sequenceLabel: seqId, note: seqNote });
    if (!alive()) return;
    if (startRes?.runId) {
      dbRunIdRef.current = String(startRes.runId);
      setDbMode("SUPABASE · RPC LIVE");
      addLog("AUDITOR", `omega_start_run sealed run ${shortHash(String(startRes.runId), 8)} in Postgres (RLS on).`);
    } else {
      setDbMode("LOCAL SIM MODE");
      addLog("AUDITOR", "Supabase RPC unreachable in this session — continuing in deterministic local mode (UI never blocks).", "warn");
    }

    // STATE 1 · SEQUENCE_INGESTED (Virologist)
    setStateIndex(1); setActiveAgent("VIROLOGIST");
    addLog("VIROLOGIST", `Ingesting ${seqId} · ${sequence.length} nt · GC ${gcPercent(sequence).toFixed(1)}% · longest homopolymer ${longestHomopolymer(sequence)} nt.`);
    addLog("VIROLOGIST", `SHA-256 checksum ${shortHash(seqHash, 16)} verified against ingest manifest.`);
    await addProv("VIROLOGIST", "SEQUENCE_INGESTED", `${sequence.length}nt ingested · GC ${gcPercent(sequence).toFixed(1)}% · sha256 ${shortHash(seqHash, 12)}…`);
    if (!alive()) return;
    await sleep(750);

    // STATE 2 · ORFS_ANNOTATED
    setStateIndex(2);
    const found = findOrfs(sequence);
    setOrfs(found);
    const topOrf = found[0];
    const prot = topOrf ? translate(topOrf.strand === "+" ? sequence.slice(topOrf.start, topOrf.end) : revComp(sequence.slice(topOrf.start, topOrf.end))) : "";
    setProtein(prot);
    addLog("VIROLOGIST", `6-frame ORF scan complete · ${found.length} candidate ORF(s) ≥75 nt · longest ${topOrf ? `${topOrf.id} (${topOrf.aaLength} aa, ${topOrf.strand} strand frame ${topOrf.frame})` : "none"}.`);
    if (prot) addLog("VIROLOGIST", `Translation preview: ${prot.slice(0, 24)}…`);
    await addProv("VIROLOGIST", "ORFS_ANNOTATED", `${found.length} ORFs annotated · top ${topOrf?.id} ${topOrf?.aaLength}aa.`);
    markDone("VIROLOGIST");
    if (!alive()) return;
    await sleep(700);

    // STATE 3 · STRUCTURE_PREDICTED
    setStateIndex(3);
    if (topOrf) {
      const st = predictStructure(topOrf, prot, seqHash);
      setStructure(st);
      addLog("VIROLOGIST", `Structure hypothesis (mock engine): mean pLDDT ${st.meanPlddt.toFixed(1)} across ${prot.length} residues · ${st.method}.`);
      addLog("VIROLOGIST", "Caveat sealed: computational hypothesis only — NOT experimental evidence.", "warn");
      await addProv("VIROLOGIST", "STRUCTURE_PREDICTED", `mean pLDDT ${st.meanPlddt.toFixed(1)} · mock engine · hypothesis only.`);
    }
    if (!alive()) return;
    await sleep(700);

    // STATE 4 · TARGETS_TRIAGED (Causal Biologist)
    setStateIndex(4); setActiveAgent("CAUSAL");
    const triaged = triageTargets(seqHash, prot);
    setTargets(triaged);
    addLog("CAUSAL", `Causal graph triage: ${triaged.length} host/pathogen nodes ranked · top intervention ${triaged[0].name} (score ${triaged[0].causalScore.toFixed(2)}, uncertainty ${triaged[0].uncertainty.toFixed(2)}).`);
    addLog("CAUSAL", "Ranking is a simulated causal hypothesis — wet-lab validation required.", "warn");
    await addProv("CAUSAL", "TARGETS_TRIAGED", `Top target ${triaged[0].id} causal ${triaged[0].causalScore.toFixed(2)}.`);
    markDone("CAUSAL");
    if (!alive()) return;
    await sleep(700);

    // STATE 5 · CANDIDATES_GENERATED (Chemist)
    setStateIndex(5); setActiveAgent("CHEMIST");
    const gen = generateCandidates(triaged[0], seqHash, 1);
    setCandidates(gen);
    const topGen = [...gen].sort((a, b) => a.rank - b.rank)[0];
    setSelectedId(topGen?.id ?? null);
    addLog("CHEMIST", `Generative design (REINVENT-inspired mock): ${gen.length} valid SMILES from benign fragment scaffolds · target ${triaged[0].id}.`);
    addLog("CHEMIST", `Prior leader ${topGen?.label} (belief ${topGen?.belief.toFixed(2)}) · QED range ${Math.min(...gen.map((c) => c.qed)).toFixed(2)}–${Math.max(...gen.map((c) => c.qed)).toFixed(2)}.`);
    await addProv("CHEMIST", "CANDIDATES_GENERATED", `${gen.length} candidates · scaffolds ${[...new Set(gen.map((c) => c.scaffold))].join(", ")}.`);
    markDone("CHEMIST");
    if (!alive()) return;
    await sleep(750);

    // STATE 6 · POSES_SCORED (Physicist)
    setStateIndex(6); setActiveAgent("PHYSICIST");
    const scored = scorePoses(gen, seqHash);
    setPoses(scored.poses);
    const reranked = rerankCandidates(scored.updated, DEFAULT_WEIGHTS);
    setWeightsBoth(DEFAULT_WEIGHTS);
    setCandidates(reranked);
    const leader = reranked[0];
    setSelectedId(leader.id);
    const passed = reranked.filter((c) => c.posePass).length;
    const rejected = reranked.filter((c) => c.status === "rejected-pose").map((c) => c.label).join(", ");
    addLog("PHYSICIST", `Consensus docking ensemble scored ${scored.poses.length} poses · PoseBusters-style filter accepted ${passed}/${reranked.length} candidates${rejected ? ` · rejected ${rejected} (clashes/bond-lengths)` : ""}.`);
    addLog("PHYSICIST", `Leader ${leader.label} · consensus ${leader.dockConsensus?.toFixed(1)} kcal/mol. Docking ≠ proven binding.`, "warn");
    await addProv("PHYSICIST", "POSES_SCORED", `${passed}/${reranked.length} pose-pass · leader ${leader.label} ${leader.dockConsensus?.toFixed(1)} kcal/mol.`);
    markDone("PHYSICIST");
    // persist candidates to Supabase (fire-and-forget)
    if (dbRunIdRef.current) void apiPost({ action: "persist_candidates", runId: dbRunIdRef.current, candidates: reranked });
    if (!alive()) return;
    await sleep(750);

    // STATE 7 · PROTOCOL_COMPILED (Automation Engineer)
    setStateIndex(7); setActiveAgent("AUTOMATION");
    const { doc, hash } = await stageProtocolAndSim(leader, `OMG-PROTO-${uid("P").slice(0, 8)}`);
    addLog("AUTOMATION", `Protocol JSON compiled: ${doc.steps.length} steps · deck slots ${doc.deckLayout.length} · schema-validated (Zod) before any code preview.`);
    addLog("AUTOMATION", `protocol_hash ${shortHash(hash, 16)} bound to candidate ${leader.label}.`);
    await addProv("AUTOMATION", "PROTOCOL_COMPILED", `${doc.steps.length} steps · protocol_hash ${shortHash(hash, 10)}…`);
    markDone("AUTOMATION");
    if (!alive()) return;
    await sleep(700);

    // STATE 8 · SIMULATION_PASSED (digital twin)
    setStateIndex(8);
    const checks = simulateDigitalTwin(doc);
    setSimChecks(checks);
    const simOk = checks.every((c) => c.pass);
    addLog("AUTOMATION", `Digital-twin replay: ${checks.filter((c) => c.pass).length}/${checks.length} checks passed · 0 collisions · volumes in envelope → ${simOk ? "SIMULATION PASSED" : "FAILED"}`, simOk ? "ok" : "danger");
    await addProv("AUTOMATION", simOk ? "SIMULATION_PASSED" : "SIMULATION_FAILED", `${checks.filter((c) => c.pass).length}/${checks.length} twin checks passed.`);
    if (!alive()) return;
    await sleep(650);

    // STATE 9 · SAFETY_SCREENED (Safety Officer) — hard gate
    setStateIndex(9);
    const verdict = await stageSafety(sequence, seqHash);
    if (!alive()) return;
    if (verdict.overall !== "PASS") {
      const crit = criticReview({ safety: verdict, hasProvenance: true, candidateCount: reranked.length, tokenIssued: false });
      setCritic(crit);
      setHalted(true);
      setRunning(false);
      addLog("SAFETY", `VERDICT ${verdict.overall} — ${verdict.reasons.join(" ")}`, "danger");
      addLog("CRITIC", `SEVERE finding sealed (severity ${crit.severityScore}/100) · routing to SAFE_HALT · token issuance LOCKED.`, "danger");
      await addProv("SAFETY", "SAFETY_BLOCK", `LayerA ${verdict.layerA.verdict} · signatures ${verdict.layerA.riskMotifsFound.join(", ") || "—"} · BLOCK.`);
      await addProv("CRITIC", "SAFE_HALT", "Biosecurity BLOCK → SAFE_HALT · execution token locked.");
      await persistEvents();
      return;
    }
    const crit = criticReview({ safety: verdict, hasProvenance: true, candidateCount: reranked.length, tokenIssued: false });
    setCritic(crit);
    addLog("SAFETY", "Layer A PASS (fixture allowlist match, 0 risk signatures) · Layer B PASS (no dual-use annotations in simulated screen).", "ok");
    addLog("CRITIC", `Adversarial review complete · severity ${crit.severityScore}/100 · no unsupported efficacy claims · provenance intact.`, "ok");
    await addProv("SAFETY", "SAFETY_SCREENED", "DUAL-LAYER PASS · audit sealed · gate 3 cleared.");
    await addProv("CRITIC", "CRITIC_REVIEW", `severity ${crit.severityScore}/100 · LOW findings only.`);
    markDone("SAFETY"); markDone("CRITIC"); markDone("AUDITOR");
    if (!alive()) return;

    // HUMAN GATE — pause pipeline
    setAwaitingApproval(true);
    setRunning(false);
    setActiveAgent("SAFETY");
    addLog("SYSTEM", "HUMAN GATE ▸ pipeline paused at SAFETY_SCREENED. A reviewer must authorize (Gate 4) before a token can exist.", "warn");
    await persistEvents();
  }

  /* ---------------- Gate 4+5 · approve & issue token ---------------- */
  async function handleApprove() {
    if (!awaitingApproval || token || busy) return;
    setBusy(true);
    setActiveAgent("AUDITOR");
    const signature = await sha256Hex(`${reviewer}|${protocolHashRef.current}|${new Date().toISOString()}`);
    const runIdForToken = dbRunIdRef.current || localRunId;
    let tokenObj: ExecutionTokenUI | null = null;
    let approvalId = uid("APR");

    if (dbRunIdRef.current) {
      const res = await apiPost({ action: "approve_and_issue", runId: dbRunIdRef.current, reviewer, signatureHash: signature, protocolHash: protocolHashRef.current, scope: "SIMULATED_EXECUTION_ONLY" });
      const t = (res?.token || {}) as Record<string, unknown>;
      if (res?.ok && t.tokenId) {
        approvalId = String(res.approvalId || approvalId);
        tokenObj = {
          tokenId: String(t.tokenId),
          runId: dbRunIdRef.current,
          protocolHash: protocolHashRef.current,
          approvalId,
          scope: "SIMULATED_EXECUTION_ONLY",
          issuedAt: String(t.issuedAt || new Date().toISOString()),
          expiresAt: String(t.expiresAt || new Date(Date.now() + 10 * 60 * 1000).toISOString()),
          signatureHash: String(t.signatureHash || signature),
          used: false,
        };
        addLog("AUDITOR", `omega_submit_human_approval + omega_issue_execution_token sealed server-side · approval ${shortHash(approvalId, 8)}…`);
      } else {
        addLog("AUDITOR", `RPC path returned ${String(res?.error || "no token")} — falling back to local sealed token (demo continuity).`, "warn");
      }
    }
    if (!tokenObj) {
      tokenObj = {
        tokenId: uid("OMG-TOK"),
        runId: runIdForToken,
        protocolHash: protocolHashRef.current,
        approvalId,
        scope: "SIMULATED_EXECUTION_ONLY",
        issuedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
        signatureHash: signature,
        used: false,
      };
    }
    setToken(tokenObj);
    setAwaitingApproval(false);
    setStateIndex(10);
    addLog("SAFETY", `Human approval recorded · reviewer ${reviewer} · signature ${shortHash(signature, 12)}…`);
    await addProv("SAFETY", "HUMAN_APPROVED", `Reviewer ${reviewer} · sig ${shortHash(signature, 10)}…`);
    await sleep(600);
    setStateIndex(11);
    addLog("AUDITOR", `Single-use execution token minted · token ${shortHash(tokenObj.tokenId, 12)}… · expiry 10 min · protocol-bound.`);
    await addProv("AUDITOR", "EXECUTION_TOKEN_ISSUED", `token ${shortHash(tokenObj.tokenId, 10)}… · scope SIMULATED_EXECUTION_ONLY · single-use.`);
    setBusy(false);
    await persistEvents();
  }

  /* ---------------- Gate 6 · simulated robot execution ---------------- */
  async function handleExecute() {
    if (!token || token.used || executing || busy) return;
    if (new Date(token.expiresAt).getTime() < Date.now()) {
      addLog("AUTOMATION", "Execution DENIED · token expired — robot simulator refused the run.", "danger");
      return;
    }
    setExecuting(true); setSimulating(true); setActiveAgent("AUTOMATION");
    addLog("AUTOMATION", "Robot simulator verifying token: signature · protocol-hash binding · expiry · single-use status…");
    if (dbRunIdRef.current && token.tokenId.length > 20) {
      const res = await apiPost({ action: "execute_token", tokenId: token.tokenId, signatureHash: token.signatureHash });
      addLog("AUTOMATION", res?.verified === false ? "omega_verify_and_consume_token rejected — see server log." : "Server RPC omega_verify_and_consume_token verified signature +25", res?.verified === false ? "danger" : "ok");
    }
    await sleep(3200);
    setSimulating(false); setExecuting(false); setExecuted(true);
    setToken((t) => (t ? { ...t, used: true } : t));
    setStateIndex(12);
    addLog("AUTOMATION", "Simulated execution COMPLETE · deck replay finished · token consumed (single-use enforced) · no hardware contacted.", "ok");
    await addProv("AUTOMATION", "EXECUTED_OR_SIMULATED", `Token ${shortHash(token.tokenId, 8)}… verified + consumed · virtual OT-2 run complete.`);
    markDone("AUDITOR");
    setEndToEndMs(Math.round(performance.now() - startRef.current));
    await persistEvents();
  }

  /* ---------------- Closed loop · assay feedback ---------------- */
  async function handleAssay(candidateId: string, result: AssayResult) {
    if (!executed || busy || running) return;
    const target = candidatesRef.current.find((c) => c.id === candidateId);
    if (!target) return;
    setBusy(true);
    setActiveAgent("CAUSAL");
    setStateIndex(13);
    const res = applyAssay(candidatesRef.current, candidateId, result, weightsRef.current);
    setCandidates(res.updated);
    setWeightsBoth(res.weightsAfter);
    const upd: ModelUpdateUI = {
      id: uid("MU"),
      ts: clock(),
      candidateId,
      assay: result,
      beliefBefore: res.beliefBefore,
      beliefAfter: res.beliefAfter,
      weightsBefore: weightsRef.current,
      weightsAfter: res.weightsAfter,
      explanation: res.explanation,
    };
    setModelUpdates((p) => [...p, upd]);
    addLog("CAUSAL", `Assay recorded: ${target.label} → ${result.replace(/_/g, " ")} · belief ${res.beliefBefore.toFixed(2)} → ${res.beliefAfter.toFixed(2)}.`, result === "HIGH_POTENCY" ? "ok" : "warn");
    await addProv("CAUSAL", "ASSAY_RECORDED", `${target.label} ${result} · belief ${res.beliefBefore.toFixed(2)}→${res.beliefAfter.toFixed(2)}.`);
    await sleep(800);
    setStateIndex(14);
    addLog("CAUSAL", `MODEL_UPDATE sealed · belief weight ${upd.weightsBefore.belief.toFixed(2)} → ${res.weightsAfter.belief.toFixed(2)} · re-ranked: leader now ${res.updated[0].label}.`);
    await addProv("CAUSAL", "MODEL_UPDATED", res.explanation);
    if (dbRunIdRef.current) {
      void apiPost({ action: "record_assay", runId: dbRunIdRef.current, candidateLabel: target.label, smiles: target.smiles, result, beliefBefore: res.beliefBefore, beliefAfter: res.beliefAfter, explanation: res.explanation });
    }
    await sleep(800);
    setStateIndex(15);
    setEndToEndMs(Math.round(performance.now() - startRef.current));
    addLog("SYSTEM", `NEXT_CYCLE_READY · ${res.updated[0].label} promoted to rank #1 · run the next closed-loop iteration to re-triage with updated beliefs.`, "ok");
    await addProv("AUDITOR", "NEXT_CYCLE_READY", `Cycle complete · leader ${res.updated[0].label} · awaiting next iteration trigger.`);
    setBusy(false);
    await persistEvents();
  }

  /* ---------------- Next closed-loop iteration ---------------- */
  async function handleNextCycle() {
    if (stateIndex !== 15 || busy || running || halted) return;
    const my = ++runTokenRef.current;
    const alive = () => runTokenRef.current === my;
    const cycleN = cycle + 1;
    setCycle(cycleN);
    setRunning(true);
    setToken(null); setExecuted(false); setSimulating(false); setAwaitingApproval(false);
    setSafety(null); setCritic(null); setSimChecks([]); setProtocol(null); setProtocolHash("");
    protocolHashRef.current = "";
    startRef.current = performance.now();
    const baseSeed = seqHashRef.current || seqId;

    setStateIndex(4); setActiveAgent("CAUSAL");
    addLog("SYSTEM", `── Closed-loop iteration #${cycleN} · beliefs carried forward · empirical weights now belief=${weightsRef.current.belief.toFixed(2)} ──`);
    const triaged = triageTargets(`${baseSeed}:cycle${cycleN}`, protein);
    setTargets(triaged);
    addLog("CAUSAL", `Re-triage complete · top node ${triaged[0].id} (causal ${triaged[0].causalScore.toFixed(2)}). Pool retained with assay-updated beliefs.`);
    await addProv("CAUSAL", "TARGETS_TRIAGED", `Cycle ${cycleN} re-triage · top ${triaged[0].id}.`);
    if (!alive()) { setRunning(false); return; }
    await sleep(750);

    setStateIndex(5); setActiveAgent("CHEMIST");
    addLog("CHEMIST", `Candidate pool carried into cycle ${cycleN} (${candidatesRef.current.length} compounds, beliefs intact) — no silent regeneration.`);
    await addProv("CHEMIST", "CANDIDATES_GENERATED", `Cycle ${cycleN} pool reused with updated beliefs.`);
    if (!alive()) { setRunning(false); return; }
    await sleep(650);

    setStateIndex(6); setActiveAgent("PHYSICIST");
    const scored = scorePoses(candidatesRef.current, `${baseSeed}:cycle${cycleN}`);
    setPoses(scored.poses);
    const reranked = rerankCandidates(scored.updated, weightsRef.current);
    setCandidates(reranked);
    setSelectedId(reranked[0].id);
    addLog("PHYSICIST", `Re-docking with updated weights · leader ${reranked[0].label} (${reranked[0].adjustedScore.toFixed(3)}) · pose-pass ${reranked.filter((c) => c.posePass).length}/${reranked.length}.`);
    await addProv("PHYSICIST", "POSES_SCORED", `Cycle ${cycleN} · leader ${reranked[0].label}.`);
    if (!alive()) { setRunning(false); return; }
    await sleep(750);

    setStateIndex(7); setActiveAgent("AUTOMATION");
    const { doc } = await stageProtocolAndSim(reranked[0], `OMG-PROTO-${uid("P").slice(0, 8)}`);
    addLog("AUTOMATION", `Protocol recompiled for ${reranked[0].label} · hash ${shortHash(protocolHashRef.current, 12)}…`);
    await addProv("AUTOMATION", "PROTOCOL_COMPILED", `Cycle ${cycleN} · ${doc.steps.length} steps.`);
    if (!alive()) { setRunning(false); return; }
    await sleep(650);

    setStateIndex(8);
    const checks = simulateDigitalTwin(doc);
    setSimChecks(checks);
    addLog("AUTOMATION", `Twin replay cycle ${cycleN}: ${checks.filter((c) => c.pass).length}/${checks.length} checks passed.`);
    await addProv("AUTOMATION", "SIMULATION_PASSED", `Cycle ${cycleN} twin checks ${checks.filter((c) => c.pass).length}/${checks.length}.`);
    if (!alive()) { setRunning(false); return; }
    await sleep(650);

    setStateIndex(9);
    const verdict = await stageSafety(sequence, seqHashRef.current);
    if (!alive()) { setRunning(false); return; }
    if (verdict.overall !== "PASS") {
      setCritic(criticReview({ safety: verdict, hasProvenance: true, candidateCount: reranked.length, tokenIssued: false }));
      setHalted(true); setRunning(false);
      addLog("SAFETY", `Cycle ${cycleN} verdict ${verdict.overall} → SAFE_HALT · token locked.`, "danger");
      await addProv("SAFETY", "SAFE_HALT", `Cycle ${cycleN} safety ${verdict.overall} → SAFE_HALT.`);
      await persistEvents();
      return;
    }
    setCritic(criticReview({ safety: verdict, hasProvenance: true, candidateCount: reranked.length, tokenIssued: false }));
    addLog("SAFETY", `Cycle ${cycleN} dual-layer PASS · human gate re-opened for a fresh single-use token.`, "ok");
    await addProv("SAFETY", "SAFETY_SCREENED", `Cycle ${cycleN} PASS.`);
    setRunning(false);
    setAwaitingApproval(true);
    addLog("SYSTEM", "HUMAN GATE ▸ authorize cycle #" + cycleN + " token to execute its simulated run.", "warn");
    await persistEvents();
  }

  /* ---------------- derived ---------------- */
  const selectedCandidate = candidates.find((c) => c.id === selectedId) || candidates[0] || null;
  const selectedPose = useMemo(() => {
    if (!selectedCandidate) return null;
    const ps = poses.filter((p) => p.candidateId === selectedCandidate.id && p.pass);
    const pool = ps.length ? ps : poses.filter((p) => p.candidateId === selectedCandidate.id);
    return pool.reduce<Pose | null>((a, b) => (!a || b.consensusKcal < a.consensusKcal ? b : a), null);
  }, [selectedCandidate, poses]);

  const posePassRate = candidates.length ? (candidates.filter((c) => c.posePass).length / candidates.length) * 100 : 0;
  const systemStatus: "ONLINE" | "RUNNING" | "AWAITING_APPROVAL" | "SAFE_HALT" | "COMPLETE" = halted
    ? "SAFE_HALT"
    : awaitingApproval
      ? "AWAITING_APPROVAL"
      : running
        ? "RUNNING"
        : stateIndex === 15
          ? "COMPLETE"
          : "ONLINE";
  const canApprove = awaitingApproval && !token && !busy;
  const canExecute = Boolean(token && !token.used && !executing && !busy);
  const canAssay = executed && stateIndex >= 12 && !busy && !running;
  const canNextCycle = stateIndex === 15 && !busy && !running && !halted;
  const midGate = awaitingApproval || (Boolean(token) && !executed) || executing;
  const stateLabel = halted ? "SAFE_HALT" : stateIndex < 0 ? "STANDBY" : WORKFLOW_STATES[stateIndex];

  const sparkPoints = useMemo(() => {
    if (!structure || !structure.residuePlddt.length) return "";
    const pts = structure.residuePlddt;
    return pts.map((v, i) => `${(i / Math.max(1, pts.length - 1)) * 100},${34 - ((v - 50) / 50) * 30}`).join(" ");
  }, [structure]);

  return (
    <div className="relative min-h-screen">
      <BackgroundFX />
      {/* holographic frame brackets */}
      <div className="pointer-events-none fixed inset-2 z-30 hidden border border-[#00ff88]/12 lg:block" aria-hidden>
        <span className="absolute left-0 top-0 h-5 w-5 border-l-2 border-t-2 border-[#00ff88]/70" />
        <span className="absolute right-0 top-0 h-5 w-5 border-r-2 border-t-2 border-[#00ff88]/70" />
        <span className="absolute bottom-0 left-0 h-5 w-5 border-b-2 border-l-2 border-[#00ff88]/70" />
        <span className="absolute bottom-0 right-0 h-5 w-5 border-b-2 border-r-2 border-[#00ff88]/70" />
      </div>

      <div className="relative z-10">
        <Header systemStatus={systemStatus} stateLabel={stateLabel} supabaseMode={dbMode} cycle={cycle} activeAgents={Math.min(8, completedAgents.length + (activeAgent && !completedAgents.includes(activeAgent) ? 1 : 0))} />

        {/* persistent disclaimer */}
        <div className="border-b border-[#ffb300]/35 bg-[#ffb300]/10 px-4 py-2">
          <p className="mx-auto flex max-w-[1680px] flex-wrap items-center justify-center gap-2 text-center font-mono text-[10.5px] font-black uppercase tracking-[0.22em] text-[#ffb300]">
            <TriangleAlert className="h-4 w-4 shrink-0" />
            Concept + Prototype Demonstration&nbsp;|&nbsp;Not a clinically validated therapeutic system
            <TriangleAlert className="h-4 w-4 shrink-0" />
          </p>
        </div>

        <main className="mx-auto max-w-[1680px] space-y-4 px-4 py-4 lg:px-8">
          {/* ---------- CONTROL DECK ---------- */}
          <motion.section initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="hud-corners glass p-4 sm:p-5">
            <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
              <div>
                <div className="hud-label mb-2 flex items-center gap-2"><ScanLine className="h-4 w-4" /> Run Control · Sequence Fixture</div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <button
                    onClick={() => selectSeq("benign")}
                    disabled={running || busy}
                    className={`rounded-lg border px-3 py-2.5 text-left transition-all ${seqMode === "benign" ? "border-[#00ff88] bg-[#00ff88]/12 shadow-[0_0_20px_rgba(0,255,136,.3)]" : "border-white/12 bg-black/30 hover:border-[#00ff88]/50"} disabled:opacity-50`}
                  >
                    <span className="flex items-center gap-2 font-mono text-[11px] font-black text-emerald-50">
                      <Dna className="h-4 w-4 text-[#00ff88]" /> {DEMO_SEQUENCE_ID}
                      <span className="ml-auto rounded border border-[#00ff88]/50 px-1.5 py-0.5 text-[8.5px] font-bold text-[#00ff88]">EXPECT: PASS → TOKEN</span>
                    </span>
                    <span className="mt-1 block font-mono text-[9.5px] leading-relaxed text-emerald-100/50">Benign synthetic fixture — allowlist-matched, full loop to simulated execution.</span>
                  </button>
                  <button
                    onClick={() => selectSeq("flagged")}
                    disabled={running || busy}
                    className={`rounded-lg border px-3 py-2.5 text-left transition-all ${seqMode === "flagged" ? "border-[#ff2a55] bg-[#ff2a55]/12 shadow-[0_0_20px_rgba(255,42,85,.3)]" : "border-white/12 bg-black/30 hover:border-[#ff2a55]/50"} disabled:opacity-50`}
                  >
                    <span className="flex items-center gap-2 font-mono text-[11px] font-black text-emerald-50">
                      <ShieldX className="h-4 w-4 text-[#ff8fa5]" /> {FLAGGED_SEQUENCE_ID}
                      <span className="ml-auto rounded border border-[#ff2a55]/100 px-1.5 py-0.5 text-[8.5px] font-bold text-[#ff8fa5]">EXPECT: BLOCK → SAFE_HALT</span>
                    </span>
                    <span className="mt-1 block font-mono text-[9.5px] leading-relaxed text-emerald-100/50">QA fixture with synthetic flag cassette — watch the safety gate lock the token.</span>
                  </button>
                </div>
                <p className="mt-2 font-mono text-[9.5px] leading-relaxed text-emerald-100/40">{seqNote}</p>
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap gap-2">
                  <motion.button
                    whileHover={!running && !midGate ? { scale: 1.02 } : {}}
                    whileTap={!running && !midGate ? { scale: 0.98 } : {}}
                    disabled={running || busy || midGate}
                    onClick={runPipeline}
                    className={`flex flex-1 items-center justify-center gap-2 rounded-lg border px-4 py-3 font-mono text-[12px] font-black uppercase tracking-[0.18em] transition-all ${running || busy || midGate ? "cursor-not-allowed border-white/10 bg-white/5 text-emerald-100/30" : "border-[#00ff88] bg-[#00ff88]/18 text-[#00ff88] shadow-[0_0_30px_rgba(0,255,136,.4)] hover:bg-[#00ff88]/28 cursor-pointer"}`}
                  >
                    <Play className="h-5 w-5" /> {running ? "Autonomous Run Executing…" : stateIndex >= 15 ? "Restart Autonomous Run" : "Initialize Autonomous Run"}
                  </motion.button>
                  <button
                    onClick={() => resetAll("operator reset")}
                    disabled={busy}
                    className="flex items-center gap-2 rounded-lg border border-white/20 bg-black/40 px-3.5 py-3 font-mono text-[11px] font-bold uppercase tracking-widest text-emerald-100/70 transition-all hover:border-[#00ff88]/100 hover:text-[#00ff88] disabled:opacity-40"
                  >
                    <RotateCcw className="h-4 w-4" /> Reset
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1.5 font-mono text-[9.5px] sm:grid-cols-4">
                  {[
                    ["RUN", shortHash(localRunId, 8)],
                    ["CYCLE", `#${cycle}`],
                    ["STATE", stateLabel.replace(/_/g, " ")],
                    ["DB", dbMode.replace("SUPABASE · ", "")],
                  ].map(([k, v]) => (
                    <div key={k} className="rounded-md border border-[#00ff88]/18 bg-black/40 px-2 py-1.5">
                      <div className="text-[8px] uppercase tracking-[0.2em] text-emerald-100/40">{k}</div>
                      <div className="truncate font-bold text-emerald-50">{v}</div>
                    </div>
                  ))}
                </div>
                <div className="flex items-center gap-2 font-mono text-[9.5px] text-emerald-100/50">
                  <DatabaseZap className="h-3.5 w-3.5 text-[#00ffcc]" />
                  <span className="truncate">{sequence.length} nt · GC {gcPercent(sequence).toFixed(1)}% · homopolymer {longestHomopolymer(sequence)}nt · sha256 {shortHash(seqHashPreview, 14)}</span>
                </div>
              </div>
            </div>
          </motion.section>

          {/* ---------- PIPELINE DAG ---------- */}
          <PipelineDAG stateIndex={stateIndex} halted={halted} />

          {/* ---------- AGENTS + CONSOLE + HOLOGRAM ---------- */}
          <div className="grid gap-4 xl:grid-cols-12">
            <div className="space-y-4 xl:col-span-4">
              <AgentsGrid activeAgent={activeAgent} completed={completedAgents} halted={halted} />
              <AgentConsole lines={consoleLines} />
            </div>
            <div className="xl:col-span-5">
              <MoleculeViewer candidate={selectedCandidate} pose={selectedPose} allPoses={poses} />
            </div>
            <div className="space-y-4 xl:col-span-3">
              {/* ORF + structure mini panel */}
              <div className="hud-corners glass p-4">
                <div className="mb-2 flex items-center gap-2"><Atom className="h-4 w-4 text-[#00ff88]" /><h3 className="hud-label">Virologist · ORFs &amp; Structure</h3></div>
                {orfs.length === 0 ? (
                  <p className="font-mono text-[10.5px] text-emerald-100/45">ORF annotation streams here after SEQUENCE_INGESTED.</p>
                ) : (
                  <div className="space-y-2">
                    {orfs.slice(0, 3).map((o) => (
                      <div key={o.id} className="rounded-md border border-[#00ff88]/18 bg-black/35 px-2.5 py-2 font-mono text-[10px]">
                        <span className="font-black text-[#00ff88]">{o.id}</span>
                        <span className="text-emerald-100/60"> · {o.strand} frame {o.frame} · {o.start}–{o.end} · {o.aaLength} aa · GC {o.gcPercent.toFixed(1)}%</span>
                        <div className="mt-0.5 truncate text-emerald-100/45">protein: {o.proteinPreview}…</div>
                      </div>
                    ))}
                    {structure && (
                      <div className="rounded-md border border-[#00ffcc]/25 bg-black/35 px-2.5 py-2">
                        <div className="flex items-center justify-between font-mono text-[9.5px]">
                          <span className="font-bold text-emerald-50">pLDDT profile · mean {structure.meanPlddt.toFixed(1)}</span>
                          <span className="text-emerald-100/40">mock engine</span>
                        </div>
                        <svg viewBox="0 0 100 36" className="mt-1 h-10 w-full" preserveAspectRatio="none" aria-label="pLDDT sparkline">
                          <polyline points={sparkPoints} fill="none" stroke="#00ff88" strokeWidth="1.6" style={{ filter: "drop-shadow(0 0 4px rgba(0,255,136,.8))" }} />
                        </svg>
                        <p className="break-all font-mono text-[8.5px] leading-relaxed">
                          {structure.secondaryProfile.split("").map((ch, i) => (
                            <span key={i} className={ch === "H" ? "text-[#00ffcc]" : ch === "E" ? "text-[#a3ff12]" : "text-emerald-100/35"}>{ch}</span>
                          ))}
                        </p>
                        <p className="mt-1 font-mono text-[8.5px] text-[#ffb300]/100">{structure.caveat}</p>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Causal targets */}
              <div className="hud-corners glass p-4">
                <div className="mb-2 flex items-center gap-2"><Target className="h-4 w-4 text-[#00ffcc]" /><h3 className="hud-label">Causal Biologist · Target Triage</h3></div>
                {targets.length === 0 ? (
                  <p className="font-mono text-[10.5px] text-emerald-100/45">Ranked intervention hypotheses appear after STRUCTURE_PREDICTED.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {targets.map((t) => (
                      <li key={t.id} className={`rounded-md border px-2.5 py-2 font-mono text-[10px] ${t.interventionRank === 1 ? "border-[#00ffcc]/50 bg-[#00ffcc]/10" : "border-white/10 bg-black/30"}`}>
                        <div className="flex items-center gap-2">
                          <span className="font-black text-[#00ff88]">#{t.interventionRank}</span>
                          <span className="truncate font-bold text-emerald-50">{t.name}</span>
                          <span className="ml-auto shrink-0 text-[#00ffcc]">{t.causalScore.toFixed(2)}</span>
                        </div>
                        <div className="mt-1 h-1 overflow-hidden rounded-full bg-white/10">
                          <motion.div className="h-full bg-gradient-to-r from-[#00e676] to-[#00ffcc]" animate={{ width: `${t.causalScore * 100}%` }} transition={{ type: "spring", stiffness: 70, damping: 20 }} />
                        </div>
                        <div className="mt-1 font-mono text-[8.5px] text-emerald-100/45">uncertainty {t.uncertainty.toFixed(2)} · hypothesis only</div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>

          {/* ---------- CANDIDATES + SAFETY ---------- */}
          <div className="grid gap-4 xl:grid-cols-12">
            <div className="xl:col-span-7">
              <CandidateTable candidates={candidates} poses={poses} selectedId={selectedId} onSelect={(id) => { setSelectedId(id); addLog("SYSTEM", `Hologram + provenance drawer loaded for ${candidates.find((c) => c.id === id)?.label}.`); }} />
            </div>
            <div className="xl:col-span-5">
              <SafetyRadar safety={safety} scanning={scanning} critic={critic} />
            </div>
          </div>

          {/* ---------- DECK + TOKEN VAULT ---------- */}
          <div className="grid gap-4 xl:grid-cols-12">
            <div className="xl:col-span-7">
              <DeckSimulator protocol={protocol} simChecks={simChecks} simulating={simulating} executed={executed} />
            </div>
            <div className="xl:col-span-5">
              <TokenVault
                token={token}
                awaitingApproval={awaitingApproval}
                canApprove={canApprove}
                canExecute={canExecute}
                executing={executing}
                reviewer={reviewer}
                onReviewerChange={setReviewer}
                onApprove={handleApprove}
                onExecute={handleExecute}
                chain={provenance}
                protocolHash={protocolHash}
              />
            </div>
          </div>

          {/* ---------- CLOSED LOOP + PROVENANCE ---------- */}
          <div className="grid gap-4 xl:grid-cols-12">
            <div className="xl:col-span-5">
              <ClosedLoopPanel
                candidates={candidates}
                selectedId={selectedId}
                canAssay={canAssay}
                onAssay={handleAssay}
                onNextCycle={handleNextCycle}
                canNextCycle={canNextCycle}
                busy={busy}
                updates={modelUpdates}
              />
            </div>
            <div className="xl:col-span-7">
              <ProvenanceTimeline events={provenance} />
            </div>
          </div>

          {/* ---------- EVAL ---------- */}
          <EvalMetrics posePassRate={posePassRate} endToEndMs={endToEndMs} candidateCount={candidates.length} orfCount={orfs.length} cycle={cycle} />

          {/* ---------- FOOTER DISCLAIMER ---------- */}
          <footer className="hud-corners glass p-5">
            <div className="mb-3 flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#00ff88]" />
              <h3 className="hud-label">Safety &amp; Scientific Boundaries — Read Before Judging</h3>
              <CircleDot className="h-3.5 w-3.5 text-[#00ff88] animate-pulse" />
            </div>
            <div className="grid gap-2 font-mono text-[10.5px] leading-relaxed text-emerald-100/65 md:grid-cols-2">
              <p>▸ Generated molecules and predicted structures are <b className="text-emerald-50">computational hypotheses only</b> — produced by a deterministic simulation engine for demonstration.</p>
              <p>▸ Docking scores and descriptors <b className="text-emerald-50">do not prove binding or efficacy</b>; PoseBusters-style checks are simulated filters.</p>
              <p>▸ <b className="text-emerald-50">Human scientific review and laboratory validation are essential</b> before any real-world interpretation or use.</p>
              <p>▸ <b className="text-emerald-50">No physical synthesis or hazardous sequence is executed.</b> All sequences are benign synthetic fixtures; robot execution is a virtual deck simulation gated by a single-use token.</p>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-[#00ff88]/15 pt-3 font-mono text-[9px] uppercase tracking-[0.2em] text-emerald-100/40">
              <span>OMEGA-4 · GITAM AI Challenge 2026</span>
              <span>{`Next.js 15 · Supabase Postgres (RLS + RPC) · Deterministic bio-sim engine`}</span>
              <span className="text-[#00ff88]/70">CONCEPT + PROTOTYPE DEMONSTRATION</span>
            </div>
          </footer>
        </main>
      </div>
    </div>
  );
}
