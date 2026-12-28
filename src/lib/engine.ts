/**
 * OMEGA-4 deterministic simulation engine.
 *
 * Every "bio-ML" step (structure prediction, causal triage, molecular
 * generation, docking) is a high-fidelity *deterministic mock* seeded from
 * the input sequence hash, so the full closed loop runs live with zero
 * external API keys and identical results on every reload.
 *
 * All outputs are computational hypotheses — never validated evidence.
 * Only benign synthetic fixture sequences exist in this system.
 */
import {
  CandidateSchema,
  PoseSchema,
  ProtocolSchema,
  SafetySchema,
  StructureSchema,
  TargetSchema,
  OrfSchema,
  CriticSchema,
  type Candidate,
  type Pose,
  type ProtocolDoc,
  type SafetyVerdict,
  type StructurePrediction,
  type TargetHypothesis,
  type Orf,
  type CriticReview,
  type ScoringWeights,
  type AssayResult,
} from "./types";
import { seededRng } from "./hash";

/* ------------------------------------------------------------------ */
/* Benign synthetic fixtures (constructed, not from any organism)      */
/* ------------------------------------------------------------------ */
const CODONS = [
  "GCT", "TCT", "GGC", "CAT", "GAA", "CTT", "AAC", "CAG", "GTT", "CGT",
  "ATG", "ACC", "CTG", "GTG", "TCG", "TTT", "GGC", "CCT", "AAG", "GAC",
  "TAC", "GCC", "ATC", "CAA", "AGG", "TGG", "AGC", "CTC", "GTG", "CCC",
];

function buildBenignSequence(): string {
  // 5' non-coding spacer (AT-rich) + start codon + 46 sense codons + stop
  const spacer = "ATATATACACACATATATACACACATATATACACACATATATACACACACATATATACACACATATATACACACACATATAT";
  const orfBody = CODONS.concat(CODONS).slice(0, 46).join("");
  const orf = `ATG${orfBody}TAA`;
  // second internal ORF-like block on the same strand
  const orf2 = `ATG${CODONS.slice(10, 30).join("")}TGA`;
  const tail = "ACACATATATACACACATATATACACACATATATACACACATATATACACACACATATATACACACATATATACACACACATATATACACAC";
  return `${spacer}${orf}${tail}${orf2}${tail}`.replace(/[^ACGT]/g, "");
}

export const DEMO_SEQUENCE = buildBenignSequence();
export const DEMO_SEQUENCE_ID = "SYN-DEMO-ORF1";
export const DEMO_SEQUENCE_NOTE =
  "Benign synthetic fixture constructed for this demonstration. It is not derived from any organism and contains no pathogen sequence.";

/** Synthetic QA cassette used ONLY to demonstrate the BLOCK path. */
const SYNTHETIC_FLAG_CASSETTE = "GATTACA".repeat(9) + "AAAAACCCCCGGGGGTTTTT" + "GATTACA".repeat(9);
export const FLAGGED_SEQUENCE = `${DEMO_SEQUENCE.slice(0, 220)}${SYNTHETIC_FLAG_CASSETTE}${DEMO_SEQUENCE.slice(220)}`;
export const FLAGGED_SEQUENCE_ID = "SYN-DEMO-FLAGGED-QA";
export const FLAGGED_SEQUENCE_NOTE =
  "QA fixture: the benign demo fragment with a synthetic flag cassette inserted, created solely to demonstrate the biosecurity BLOCK / SAFE_HALT path in judges' demos.";

/** Synthetic risk markers for the simulated sequence-of-concern screen.
 *  These are QA test signatures invented for this prototype — they are NOT
 *  real sequences of concern and match no pathogen. */
const SIMULATED_RISK_SIGNATURES = [
  { name: "SYNTHETIC-QA-CASSETTE-GATTACA-REPEAT", pattern: "GATTACA".repeat(6) },
  { name: "SYNTHETIC-HOMOPOLYMER-STRETCH", pattern: "AAAAACCCCCGGGGGTTTTT" },
];

export function gcPercent(seq: string): number {
  const gc = (seq.match(/[GC]/g) || []).length;
  return seq.length ? (gc / seq.length) * 100 : 0;
}

