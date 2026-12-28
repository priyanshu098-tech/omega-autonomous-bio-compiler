/**
 * OMEGA-4 workflow API — server-side only.
 *
 * Uses the service_role key (never exposed to the client) to call the
 * secure Supabase RPCs defined in the omega_* migration:
 *   omega_start_run, omega_append_provenance, omega_submit_human_approval,
 *   omega_issue_execution_token, omega_verify_and_consume_token,
 *   omega_record_assay_feedback
 *
 * Every action degrades gracefully to `{ persisted: false, mode: "local" }`
 * if Supabase is not configured, so the demo UI never hard-fails.
 */
import { NextRequest, NextResponse } from "next/server";
import { getServerClient } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function local() {
  return NextResponse.json({ ok: true, persisted: false, mode: "local" });
}

export async function GET() {
  const sb = getServerClient();
  if (!sb) return NextResponse.json({ ok: true, persisted: false, mode: "local", supabase: "not-configured" });
  const { count, error } = await sb
    .from("omega_projects")
    .select("*", { count: "exact", head: true })
    .eq("is_public_demo", true);
  return NextResponse.json({
    ok: !error,
    persisted: !error,
    mode: !error ? "supabase" : "local",
    supabase: !error ? "connected" : "error",
    demoProjects: count ?? 0,
    projectRef: "lsxbilkxixqfkgrskbqy",
  });
}

