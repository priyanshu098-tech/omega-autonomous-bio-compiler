import { z } from "zod";

/* ------------------------------------------------------------------ */
/* OMEGA-4 workflow state machine                                      */
/* ------------------------------------------------------------------ */
export const WORKFLOW_STATES = [
  "CREATED",
  "SEQUENCE_INGESTED",
  "ORFS_ANNOTATED",
  "STRUCTURE_PREDICTED",
  "TARGETS_TRIAGED",
  "CANDIDATES_GENERATED",
  "POSES_SCORED",
  "PROTOCOL_COMPILED",
  "SIMULATION_PASSED",
  "SAFETY_SCREENED",
  "HUMAN_APPROVED",
  "EXECUTION_TOKEN_ISSUED",
  "EXECUTED_OR_SIMULATED",
  "ASSAY_RECORDED",
  "MODEL_UPDATED",
  "NEXT_CYCLE_READY",
] as const;
export type WorkflowState = (typeof WORKFLOW_STATES)[number];
export type HaltState = "SAFE_HALT";
export const ALL_STATES: string[] = [...WORKFLOW_STATES, "SAFE_HALT"];

export const AGENTS = [
  { id: "VIROLOGIST", name: "Virologist Agent", role: "Sequence · ORF · Structure", color: "#00ff88" },
  { id: "CAUSAL", name: "Causal Biologist", role: "Host–pathogen target triage", color: "#00ffcc" },
  { id: "CHEMIST", name: "Chemist Agent", role: "Generative molecular design", color: "#a3ff12" },
  { id: "PHYSICIST", name: "Physicist Agent", role: "Pose · docking · physics filter", color: "#39ff14" },
  { id: "AUTOMATION", name: "Automation Engineer", role: "Protocol compilation · deck twin", color: "#00e676" },
  { id: "SAFETY", name: "Safety Officer", role: "Dual-layer biosecurity screen", color: "#ffb300" },
  { id: "AUDITOR", name: "Provenance Auditor", role: "SHA-256 hash-chain ledger", color: "#10b981" },
  { id: "CRITIC", name: "Critic / Red-Team", role: "Adversarial review", color: "#ff2a55" },
] as const;
export type AgentId = (typeof AGENTS)[number]["id"];

/* ------------------------------------------------------------------ */
/* Zod contracts (one per agent boundary)                              */
/* ------------------------------------------------------------------ */
export const OrfSchema = z.object({
  id: z.string(),
  strand: z.enum(["+", "-"]),
  frame: z.number().int().min(1).max(3),
  start: z.number().int(),
  end: z.number().int(),
  ntLength: z.number().int(),
  aaLength: z.number().int(),
  gcPercent: z.number(),
  proteinPreview: z.string(),
});
export type Orf = z.infer<typeof OrfSchema>;

export const StructureSchema = z.object({
  orfId: z.string(),
  method: z.string(),
  meanPlddt: z.number(),
  residuePlddt: z.array(z.number()),
  secondaryProfile: z.string(),
  caveat: z.string(),
});
export type StructurePrediction = z.infer<typeof StructureSchema>;

export const TargetSchema = z.object({
  id: z.string(),
  name: z.string(),
  causalScore: z.number().min(0).max(1),
  interventionRank: z.number().int(),
  uncertainty: z.number().min(0).max(1),
  rationale: z.string(),
});
export type TargetHypothesis = z.infer<typeof TargetSchema>;

export const CandidateSchema = z.object({
  id: z.string(),
  label: z.string(),
  smiles: z.string(),
  targetId: z.string(),
  scaffold: z.string(),
  mw: z.number(),
  logp: z.number(),
  qed: z.number().min(0).max(1),
  saScore: z.number().min(1).max(10),
  novelty: z.number().min(0).max(1),
  validity: z.boolean(),
  constraintAdherence: z.number().min(0).max(1),
  atomCount: z.number().int(),
  ringCount: z.number().int(),
  belief: z.number().min(0).max(1),
  adjustedScore: z.number(),
  rank: z.number().int(),
  status: z.enum(["generated", "pose-scored", "rejected-pose", "selected", "demoted", "toxic-flagged"]),
  dockConsensus: z.number().nullable(),
  posePass: z.boolean().nullable(),
});
export type Candidate = z.infer<typeof CandidateSchema>;

export const PoseSchema = z.object({
  candidateId: z.string(),
  poseId: z.string(),
  vinaKcal: z.number(),
  autodockKcal: z.number(),
  diffdockScore: z.number(),
  consensusKcal: z.number(),
  rmsdSpread: z.number(),
  checks: z.object({
    clashes: z.boolean(),
    bondLengths: z.boolean(),
    ringStrain: z.boolean(),
    stereochemistry: z.boolean(),
  }),
  pass: z.boolean(),
});
export type Pose = z.infer<typeof PoseSchema>;

export const ProtocolStepSchema = z.object({
  step: z.number().int(),
  action: z.string(),
  source: z.string(),
  destination: z.string(),
  volumeUl: z.number(),
  labware: z.string(),
});
export const ProtocolSchema = z.object({
  protocolId: z.string(),
  title: z.string(),
  candidateId: z.string(),
  steps: z.array(ProtocolStepSchema),
  deckLayout: z.array(z.object({ slot: z.string(), labware: z.string(), label: z.string() })),
  reagents: z.array(z.string()),
  robotCapabilities: z.array(z.string()),
  opentronsPreview: z.string(),
  schemaValid: z.boolean(),
});
export type ProtocolDoc = z.infer<typeof ProtocolSchema>;

export const SafetySchema = z.object({
  layerA: z.object({
    allowlisted: z.boolean(),
    riskMotifsFound: z.array(z.string()),
    verdict: z.enum(["PASS", "FLAG", "BLOCK"]),
  }),
  layerB: z.object({
    functionFlags: z.array(z.string()),
    verdict: z.enum(["PASS", "FLAG", "BLOCK"]),
  }),
  overall: z.enum(["PASS", "FLAG", "BLOCK"]),
  reasons: z.array(z.string()),
  auditId: z.string(),
});
export type SafetyVerdict = z.infer<typeof SafetySchema>;

export const CriticSchema = z.object({
  findings: z.array(z.object({ severity: z.enum(["LOW", "MEDIUM", "HIGH", "SEVERE"]), message: z.string() })),
  severityScore: z.number().min(0).max(100),
});
export type CriticReview = z.infer<typeof CriticSchema>;

/* ------------------------------------------------------------------ */
/* UI / runtime types                                                  */
/* ------------------------------------------------------------------ */
export interface ConsoleLine {
  id: number;
  ts: string;
  agent: AgentId | "SYSTEM";
  text: string;
  tone?: "ok" | "warn" | "danger" | "info";
}

export interface ProvenanceEventUI {
  seq: number;
  ts: string;
  agent: string;
  type: string;
  summary: string;
  prevHash: string;
  hash: string;
}

export interface ExecutionTokenUI {
  tokenId: string;
  runId: string;
  protocolHash: string;
  approvalId: string;
  scope: string;
  issuedAt: string;
  expiresAt: string;
  signatureHash: string;
  used: boolean;
}

export type AssayResult = "HIGH_POTENCY" | "LOW_ACTIVITY" | "TOXICITY_FLAG";

export interface ScoringWeights {
  docking: number;
  qed: number;
  novelty: number;
  belief: number;
}

export interface ModelUpdateUI {
  id: string;
  ts: string;
  candidateId: string;
  assay: AssayResult;
  beliefBefore: number;
  beliefAfter: number;
  weightsBefore: ScoringWeights;
  weightsAfter: ScoringWeights;
  explanation: string;
}