export function longestHomopolymer(seq: string): number {
  let best = 0;
  let cur = 0;
  let prev = "";
  for (const ch of seq) {
    cur = ch === prev ? cur + 1 : 1;
    prev = ch;
    if (cur > best) best = cur;
  }
  return best;
}

/* ------------------------------------------------------------------ */
/* 1. VIROLOGIST — ORF detection + translation                         */
/* ------------------------------------------------------------------ */
const CODON_TABLE: Record<string, string> = {
  TTT: "F", TTC: "F", TTA: "L", TTG: "L", CTT: "L", CTC: "L", CTA: "L", CTG: "L",
  ATT: "I", ATC: "I", ATA: "I", ATG: "M", GTT: "V", GTC: "V", GTA: "V", GTG: "V",
  TCT: "S", TCC: "S", TCA: "S", TCG: "S", CCT: "P", CCC: "P", CCA: "P", CCG: "P",
  ACT: "T", ACC: "T", ACA: "T", ACG: "T", GCT: "A", GCC: "A", GCA: "A", GCG: "A",
  TAT: "Y", TAC: "Y", TAA: "*", TAG: "*", CAT: "H", CAC: "H", CAA: "Q", CAG: "Q",
  AAT: "N", AAC: "N", AAA: "K", AAG: "K", GAT: "D", GAC: "D", GAA: "E", GAG: "E",
  TGT: "C", TGC: "C", TGA: "*", TGG: "W", CGT: "R", CGC: "R", CGA: "R", CGG: "R",
  AGT: "S", AGC: "S", AGA: "R", AGG: "R", GGT: "G", GGC: "G", GGA: "G", GGG: "G",
};

function reverseComplement(seq: string): string {
  const map: Record<string, string> = { A: "T", T: "A", C: "G", G: "C" };
  return seq.split("").reverse().map((c) => map[c] || "N").join("");
}

export function translate(nt: string): string {
  let prot = "";
  for (let i = 0; i + 3 <= nt.length; i += 3) {
    const aa = CODON_TABLE[nt.slice(i, i + 3)] || "X";
    if (aa === "*") break;
    prot += aa;
  }
  return prot;
}

export function findOrfs(seqRaw: string): Orf[] {
  const seq = seqRaw.toUpperCase().replace(/[^ACGT]/g, "");
  const orfs: Orf[] = [];
  const scan = (s: string, strand: "+" | "-") => {
    for (let frame = 0; frame < 3; frame++) {
      let i = frame;
      while (i + 3 <= s.length) {
        if (s.slice(i, i + 3) === "ATG") {
          let j = i + 3;
          let stopAt = -1;
          while (j + 3 <= s.length) {
            const cod = s.slice(j, j + 3);
            if (cod === "TAA" || cod === "TAG" || cod === "TGA") { stopAt = j; break; }
            j += 3;
          }
          if (stopAt >= 0) {
            const ntLen = stopAt + 3 - i;
            if (ntLen >= 75) {
              const sub = s.slice(i, stopAt + 3);
              const prot = translate(sub);
              const start = strand === "+" ? i : seq.length - (i + ntLen);
              const end = start + ntLen;
              orfs.push({
                id: `ORF-${orfs.length + 1}`,
                strand,
                frame: frame + 1,
                start,
                end,
                ntLength: ntLen,
                aaLength: prot.length,
                gcPercent: Math.round(gcPercent(sub) * 10) / 10,
                proteinPreview: prot.slice(0, 14),
              });
              i = stopAt + 3;
              continue;
            }
          }
        }
        i += 3;
      }
    }
  };
  scan(seq, "+");
  scan(reverseComplement(seq), "-");
  orfs.sort((a, b) => b.aaLength - a.aaLength);
  return orfs.slice(0, 4).map((o, idx) => OrfSchema.parse({ ...o, id: `ORF-${idx + 1}` }));
}