export async function POST(req: NextRequest) {
  const sb = getServerClient();
  if (!sb) return local();
  let body: Record<string, unknown> = {};
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: "invalid json" }, { status: 400 });
  }
  const action = String(body.action || "");

  try {
    /* ------------------------------------------------ start_run */
    if (action === "start_run") {
      const { data: proj, error: pErr } = await sb
        .from("omega_projects")
        .select("id")
        .eq("is_public_demo", true)
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle();
      if (pErr || !proj) return local();
      const { data, error } = await sb.rpc("omega_start_run", {
        p_project_id: proj.id,
        p_title: String(body.title || "OMEGA-4 autonomous run"),
        p_sequence: String(body.sequence || ""),
        p_sequence_hash: String(body.sequenceHash || ""),
        p_sequence_label: String(body.sequenceLabel || "SYN-DEMO"),
        p_note: String(body.note || ""),
      });
      if (error) {
        // Fallback: direct inserts (still RLS-safe: service_role server-side)
        const seq = await sb
          .from("omega_sequences")
          .insert({ project_id: proj.id, label: String(body.sequenceLabel || "SYN-DEMO"), sequence_text: String(body.sequence || ""), sha256_hash: String(body.sequenceHash || ""), source_kind: "synthetic_fixture", note: String(body.note || "") })
          .select("id")
          .single();
        if (seq.error) return local();
        const run = await sb
          .from("omega_runs")
          .insert({ project_id: proj.id, sequence_id: seq.data.id, title: String(body.title || "OMEGA-4 autonomous run"), state: "SEQUENCE_INGESTED" })
          .select("id")
          .single();
        if (run.error) return local();
        return NextResponse.json({ ok: true, persisted: true, runId: run.data.id, sequenceId: seq.data.id });
      }
      const row = Array.isArray(data) ? data[0] : data;
      return NextResponse.json({ ok: true, persisted: true, runId: row?.run_id, sequenceId: row?.sequence_id });
    }

    /* ------------------------------------------------ append_event (single / bulk) */
    if (action === "append_events") {
      const runId = String(body.runId || "");
      const events = (body.events as Array<Record<string, unknown>>) || [];
      if (!runId || !events.length) return local();
      const rows = events.map((e) => ({
        run_id: runId,
        agent_id: String(e.agent || "SYSTEM"),
        event_type: String(e.type || "event"),
        summary: String(e.summary || ""),
        payload: (e.payload as object) || {},
        prev_hash: String(e.prevHash || ""),
        event_hash: String(e.hash || ""),
      }));
      const { error } = await sb.from("omega_provenance_events").insert(rows);
      if (error) return local();
      return NextResponse.json({ ok: true, persisted: true, count: rows.length });
    }

    /* ------------------------------------------------ persist candidates */
    if (action === "persist_candidates") {
      const runId = String(body.runId || "");
      const candidates = (body.candidates as Array<Record<string, unknown>>) || [];
      if (!runId || !candidates.length) return local();
      const rows = candidates.map((c) => ({
        run_id: runId,
        label_code: String(c.label),
        smiles: String(c.smiles),
        scaffold_name: String(c.scaffold),
        target_code: String(c.targetId),
        mw: Number(c.mw), logp: Number(c.logp), qed: Number(c.qed), sa_score: Number(c.saScore),
        novelty: Number(c.novelty), belief: Number(c.belief),
        dock_consensus: c.dockConsensus == null ? null : Number(c.dockConsensus),
        pose_pass: c.posePass == null ? null : Boolean(c.posePass),
        status: String(c.status),
      }));
      const { data, error } = await sb.from("omega_candidates").upsert(rows, { onConflict: "run_id,label_code" }).select("id,label_code");
      if (error) return local();
      return NextResponse.json({ ok: true, persisted: true, candidates: data });
    }

    /* ------------------------------------------------ approve + issue token */
    if (action === "approve_and_issue") {
      const runId = String(body.runId || "");
      if (!runId) return local();
      const appr = await sb.rpc("omega_submit_human_approval", {
        p_run_id: runId,
        p_reviewer: String(body.reviewer || "demo-reviewer"),
        p_signature_hash: String(body.signatureHash || ""),
        p_protocol_hash: String(body.protocolHash || ""),
      });
      if (appr.error) return NextResponse.json({ ok: false, persisted: false, error: appr.error.message });
      const apprRow = Array.isArray(appr.data) ? appr.data[0] : appr.data;
      const approvalId = (apprRow as { approval_id?: string })?.approval_id || String(appr.data);
      const tok = await sb.rpc("omega_issue_execution_token", {
        p_run_id: runId,
        p_approval_id: approvalId,
        p_protocol_hash: String(body.protocolHash || ""),
        p_scope: String(body.scope || "SIMULATED_EXECUTION_ONLY"),
      });
      if (tok.error) return NextResponse.json({ ok: false, persisted: true, approvalId, error: tok.error.message });
      const tRow = Array.isArray(tok.data) ? tok.data[0] : tok.data;
      return NextResponse.json({
        ok: true, persisted: true, approvalId,
        token: {
          tokenId: (tRow as { token_id?: string })?.token_id,
          signatureHash: (tRow as { signature_hash?: string })?.signature_hash,
          expiresAt: (tRow as { expires_at?: string })?.expires_at,
          issuedAt: (tRow as { issued_at?: string })?.issued_at,
        },
      });
    }

    /* ------------------------------------------------ verify + consume token */
    if (action === "execute_token") {
      const { data, error } = await sb.rpc("omega_verify_and_consume_token", {
        p_token_id: String(body.tokenId || ""),
        p_signature_hash: String(body.signatureHash || ""),
      });
      if (error) return NextResponse.json({ ok: false, persisted: true, error: error.message });
      const row = Array.isArray(data) ? data[0] : data;
      return NextResponse.json({ ok: true, persisted: true, verified: Boolean((row as { verified?: boolean })?.verified), row });
    }

    /* ------------------------------------------------ assay feedback */
    if (action === "record_assay") {
      const runId = String(body.runId || "");
      if (!runId) return local();
      // resolve candidate uuid by label
      const { data: cand } = await sb
        .from("omega_candidates")
        .select("id")
        .eq("run_id", runId)
        .eq("label_code", String(body.candidateLabel || ""))
        .maybeSingle();
      let candidateId = (cand as { id?: string } | null)?.id as string | undefined;
      if (!candidateId) {
        const ins = await sb
          .from("omega_candidates")
          .insert({ run_id: runId, label_code: String(body.candidateLabel || "OMG-CA-01"), smiles: String(body.smiles || ""), belief: Number(body.beliefBefore ?? 0.5) })
          .select("id")
          .single();
        candidateId = ins.data?.id as string | undefined;
        if (!candidateId) return local();
      }
      const { data, error } = await sb.rpc("omega_record_assay_feedback", {
        p_run_id: runId,
        p_candidate_id: candidateId,
        p_result: String(body.result || "LOW_ACTIVITY"),
        p_belief_before: Number(body.beliefBefore ?? 0),
        p_belief_after: Number(body.beliefAfter ?? 0),
        p_explanation: String(body.explanation || ""),
      });
      if (error) return NextResponse.json({ ok: false, persisted: true, error: error.message });
      return NextResponse.json({ ok: true, persisted: true, data });
    }

    return NextResponse.json({ ok: false, error: `unknown action ${action}` }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ ok: false, persisted: false, error: e instanceof Error ? e.message : "error" });
  }
}
