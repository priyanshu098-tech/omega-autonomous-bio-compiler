import {
  DEMO_SEQUENCE, DEMO_SEQUENCE_ID, FLAGGED_SEQUENCE, FLAGGED_SEQUENCE_ID,
  findOrfs, translate, predictStructure, triageTargets, generateCandidates,
  scorePoses, rerankCandidates, compileProtocol, simulateDigitalTwin,
  screenSafety, criticReview, applyAssay, gcPercent, longestHomopolymer, DEFAULT_WEIGHTS,
} from "../src/lib/engine.ts";
import { sha256Hex, GENESIS_HASH } from "../src/lib/hash.ts";

function revComp(seq: string) { const m: any = { A: "T", T: "A", C: "G", G: "C" }; return seq.split("").reverse().map((c) => m[c] || "N").join(""); }

const out: any = {};
const benignHash = await sha256Hex(DEMO_SEQUENCE);
const flaggedHash = await sha256Hex(FLAGGED_SEQUENCE);
const orfs = findOrfs(DEMO_SEQUENCE);
const top = orfs[0];
const prot = translate(top.strand === "+" ? DEMO_SEQUENCE.slice(top.start, top.end) : revComp(DEMO_SEQUENCE.slice(top.start, top.end)));
const structure = predictStructure(top, prot, benignHash);
const targets = triageTargets(benignHash, prot);
const gen = generateCandidates(targets[0], benignHash, 1);
const scored = scorePoses(gen, benignHash);
const reranked = rerankCandidates(scored.updated, DEFAULT_WEIGHTS);
const doc = compileProtocol(reranked[0], "OMG-PROTO-A1B2C3D4");
const protoHash = await sha256Hex(JSON.stringify(doc));
const simChecks = simulateDigitalTwin(doc);
const safetyBenign = screenSafety(DEMO_SEQUENCE, benignHash, benignHash, "AUD-SF-DEMO01");
const safetyFlagged = screenSafety(FLAGGED_SEQUENCE, benignHash, flaggedHash, "AUD-SF-DEMO02");
const criticBenign = criticReview({ safety: safetyBenign, hasProvenance: true, candidateCount: reranked.length, tokenIssued: false });
const criticFlagged = criticReview({ safety: safetyFlagged, hasProvenance: true, candidateCount: reranked.length, tokenIssued: false });

// closed loop: low activity on leader
const leaderId = reranked[0].id;
const loop = applyAssay(reranked, leaderId, "LOW_ACTIVITY", DEFAULT_WEIGHTS);

// provenance chain
let prev = GENESIS_HASH; const chain: any[] = [];
const evs: [string, string, string][] = [
  ["AUDITOR", "RUN_CREATED", "Workflow instantiated for SYN-DEMO-ORF1 (benign synthetic fixture scope)."],
  ["VIROLOGIST", "SEQUENCE_INGESTED", `${DEMO_SEQUENCE.length}nt ingested · GC ${gcPercent(DEMO_SEQUENCE).toFixed(1)}% · sha256 ${benignHash.slice(0,12)}…`],
  ["VIROLOGIST", "ORFS_ANNOTATED", `${orfs.length} ORFs annotated · top ${top.id} ${top.aaLength}aa.`],
  ["VIROLOGIST", "STRUCTURE_PREDICTED", `mean pLDDT ${structure.meanPlddt.toFixed(1)} · mock engine · hypothesis only.`],
  ["CAUSAL", "TARGETS_TRIAGED", `Top target ${targets[0].id} causal ${targets[0].causalScore.toFixed(2)}.`],
  ["CHEMIST", "CANDIDATES_GENERATED", `${gen.length} candidates · scaffolds ${[...new Set(gen.map((c) => c.scaffold))].join(", ")}.`],
  ["PHYSICIST", "POSES_SCORED", `${reranked.filter((c) => c.posePass).length}/${reranked.length} pose-pass · leader ${reranked[0].label} ${reranked[0].dockConsensus?.toFixed(1)} kcal/mol.`],
  ["AUTOMATION", "PROTOCOL_COMPILED", `${doc.steps.length} steps · protocol_hash ${protoHash.slice(0,10)}…`],
  ["AUTOMATION", "SIMULATION_PASSED", `${simChecks.filter((c) => c.pass).length}/${simChecks.length} twin checks passed.`],
  ["SAFETY", "SAFETY_SCREENED", `Cycle 1 PASS.`],
];
for (const [agent, type, summary] of evs) {
  const hash = await sha256Hex(`${prev}|${agent}|${type}|${summary}`);
  chain.push({ seq: chain.length + 1, agent, type, summary, prevHash: prev, hash });
  prev = hash;
}

Object.assign(out, {
  demoSeqId: DEMO_SEQUENCE_ID, demoSeqLen: DEMO_SEQUENCE.length, demoSeqHash: benignHash,
  demoGc: Number(gcPercent(DEMO_SEQUENCE).toFixed(1)), demoHomo: longestHomopolymer(DEMO_SEQUENCE),
  flaggedSeqId: FLAGGED_SEQUENCE_ID, flaggedLen: FLAGGED_SEQUENCE.length, flaggedHash, flaggedGc: Number(gcPercent(FLAGGED_SEQUENCE).toFixed(1)), flaggedHomo: longestHomopolymer(FLAGGED_SEQUENCE),
  seqHead: DEMO_SEQUENCE.slice(0, 120),
  orfs, protein: prot.slice(0, 60), proteinLen: prot.length, structure, targets,
  candidates: reranked, poses: scored.poses, protocol: doc, protocolHash: protoHash, simChecks,
  safetyBenign, safetyFlagged, criticBenign, criticFlagged,
  loop: { updated: loop.updated, weightsAfter: loop.weightsAfter, beliefBefore: loop.beliefBefore, beliefAfter: loop.beliefAfter, explanation: loop.explanation },
  chain,
});
console.log(JSON.stringify(out, null, 1).slice(0, 200));
await (await import("node:fs/promises")).writeFile("data/omega_run.json", JSON.stringify(out, null, 1));
console.log("WROTE", (await (await import("node:fs/promises")).readFile("data/omega_run.json")).length);