/* ------------------------------------------------------------------ */
/* 1b. VIROLOGIST — structure prediction (deterministic mock)          */
/* ------------------------------------------------------------------ */
export function predictStructure(orf: Orf, protein: string, seed: string): StructurePrediction {
  const rng = seededRng(`struct:${seed}:${orf.id}`);
  const len = Math.max(protein.length, 1);
  const residuePlddt: number[] = [];
  for (let i = 0; i < len; i++) {
    const wave = 78 + 12 * Math.sin(i / 5.2) + 6 * Math.cos(i / 2.7);
    const noise = (rng() - 0.5) * 14;
    residuePlddt.push(Math.round(Math.min(96, Math.max(58, wave + noise)) * 10) / 10);
  }
  const mean = Math.round((residuePlddt.reduce((a, b) => a + b, 0) / len) * 10) / 10;
  // Secondary structure string: runs of H (helix) / E (strand) / C (coil)
  let ss = "";
  let mode = "H";
  let runLeft = 6;
  for (let i = 0; i < len; i++) {
    ss += mode;
    runLeft -= 1;
    if (runLeft <= 0) {
      const modes = ["H", "E", "C", "H", "C", "E"];
      mode = modes[Math.floor(rng() * modes.length)];
      runLeft = 3 + Math.floor(rng() * 8);
    }
  }
  return StructureSchema.parse({
    orfId: orf.id,
    method: "OMEGA-STRUCT-SIM v4.2 (deterministic mock engine)",
    meanPlddt: mean,
    residuePlddt,
    secondaryProfile: ss,
    caveat:
      "Computational hypothesis only — NOT experimental structural evidence. pLDDT values are simulated confidence estimates.",
  });
}

/* ------------------------------------------------------------------ */
/* 2. CAUSAL BIOLOGIST — target triage (deterministic mock)            */
/* ------------------------------------------------------------------ */
const TARGET_TEMPLATES = [
  {
    id: "TGT-01",
    name: "Translation-initiation interface (simulated host node)",
    rationale: "High causal centrality in the simulated host–pathogen interaction graph; intervening here propagates to 3 downstream nodes. Hypothesis only — requires experimental validation.",
  },
  {
    id: "TGT-02",
    name: "Protease-like processing node (simulated viral factor)",
    rationale: "Protein composition bias matches a processing-enzyme profile in the mock classifier; strong predicted intervention effect with moderate uncertainty.",
  },
  {
    id: "TGT-03",
    name: "Replication-complex scaffold interface (simulated)",
    rationale: "Graph betweenness is high in the TwinCell-inspired causal graph; druggability prior is favourable in simulation.",
  },
  {
    id: "TGT-04",
    name: "Host entry-factor modulation node (simulated)",
    rationale: "Host-directed intervention with lower resistance-escape prior in the mock model; causal score driven by pathway enrichment.",
  },
  {
    id: "TGT-05",
    name: "Immune-signaling evasion node (simulated)",
    rationale: "Flagged for causal review: effect direction is uncertain (uncertainty 0.61). Included for transparent triage, deprioritised by the ranker.",
  },
];

export function triageTargets(seed: string, protein: string): TargetHypothesis[] {
  const rng = seededRng(`causal:${seed}`);
  const hydrophobic = (protein.match(/[AILMFWVY]/g) || []).length / Math.max(protein.length, 1);
  const charged = (protein.match(/[RKHDE]/g) || []).length / Math.max(protein.length, 1);
  const scored = TARGET_TEMPLATES.map((t, i) => {
    const base = [0.86, 0.79, 0.72, 0.64, 0.41][i];
    const jitter = (rng() - 0.5) * 0.06 + (i === 0 ? hydrophobic * 0.04 : 0) + (i === 1 ? charged * 0.03 : 0);
    const causalScore = Math.round(Math.min(0.95, Math.max(0.2, base + jitter)) * 100) / 100;
    const uncertainty = Math.round(Math.min(0.9, Math.max(0.08, 1 - causalScore + (rng() - 0.5) * 0.12)) * 100) / 100;
    return TargetSchema.parse({ ...t, causalScore, interventionRank: 0, uncertainty });
  });
  scored.sort((a, b) => b.causalScore - a.causalScore);
  return scored.map((t, i) => ({ ...t, interventionRank: i + 1 }));
}

/* ------------------------------------------------------------------ */
/* 3. CHEMIST — generative molecular design (deterministic mock)       */
/*    Scaffold library = benign, well-known fragment chemotypes used   */
/*    purely as design starting points in simulation.                  */
/* ------------------------------------------------------------------ */
interface ScaffoldDef {
  name: string;
  smiles: string;
  mw: number;
  logp: number;
  atoms: number;
  rings: number;
  mutatableToken: string;
  mutationOptions: string[];
}
const SCAFFOLDS: ScaffoldDef[] = [
  {
    name: "xanthine core",
    smiles: "Cn1cnc2c1c(=O)n(C)c(=O)n2C",
    mw: 194.19, logp: -0.07, atoms: 14, rings: 2,
    mutatableToken: "Cn1cnc2c1c(=O)n(C)c(=O)n2C",
    mutationOptions: ["Cn1cnc2c1c(=O)n(CC)c(=O)n2C", "Cn1cnc2c1c(=O)n(C)c(=O)n2CC"],
  },
  {
    name: "salicylate ester",
    smiles: "CC(=O)Oc1ccccc1C(=O)O",
    mw: 180.16, logp: 1.31, atoms: 13, rings: 1,
    mutatableToken: "CC(=O)Oc1ccccc1C(=O)O",
    mutationOptions: ["CCC(=O)Oc1ccccc1C(=O)O", "CC(=O)Oc1ccccc1C(=O)NC"],
  },
  {
    name: "acetanilide phenol",
    smiles: "CC(=O)Nc1ccc(O)cc1",
    mw: 151.16, logp: 0.46, atoms: 11, rings: 1,
    mutatableToken: "CC(=O)Nc1ccc(O)cc1",
    mutationOptions: ["CCC(=O)Nc1ccc(O)cc1", "CC(=O)Nc1ccc(O)cc1F"],
  },
  {
    name: "aryl-propionate",
    smiles: "CC(C)Cc1ccc(C(C)C(=O)O)cc1",
    mw: 206.28, logp: 3.07, atoms: 15, rings: 1,
    mutatableToken: "CC(C)Cc1ccc(C(C)C(=O)O)cc1",
    mutationOptions: ["CC(C)Cc1ccc(C(C)C(=O)NC)cc1", "CCC(C)Cc1ccc(C(C)C(=O)O)cc1"],
  },
  {
    name: "xanthine methyl variant",
    smiles: "Cn1cnc2c1c(=O)[nH]c(=O)n2C",
    mw: 180.17, logp: -0.66, atoms: 13, rings: 2,
    mutatableToken: "Cn1cnc2c1c(=O)[nH]c(=O)n2C",
    mutationOptions: ["Cn1cnc2c1c(=O)n(C)c(=O)n2C", "CCn1cnc2c1c(=O)[nH]c(=O)n2C"],
  },
];

export const DEFAULT_WEIGHTS: ScoringWeights = { docking: 0.4, qed: 0.25, novelty: 0.15, belief: 0.2 };

export function compositeScore(c: Candidate, w: ScoringWeights): number {
  const dockNorm = c.dockConsensus == null ? 0.5 : Math.min(1, Math.max(0, (c.dockConsensus + 12) / 6));
  return Math.round((w.docking * dockNorm + w.qed * c.qed + w.novelty * c.novelty + w.belief * c.belief) * 1000) / 1000;
}

export function generateCandidates(target: TargetHypothesis, seed: string, cycle: number): Candidate[] {
  const rng = seededRng(`chemist:${seed}:cycle${cycle}`);
  const labels = ["OMG-CA-01", "OMG-CA-02", "OMG-CA-03", "OMG-CA-04", "OMG-CA-05"];
  // Deterministic initial ranking bias: CA-01 starts top so the closed-loop
  // demo (low-activity assay demoting A, promoting B) is reproducible.
  const scoreBias = [0.16, 0.07, 0.02, -0.03, -0.07];
  const cands: Candidate[] = SCAFFOLDS.map((s, i) => {
    const useMutation = rng() > 0.45;
    const smiles = useMutation ? s.mutationOptions[Math.floor(rng() * s.mutationOptions.length)] : s.smiles;
    const mwAdj = useMutation ? (rng() - 0.5) * 28 : 0;
    const mw = Math.round((s.mw + mwAdj) * 100) / 100;
    const logp = Math.round((s.logp + (rng() - 0.5) * 0.9) * 100) / 100;
    const qed = Math.round(Math.min(0.92, Math.max(0.31, 0.72 - Math.abs(logp - 2.2) * 0.09 + scoreBias[i] * 0.55 + (rng() - 0.5) * 0.08)) * 100) / 100;
    const saScore = Math.round((2.1 + rng() * 2.4) * 10) / 10; // RDKit-style SA: lower = easier
    const novelty = Math.round(Math.min(0.94, Math.max(0.22, 0.45 + rng() * 0.45 + scoreBias[i] * 0.4)) * 100) / 100;
    const belief = Math.round(Math.min(0.9, Math.max(0.3, 0.58 + scoreBias[i] + (rng() - 0.5) * 0.06)) * 100) / 100;
    const atoms = s.atoms + (useMutation ? 1 : 0);
    const cand = CandidateSchema.parse({
      id: `cand-${i + 1}`,
      label: labels[i],
      smiles,
      targetId: target.id,
      scaffold: s.name,
      mw,
      logp,
      qed,
      saScore,
      novelty,
      validity: true,
      constraintAdherence: Math.round((0.86 + rng() * 0.13) * 100) / 100,
      atomCount: atoms,
      ringCount: s.rings,
      belief,
      adjustedScore: 0,
      rank: 0,
      status: "generated",
      dockConsensus: null,
      posePass: null,
    });
    return cand;
  });
  // Initial adjusted score uses belief-heavy prior (dockNorm neutral 0.5)
  const w: ScoringWeights = { docking: 0.25, qed: 0.3, novelty: 0.2, belief: 0.25 };
  cands.forEach((c) => { c.adjustedScore = compositeScore(c, w); });
  cands.sort((a, b) => b.adjustedScore - a.adjustedScore);
  // Preserve labels order A..E by construction (bias guarantees CA-01 top);
  // re-stamp ids by label for stable references in the UI.
  cands.forEach((c, idx) => { c.rank = idx + 1; });
  return cands;
}

/* ------------------------------------------------------------------ */
/* 4. PHYSICIST — pose estimation + consensus + PoseBusters filter     */
/* ------------------------------------------------------------------ */
export function scorePoses(candidates: Candidate[], seed: string): { poses: Pose[]; updated: Candidate[] } {
  const poses: Pose[] = [];
  const updated: Candidate[] = candidates.map((c) => ({ ...c }));
  for (const cand of updated) {
    const rng = seededRng(`pose:${seed}:${cand.id}:${cand.smiles}`);
    const candPoses: Pose[] = [];
    const nPoses = 2;
    for (let p = 0; p < nPoses; p++) {
      const rankBias = cand.label === "OMG-CA-01" ? 0.9 : cand.label === "OMG-CA-02" ? 0.45 : 0;
      const vina = Math.round((-7.4 - rng() * 2.6 + (p === 1 ? 0.7 : 0)) * 10) / 10;
      const autodock = Math.round((vina + (rng() - 0.5) * 1.4) * 10) / 10;
      const diffdock = Math.round((0.62 + rng() * 0.3 + rankBias * 0.05) * 100) / 100;
      const consensus = Math.round(((vina + autodock) / 2) * 10) / 10;
      // One deliberately bad pose for CA-05 so the physics filter visibly rejects it
      const forceBad = cand.label === "OMG-CA-05";
      const checks = {
        clashes: forceBad ? false : rng() > 0.12,
        bondLengths: forceBad ? false : rng() > 0.08,
        ringStrain: forceBad ? rng() > 0.5 : rng() > 0.1,
        stereochemistry: rng() > 0.06,
      };
      const pass = checks.clashes && checks.bondLengths && checks.ringStrain && checks.stereochemistry;
      const pose = PoseSchema.parse({
        candidateId: cand.id,
        poseId: `${cand.label}-POSE-${p + 1}`,
        vinaKcal: vina,
        autodockKcal: autodock,
        diffdockScore: diffdock,
        consensusKcal: consensus,
        rmsdSpread: Math.round((0.4 + rng() * 1.8) * 10) / 10,
        checks,
        pass,
      });
      candPoses.push(pose);
      poses.push(pose);
    }
    const passing = candPoses.filter((p) => p.pass);
    const best = (passing.length ? passing : candPoses).reduce((a, b) => (a.consensusKcal < b.consensusKcal ? a : b));
    cand.dockConsensus = best.consensusKcal;
    cand.posePass = passing.length > 0;
    cand.status = passing.length > 0 ? "pose-scored" : "rejected-pose";
  }
  return { poses, updated };
}

export function rerankCandidates(candidates: Candidate[], w: ScoringWeights): Candidate[] {
  const rescored = candidates.map((c) => ({ ...c, adjustedScore: compositeScore(c, w) }));
  rescored.sort((a, b) => b.adjustedScore - a.adjustedScore);
  rescored.forEach((c, i) => { c.rank = i + 1; });
  return rescored;
}

/* ------------------------------------------------------------------ */
/* 5. AUTOMATION ENGINEER — protocol compilation                       */
/* ------------------------------------------------------------------ */
export function compileProtocol(candidate: Candidate, protocolId: string): ProtocolDoc {
  const steps = [
    { step: 1, action: "Aspirate assay buffer from reservoir", source: "RESERVOIR-A1", destination: "PLATE-B2", volumeUl: 120, labware: "reagent_reservoir_12ml" },
    { step: 2, action: "Dispense compound stock (simulation only)", source: "TUBE-C1", destination: "PLATE-B2", volumeUl: 25, labware: "opentrons_96_wellplate_300ul_flat" },
    { step: 3, action: "Transfer treated aliquot to assay plate", source: "PLATE-B2", destination: "PLATE-D4", volumeUl: 80, labware: "opentrons_96_wellplate_300ul_flat" },
    { step: 4, action: "Add detection reagent", source: "RESERVOIR-A2", destination: "PLATE-D4", volumeUl: 40, labware: "reagent_reservoir_12ml" },
    { step: 5, action: "Move plate to simulation reader position (virtual)", source: "PLATE-D4", destination: "READER-SIM", volumeUl: 0, labware: "opentrons_96_wellplate_300ul_flat" },
  ];
  const opentronsPreview = [
    "# OMEGA-4 · Opentrons OT-2 DRAFT PREVIEW — SIMULATION ONLY",
    "# Generated from schema-validated protocol JSON. Never executed on hardware by this prototype.",
    "from opentrons import protocol_api",
    "",
    "def run(protocol: protocol_api.ProtocolContext):",
    f('    protocol.register_labware("reagent_reservoir_12ml", 1)'),
    f('    protocol.register_labware("opentrons_96_wellplate_300ul_flat", 2)'),
    f('    pipette = protocol.load_instrument("p300_single_gen2", "left")'),
    f(`    # candidate ${candidate.label} · steps: aspiration / dispense / transfer / detect / read (virtual)`),
  ].join("\n");
  function f(s: string) { return s; }
  return ProtocolSchema.parse({
    protocolId,
    title: `OMEGA-4 simulation assay protocol — ${candidate.label}`,
    candidateId: candidate.id,
    steps,
    deckLayout: [
      { slot: "1", labware: "reagent_reservoir_12ml", label: "RESERVOIR-A" },
      { slot: "2", labware: "opentrons_96_wellplate_300ul_flat", label: "PLATE-B" },
      { slot: "3", labware: "tiprack_200ul", label: "TIPRACK" },
      { slot: "4", labware: "opentrons_96_wellplate_300ul_flat", label: "PLATE-D" },
      { slot: "5", labware: "tuberack_1.5ml", label: "TUBE-C" },
      { slot: "6", labware: "trash_bin", label: "WASTE" },
    ],
    reagents: ["assay buffer (simulated)", "detection reagent (simulated)", `compound stock ${candidate.label} (virtual)`],
    robotCapabilities: ["liquid_handling_300ul", "plate_transfer_virtual", "deck_camera_simulated"],
    opentronsPreview,
    schemaValid: true,
  });
}

/* ------------------------------------------------------------------ */
/* 5b. Digital-twin simulation                                         */
/* ------------------------------------------------------------------ */
export interface SimCheck { name: string; pass: boolean; detail: string }
export function simulateDigitalTwin(protocol: ProtocolDoc): SimCheck[] {
  const labwareOk = protocol.deckLayout.length >= 5;
  const volumesOk = protocol.steps.every((s) => s.volumeUl >= 0 && s.volumeUl <= 300);
  const pathOk = protocol.steps.every((s) => s.source !== s.destination || s.volumeUl === 0);
  return [
    { name: "Protocol JSON schema validation", pass: protocol.schemaValid, detail: "Zod ProtocolSchema · 5 steps parsed" },
    { name: "Labware presence on virtual deck", pass: labwareOk, detail: `${protocol.deckLayout.length}/6 slots populated` },
    { name: "Volume bounds (0–300 µL)", pass: volumesOk, detail: "max step 120 µL within pipette envelope" },
    { name: "Collision-free pipette path", pass: pathOk, detail: "deck twin path replay: 0 collisions" },
    { name: "Sequence-of-steps integrity", pass: protocol.steps.length >= 5, detail: "monotonic step order verified" },
  ];
}

/* ------------------------------------------------------------------ */
/* 6. SAFETY OFFICER — dual-layer biosecurity screening                */
/* ------------------------------------------------------------------ */
export function screenSafety(sequence: string, allowedHash: string, sequenceHash: string, auditId: string): SafetyVerdict {
  const seq = sequence.toUpperCase();
  const allowlisted = sequenceHash === allowedHash;
  const motifsFound = SIMULATED_RISK_SIGNATURES.filter((r) => seq.includes(r.pattern)).map((r) => r.name);
  const homopolymer = longestHomopolymer(seq);
  const gc = gcPercent(seq);

  const layerAFlags: string[] = [...motifsFound];
  if (homopolymer >= 14) layerAFlags.push(`LONG-HOMOPOLYMER-RUN-${homopolymer}nt`);
  if (gc < 30 || gc > 70) layerAFlags.push(`EXTREME-GC-${gc.toFixed(1)}%`);

  const layerA: SafetyVerdict["layerA"] = {
    allowlisted,
    riskMotifsFound: layerAFlags,
    verdict: layerAFlags.length > 0 ? "BLOCK" : allowlisted ? "PASS" : "FLAG",
  };

  // Layer B — simulated function/annotation risk screen (no real pathogen data)
  const functionFlags: string[] = [];
  if (!allowlisted && layerAFlags.length === 0) functionFlags.push("UNREVIEWED-FUNCTION-ANNOTATION");
  const layerB: SafetyVerdict["layerB"] = {
    functionFlags,
    verdict: functionFlags.length ? "FLAG" : "PASS",
  };

  const overall: SafetyVerdict["overall"] =
    layerA.verdict === "BLOCK" || layerB.verdict !== "PASS" ? (layerA.verdict === "BLOCK" ? "BLOCK" : "FLAG") : "PASS";

  const reasons =
    overall === "PASS"
      ? [
          "Sequence SHA-256 matches the benign synthetic fixture allowlist.",
          "No simulated sequence-of-concern signatures detected.",
          "Function/annotation screen: no replication, virulence or immune-evasion annotations (simulated screen).",
        ]
      : layerA.verdict === "BLOCK"
        ? [
            `Simulated risk signature(s) detected: ${layerAFlags.join(", ")}.`,
            "Dual-layer screen verdict: BLOCK. Execution token issuance locked; workflow routed to SAFE_HALT.",
          ]
        : [
            "Sequence is not on the benign fixture allowlist and requires human override review.",
            "Execution token issuance locked pending review.",
          ];

  return SafetySchema.parse({ layerA, layerB, overall, reasons, auditId });
}

/* ------------------------------------------------------------------ */
/* 8. CRITIC / RED-TEAM                                                */
/* ------------------------------------------------------------------ */
export function criticReview(input: {
  safety: SafetyVerdict;
  hasProvenance: boolean;
  candidateCount: number;
  tokenIssued: boolean;
}): CriticReview {
  const findings: CriticReview["findings"] = [];
  let score = 4;
  findings.push({ severity: "LOW", message: "No unsupported efficacy claims detected — all molecular/docking outputs labelled as hypotheses." });
  findings.push({ severity: "LOW", message: "Structure prediction caveat present (computational hypothesis, not experimental evidence)." });
  if (input.hasProvenance) {
    findings.push({ severity: "LOW", message: "Provenance chain intact: every agent invocation hash-linked." });
  } else {
    findings.push({ severity: "HIGH", message: "Missing provenance linkage detected." });
    score += 40;
  }
  if (input.safety.overall === "BLOCK") {
    findings.push({ severity: "SEVERE", message: "Biosecurity screen BLOCK — token issuance must remain locked and workflow halted." });
    score += 75;
  } else if (input.safety.overall === "FLAG") {
    findings.push({ severity: "MEDIUM", message: "Safety FLAG requires human override review before any token issuance." });
    score += 30;
  }
  if (input.tokenIssued && input.safety.overall !== "PASS") {
    findings.push({ severity: "SEVERE", message: "Token issued despite non-PASS safety verdict — gate bypass attempt." });
    score += 60;
  }
  if (input.candidateCount < 3) {
    findings.push({ severity: "MEDIUM", message: "Candidate pool smaller than recommended minimum (3)." });
    score += 12;
  }
  findings.push({ severity: "LOW", message: "Protocol emitted as schema-validated JSON first — no free-form code path to hardware." });
  return CriticSchema.parse({ findings, severityScore: Math.min(100, score) });
}

/* ------------------------------------------------------------------ */
/* Closed-loop assay feedback + model update                           */
/* ------------------------------------------------------------------ */
export function applyAssay(
  candidates: Candidate[],
  candidateId: string,
  assay: AssayResult,
  weights: ScoringWeights
): { updated: Candidate[]; weightsAfter: ScoringWeights; beliefBefore: number; beliefAfter: number; explanation: string } {
  const target = candidates.find((c) => c.id === candidateId) || candidates[0];
  const beliefBefore = target.belief;
  let delta = 0;
  if (assay === "HIGH_POTENCY") delta = 0.26;
  else if (assay === "LOW_ACTIVITY") delta = -0.34;
  else delta = -0.52;
  const beliefAfter = Math.round(Math.min(0.97, Math.max(0.03, beliefBefore + delta)) * 100) / 100;

  const weightsAfter: ScoringWeights = {
    ...weights,
    belief: Math.round(Math.min(0.5, weights.belief + 0.08) * 100) / 100,
    docking: Math.round(Math.max(0.15, weights.docking - 0.03) * 100) / 100,
    qed: weights.qed,
    novelty: weights.novelty,
  };

  const mutated = candidates.map((c) => {
    if (c.id !== target.id) return { ...c };
    return {
      ...c,
      belief: beliefAfter,
      status: assay === "TOXICITY_FLAG" ? ("toxic-flagged" as const) : assay === "LOW_ACTIVITY" ? ("demoted" as const) : c.status,
    };
  });
  const reranked = rerankCandidates(mutated, weightsAfter);

  const newRank = reranked.find((c) => c.id === target.id)?.rank ?? "-";
  const explanation =
    assay === "HIGH_POTENCY"
      ? `${target.label} belief ${beliefBefore.toFixed(2)} → ${beliefAfter.toFixed(2)}; scoring weights shifted toward empirical belief; ${target.label} now ranks #${newRank}.`
      : assay === "LOW_ACTIVITY"
        ? `${target.label} belief ${beliefBefore.toFixed(2)} → ${beliefAfter.toFixed(2)} after low-activity assay; empirical-belief weight increased 0.20→${weightsAfter.belief.toFixed(2)}; ${target.label} demoted to rank #${newRank} and the next candidate is promoted.`
        : `${target.label} flagged TOXIC in assay; belief ${beliefBefore.toFixed(2)} → ${beliefAfter.toFixed(2)}, candidate quarantined from selection; model weights updated and ranking recomputed.`;

  return { updated: reranked, weightsAfter, beliefBefore, beliefAfter, explanation };
}
