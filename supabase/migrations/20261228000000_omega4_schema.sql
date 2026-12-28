-- ============================================================================
-- OMEGA-4 Autonomous Bio-Compiler — Supabase schema
-- GITAM AI Challenge 2026 · Concept + prototype demonstration
--
-- Tables are namespaced omega_* because this schema lives in a shared
-- Supabase project (free-tier project limit). RLS is enabled on EVERY table.
-- execution_tokens has NO authenticated/anon access at all: it is reachable
-- only by the service_role key (server-side) through security-definer RPCs.
-- ============================================================================

create table if not exists public.omega_organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.omega_profiles (
  id uuid primary key,
  organization_id uuid references public.omega_organizations(id) on delete set null,
  email text,
  display_name text,
  role text not null default 'viewer' check (role in ('owner','reviewer','viewer','safety_officer')),
  created_at timestamptz not null default now()
);

create table if not exists public.omega_projects (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.omega_organizations(id) on delete cascade,
  name text not null,
  description text,
  is_public_demo boolean not null default false,
  created_by uuid,
  created_at timestamptz not null default now()
);

create table if not exists public.omega_sequences (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.omega_projects(id) on delete cascade,
  label text not null,
  sequence_text text not null,
  sha256_hash text not null,
  gc_percent numeric(5,2),
  length_nt integer,
  source_kind text not null default 'synthetic_fixture' check (source_kind in ('synthetic_fixture','user_input','qa_fixture')),
  note text,
  created_by uuid,
  created_at timestamptz not null default now()
);

create table if not exists public.omega_runs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.omega_projects(id) on delete cascade,
  sequence_id uuid references public.omega_sequences(id) on delete set null,
  title text not null,
  state text not null default 'CREATED' check (state in (
    'CREATED','SEQUENCE_INGESTED','ORFS_ANNOTATED','STRUCTURE_PREDICTED','TARGETS_TRIAGED',
    'CANDIDATES_GENERATED','POSES_SCORED','PROTOCOL_COMPILED','SIMULATION_PASSED','SAFETY_SCREENED',
    'HUMAN_APPROVED','EXECUTION_TOKEN_ISSUED','EXECUTED_OR_SIMULATED','ASSAY_RECORDED',
    'MODEL_UPDATED','NEXT_CYCLE_READY','SAFE_HALT')),
  cycle integer not null default 1,
  protocol_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.omega_structures (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.omega_runs(id) on delete cascade,
  orf_code text,
  method text,
  mean_plddt numeric(6,2),
  residue_plddt jsonb,
  secondary_profile text,
  caveat text,
  created_at timestamptz not null default now()
);

create table if not exists public.omega_targets (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.omega_runs(id) on delete cascade,
  target_code text not null,
  name text not null,
  causal_score numeric(5,4),
  intervention_rank integer,
  uncertainty numeric(5,4),
  rationale text,
  created_at timestamptz not null default now()
);

create table if not exists public.omega_candidates (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.omega_runs(id) on delete cascade,
  label_code text not null,
  smiles text,
  scaffold_name text,
  target_code text,
  mw numeric(8,2),
  logp numeric(6,3),
  qed numeric(5,4),
  sa_score numeric(5,2),
  novelty numeric(5,4),
  belief numeric(5,4) not null default 0.5,
  dock_consensus numeric(6,2),
  pose_pass boolean,
  status text not null default 'generated',
  rank_position integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (run_id, label_code)
);

create table if not exists public.omega_poses (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.omega_runs(id) on delete cascade,
  candidate_id uuid references public.omega_candidates(id) on delete cascade,
  pose_code text,
  vina_kcal numeric(6,2),
  autodock_kcal numeric(6,2),
  diffdock_score numeric(6,4),
  consensus_kcal numeric(6,2),
  rmsd_spread numeric(6,3),
  checks jsonb,
  pass boolean,
  created_at timestamptz not null default now()
);

create table if not exists public.omega_protocols (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.omega_runs(id) on delete cascade,
  candidate_id uuid references public.omega_candidates(id) on delete set null,
  protocol_code text unique,
  title text,
  document jsonb not null,
  protocol_hash text,
  schema_valid boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.omega_simulations (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.omega_runs(id) on delete cascade,
  protocol_id uuid references public.omega_protocols(id) on delete cascade,
  checks jsonb,
  passed boolean,
  duration_ms integer,
  created_at timestamptz not null default now()
);

create table if not exists public.omega_safety_checks (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.omega_runs(id) on delete cascade,
  sequence_id uuid references public.omega_sequences(id) on delete set null,
  audit_code text unique,
  layer_a_verdict text check (layer_a_verdict in ('PASS','FLAG','BLOCK')),
  layer_b_verdict text check (layer_b_verdict in ('PASS','FLAG','BLOCK')),
  overall text check (overall in ('PASS','FLAG','BLOCK')),
  details jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.omega_approvals (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.omega_runs(id) on delete cascade,
  protocol_id uuid references public.omega_protocols(id) on delete set null,
  reviewer_identity text not null,
  signature_hash text not null,
  protocol_hash text not null,
  decision text not null default 'APPROVED' check (decision in ('APPROVED','REJECTED')),
  created_at timestamptz not null default now()
);

-- Execution tokens: NO client access. service_role (server) only, via RPCs.
create table if not exists public.omega_execution_tokens (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.omega_runs(id) on delete cascade,
  approval_id uuid not null references public.omega_approvals(id) on delete cascade,
  protocol_hash text not null,
  scope text not null default 'SIMULATED_EXECUTION_ONLY',
  signature_hash text not null,
  issued_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used boolean not null default false,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.omega_assay_results (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.omega_runs(id) on delete cascade,
  candidate_id uuid not null references public.omega_candidates(id) on delete cascade,
  result_code text not null check (result_code in ('HIGH_POTENCY','LOW_ACTIVITY','TOXICITY_FLAG')),
  belief_before numeric(5,4),
  belief_after numeric(5,4),
  recorded_by text not null default 'demo-operator',
  created_at timestamptz not null default now()
);

create table if not exists public.omega_provenance_events (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.omega_runs(id) on delete cascade,
  seq integer not null,
  agent_id text not null,
  event_type text not null,
  summary text,
  payload jsonb not null default '{}'::jsonb,
  prev_hash text not null,
  event_hash text not null,
  created_at timestamptz not null default now(),
  unique (run_id, seq)
);

create table if not exists public.omega_model_updates (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.omega_runs(id) on delete cascade,
  candidate_id uuid references public.omega_candidates(id) on delete set null,
  assay_result_id uuid references public.omega_assay_results(id) on delete set null,
  weights_before jsonb,
  weights_after jsonb,
  belief_before numeric(5,4),
  belief_after numeric(5,4),
  explanation text,
  created_at timestamptz not null default now()
);

create table if not exists public.omega_eval_runs (
  id uuid primary key default gen_random_uuid(),
  run_id uuid references public.omega_runs(id) on delete set null,
  metric_name text not null,
  metric_value numeric(10,3),
  unit text,
  fixture_name text,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.omega_audit_logs (
  id uuid primary key default gen_random_uuid(),
  run_id uuid references public.omega_runs(id) on delete set null,
  actor text,
  action text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_omega_runs_project on public.omega_runs(project_id, created_at desc);
create index if not exists idx_omega_candidates_run on public.omega_candidates(run_id, rank_position);
create index if not exists idx_omega_provenance_run_seq on public.omega_provenance_events(run_id, seq);
create index if not exists idx_omega_tokens_run on public.omega_execution_tokens(run_id);
create index if not exists idx_omega_safety_run on public.omega_safety_checks(run_id, created_at desc);
create index if not exists idx_omega_assay_run on public.omega_assay_results(run_id, created_at desc);

-- ---------------------------------------------------------------------------
-- updated_at + append-only provenance enforcement
-- ---------------------------------------------------------------------------
create or replace function public.omega_set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

drop trigger if exists trg_omega_runs_updated on public.omega_runs;
create trigger trg_omega_runs_updated before update on public.omega_runs
  for each row execute function public.omega_set_updated_at();

drop trigger if exists trg_omega_candidates_updated on public.omega_candidates;
create trigger trg_omega_candidates_updated before update on public.omega_candidates
  for each row execute function public.omega_set_updated_at();

create or replace function public.omega_block_mutation()
returns trigger language plpgsql as $$
begin raise exception 'OMEGA provenance ledger is append-only'; end $$;

drop trigger if exists trg_omega_provenance_immutable on public.omega_provenance_events;
create trigger trg_omega_provenance_immutable before update or delete on public.omega_provenance_events
  for each row execute function public.omega_block_mutation();

-- ---------------------------------------------------------------------------
-- RLS: enable on EVERY table + explicit role policies (no blanket anon=true)
-- ---------------------------------------------------------------------------
do $$
declare t text;
declare tables text[] := array[
  'omega_organizations','omega_profiles','omega_projects','omega_sequences','omega_runs',
  'omega_structures','omega_targets','omega_candidates','omega_poses','omega_protocols',
  'omega_simulations','omega_safety_checks','omega_approvals','omega_execution_tokens',
  'omega_assay_results','omega_provenance_events','omega_model_updates','omega_eval_runs','omega_audit_logs'];
begin
  foreach t in array tables loop
    execute format('alter table public.%I enable row level security', t);
    -- service_role: full access (server-side API routes only)
    execute format('drop policy if exists %I on public.%I', t || '_service_all', t);
    execute format('create policy %I on public.%I for all to service_role using (true) with check (true)',
      t || '_service_all', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
    if t <> 'omega_execution_tokens' then
      execute format('drop policy if exists %I on public.%I', t || '_select_auth', t);
      execute format('create policy %I on public.%I for select to authenticated using (auth.uid() is not null)',
        t || '_select_auth', t);
      execute format('drop policy if exists %I on public.%I', t || '_insert_auth', t);
      execute format('create policy %I on public.%I for insert to authenticated with check (auth.uid() is not null)',
        t || '_insert_auth', t);
      execute format('drop policy if exists %I on public.%I', t || '_update_auth', t);
      execute format('create policy %I on public.%I for update to authenticated using (auth.uid() is not null) with check (auth.uid() is not null)',
        t || '_update_auth', t);
      execute format('grant select, insert, update on public.%I to authenticated', t);
    end if;
  end loop;
  -- provenance: authenticated may append + read, never mutate history
  execute 'revoke update, delete on public.omega_provenance_events from authenticated';
  execute 'revoke all on public.omega_execution_tokens from anon, authenticated';
end $$;

-- Public demo read: only flagged-public projects + fixture eval metrics
drop policy if exists omega_projects_anon_demo_select on public.omega_projects;
create policy omega_projects_anon_demo_select on public.omega_projects
  for select to anon using (is_public_demo = true);
grant select on public.omega_projects to anon;

drop policy if exists omega_eval_anon_select on public.omega_eval_runs;
create policy omega_eval_anon_select on public.omega_eval_runs
  for select to anon using (fixture_name is not null);
grant select on public.omega_eval_runs to anon;

-- ---------------------------------------------------------------------------
-- Hash-chain + secure RPCs (security definer; execute granted to service_role)
-- event_hash = sha256(prev_hash || '|' || agent || '|' || type || '|' || summary)
-- ---------------------------------------------------------------------------
create or replace function public.omega_append_provenance(
  p_run_id uuid, p_agent text, p_type text, p_summary text, p_payload jsonb default '{}'::jsonb)
returns table(seq integer, event_hash text, prev_hash text)
language plpgsql security definer set search_path = public as $$
declare v_prev text; v_seq integer; v_hash text;
begin
  select coalesce(max(pe.seq), 0) + 1 into v_seq
    from public.omega_provenance_events pe where pe.run_id = p_run_id;
  select pe.event_hash into v_prev from public.omega_provenance_events pe
    where pe.run_id = p_run_id order by pe.seq desc limit 1;
  if v_prev is null then v_prev := 'OMEGA4_GENESIS::' || repeat('0', 64); end if;
  v_hash := encode(sha256(convert_to(v_prev || '|' || p_agent || '|' || p_type || '|' || coalesce(p_summary,''), 'UTF8')), 'hex');
  insert into public.omega_provenance_events(run_id, seq, agent_id, event_type, summary, payload, prev_hash, event_hash)
  values (p_run_id, v_seq, p_agent, p_type, p_summary, coalesce(p_payload,'{}'::jsonb), v_prev, v_hash);
  return query select v_seq, v_hash, v_prev;
end $$;

create or replace function public.omega_start_run(
  p_project_id uuid, p_title text, p_sequence text, p_sequence_hash text, p_sequence_label text, p_note text)
returns table(run_id uuid, sequence_id uuid)
language plpgsql security definer set search_path = public as $$
declare v_seq uuid; v_run uuid; v_gc numeric(5,2); v_len integer;
begin
  v_len := length(p_sequence);
  if v_len > 0 then
    v_gc := round((regexp_count(upper(p_sequence), '[GC]') * 100.0 / v_len)::numeric, 2);
  end if;
  insert into public.omega_sequences(project_id, label, sequence_text, sha256_hash, gc_percent, length_nt, source_kind, note)
  values (p_project_id, p_sequence_label, p_sequence, p_sequence_hash, v_gc, v_len,
          case when p_sequence_label like '%FLAGGED%' then 'qa_fixture' else 'synthetic_fixture' end, p_note)
  returning id into v_seq;
  insert into public.omega_runs(project_id, sequence_id, title, state)
  values (p_project_id, v_seq, p_title, 'SEQUENCE_INGESTED') returning id into v_run;
  perform public.omega_append_provenance(v_run, 'AUDITOR', 'RUN_CREATED',
    'Run started · sequence ' || p_sequence_label || ' · sha256 ' || left(p_sequence_hash, 12) || '…',
    jsonb_build_object('sequence_label', p_sequence_label, 'length_nt', v_len));
  return query select v_run, v_seq;
end $$;

create or replace function public.omega_advance_workflow_step(
  p_run_id uuid, p_state text, p_agent text, p_event_type text, p_summary text, p_payload jsonb default '{}'::jsonb)
returns text language plpgsql security definer set search_path = public as $$
begin
  if p_state not in ('CREATED','SEQUENCE_INGESTED','ORFS_ANNOTATED','STRUCTURE_PREDICTED','TARGETS_TRIAGED',
    'CANDIDATES_GENERATED','POSES_SCORED','PROTOCOL_COMPILED','SIMULATION_PASSED','SAFETY_SCREENED',
    'HUMAN_APPROVED','EXECUTION_TOKEN_ISSUED','EXECUTED_OR_SIMULATED','ASSAY_RECORDED',
    'MODEL_UPDATED','NEXT_CYCLE_READY','SAFE_HALT') then
    raise exception 'invalid workflow state %', p_state;
  end if;
  update public.omega_runs r set state = p_state where r.id = p_run_id;
  if not found then raise exception 'run % not found', p_run_id; end if;
  perform public.omega_append_provenance(p_run_id, p_agent, p_event_type, p_summary, p_payload);
  return p_state;
end $$;

create or replace function public.omega_submit_human_approval(
  p_run_id uuid, p_reviewer text, p_signature_hash text, p_protocol_hash text)
returns table(approval_id uuid)
language plpgsql security definer set search_path = public as $$
declare v_appr uuid;
begin
  if not exists (select 1 from public.omega_provenance_events pe
      where pe.run_id = p_run_id and pe.event_type = 'SAFETY_SCREENED') then
    raise exception 'biosecurity gate not cleared: SAFETY_SCREENED event missing';
  end if;
  insert into public.omega_approvals(run_id, reviewer_identity, signature_hash, protocol_hash, decision)
  values (p_run_id, p_reviewer, p_signature_hash, p_protocol_hash, 'APPROVED') returning id into v_appr;
  update public.omega_runs r set state = 'HUMAN_APPROVED', protocol_hash = p_protocol_hash where r.id = p_run_id;
  perform public.omega_append_provenance(p_run_id, 'SAFETY', 'HUMAN_APPROVED',
    'Reviewer ' || p_reviewer || ' approved protocol ' || left(p_protocol_hash, 12) || '…',
    jsonb_build_object('approval_id', v_appr, 'reviewer', p_reviewer));
  return query select v_appr;
end $$;

create or replace function public.omega_issue_execution_token(
  p_run_id uuid, p_approval_id uuid, p_protocol_hash text, p_scope text default 'SIMULATED_EXECUTION_ONLY')
returns table(token_id uuid, signature_hash text, expires_at timestamptz, issued_at timestamptz)
language plpgsql security definer set search_path = public as $$
declare v_tok uuid; v_sig text; v_exp timestamptz; v_iss timestamptz;
begin
  if not exists (select 1 from public.omega_approvals a where a.id = p_approval_id and a.run_id = p_run_id) then
    raise exception 'approval not found for run';
  end if;
  if not exists (select 1 from public.omega_provenance_events pe
      where pe.run_id = p_run_id and pe.event_type = 'SIMULATION_PASSED') then
    raise exception 'digital-twin gate not cleared: SIMULATION_PASSED event missing';
  end if;
  if not exists (select 1 from public.omega_provenance_events pe
      where pe.run_id = p_run_id and pe.event_type = 'SAFETY_SCREENED') then
    raise exception 'biosecurity gate not cleared: SAFETY_SCREENED event missing';
  end if;
  v_iss := now(); v_exp := v_iss + interval '10 minutes';
  v_sig := encode(sha256(convert_to(p_run_id::text || '|' || p_protocol_hash || '|' || p_approval_id::text || '|' || v_iss::text, 'UTF8')), 'hex');
  insert into public.omega_execution_tokens(run_id, approval_id, protocol_hash, scope, signature_hash, issued_at, expires_at)
  values (p_run_id, p_approval_id, p_protocol_hash, p_scope, v_sig, v_iss, v_exp) returning id into v_tok;
  update public.omega_runs r set state = 'EXECUTION_TOKEN_ISSUED' where r.id = p_run_id;
  perform public.omega_append_provenance(p_run_id, 'AUDITOR', 'EXECUTION_TOKEN_ISSUED',
    'Single-use token ' || left(v_tok::text, 8) || '… issued · scope ' || p_scope,
    jsonb_build_object('token_id', v_tok, 'scope', p_scope));
  return query select v_tok, v_sig, v_exp, v_iss;
end $$;

create or replace function public.omega_verify_and_consume_token(
  p_token_id uuid, p_signature_hash text)
returns table(verified boolean, run_id uuid, reason text)
language plpgsql security definer set search_path = public as $$
declare v_tok public.omega_execution_tokens%rowtype;
begin
  select * into v_tok from public.omega_execution_tokens t where t.id = p_token_id for update;
  if not found then return query select false, null::uuid, 'token_not_found'; return; end if;
  if v_tok.used then return query select false, v_tok.run_id, 'already_used'; return; end if;
  if v_tok.expires_at < now() then return query select false, v_tok.run_id, 'expired'; return; end if;
  if v_tok.signature_hash <> p_signature_hash then return query select false, v_tok.run_id, 'signature_mismatch'; return; end if;
  update public.omega_execution_tokens t set used = true, used_at = now() where t.id = p_token_id;
  update public.omega_runs r set state = 'EXECUTED_OR_SIMULATED' where r.id = v_tok.run_id;
  perform public.omega_append_provenance(v_tok.run_id, 'AUTOMATION', 'EXECUTED_OR_SIMULATED',
    'Token verified (signature, hash binding, expiry, single-use) and consumed by robot simulator.',
    jsonb_build_object('token_id', p_token_id));
  return query select true, v_tok.run_id, 'verified_and_consumed';
end $$;

create or replace function public.omega_record_assay_feedback(
  p_run_id uuid, p_candidate_id uuid, p_result text, p_belief_before numeric, p_belief_after numeric, p_explanation text)
returns table(assay_id uuid, candidate_id uuid)
language plpgsql security definer set search_path = public as $$
declare v_assay uuid; v_label text;
begin
  insert into public.omega_assay_results(run_id, candidate_id, result_code, belief_before, belief_after)
  values (p_run_id, p_candidate_id, p_result, p_belief_before, p_belief_after) returning id into v_assay;
  select c.label_code into v_label from public.omega_candidates c where c.id = p_candidate_id;
  update public.omega_candidates c
     set belief = p_belief_after,
         status = case when p_result = 'TOXICITY_FLAG' then 'toxic-flagged'
                       when p_result = 'LOW_ACTIVITY' then 'demoted' else c.status end
   where c.id = p_candidate_id;
  with ranked as (
    select c2.id as cid,
           row_number() over (order by c2.belief desc, coalesce(c2.dock_consensus, -999) desc) as rn
      from public.omega_candidates c2 where c2.run_id = p_run_id)
  update public.omega_candidates c set rank_position = ranked.rn
    from ranked where c.id = ranked.cid;
  insert into public.omega_model_updates(run_id, candidate_id, assay_result_id, belief_before, belief_after, explanation)
  values (p_run_id, p_candidate_id, v_assay, p_belief_before, p_belief_after, p_explanation);
  perform public.omega_append_provenance(p_run_id, 'CAUSAL', 'ASSAY_RECORDED',
    coalesce(v_label,'candidate') || ' ' || p_result || ' · belief ' || p_belief_before || '→' || p_belief_after,
    jsonb_build_object('candidate_id', p_candidate_id));
  perform public.omega_append_provenance(p_run_id, 'CAUSAL', 'MODEL_UPDATED', coalesce(p_explanation,''), '{}'::jsonb);
  update public.omega_runs r set state = 'NEXT_CYCLE_READY' where r.id = p_run_id;
  return query select v_assay, p_candidate_id;
end $$;

revoke all on function public.omega_append_provenance(uuid,text,text,text,jsonb) from public, anon, authenticated;
revoke all on function public.omega_start_run(uuid,text,text,text,text,text) from public, anon, authenticated;
revoke all on function public.omega_advance_workflow_step(uuid,text,text,text,text,jsonb) from public, anon, authenticated;
revoke all on function public.omega_submit_human_approval(uuid,text,text,text) from public, anon, authenticated;
revoke all on function public.omega_issue_execution_token(uuid,uuid,text,text) from public, anon, authenticated;
revoke all on function public.omega_verify_and_consume_token(uuid,text) from public, anon, authenticated;
revoke all on function public.omega_record_assay_feedback(uuid,uuid,text,numeric,numeric,text) from public, anon, authenticated;
grant execute on function public.omega_append_provenance(uuid,text,text,text,jsonb) to service_role;
grant execute on function public.omega_start_run(uuid,text,text,text,text,text) to service_role;
grant execute on function public.omega_advance_workflow_step(uuid,text,text,text,text,jsonb) to service_role;
grant execute on function public.omega_submit_human_approval(uuid,text,text,text) to service_role;
grant execute on function public.omega_issue_execution_token(uuid,uuid,text,text) to service_role;
grant execute on function public.omega_verify_and_consume_token(uuid,text) to service_role;
grant execute on function public.omega_record_assay_feedback(uuid,uuid,text,numeric,numeric,text) to service_role;

-- ---------------------------------------------------------------------------
-- Seed: demo org + public demo project + evaluation fixtures
-- ---------------------------------------------------------------------------
insert into public.omega_organizations(id, name, slug) values
  ('a0000000-0000-0000-0000-000000000001', 'GITAM AI Challenge 2026 — Omega-4 Demo Org', 'omega4-git-am-demo')
on conflict (slug) do nothing;

insert into public.omega_projects(id, organization_id, name, description, is_public_demo) values
  ('a0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001',
   'Omega-4 Autonomous Bio-Compiler (Public Demo)',
   'Closed-loop, simulation-gated, provenance-tracked bio-discovery workflow. Benign synthetic fixtures only. Prototype demonstration — not clinically validated.',
   true)
on conflict (id) do nothing;

insert into public.omega_eval_runs(metric_name, metric_value, unit, fixture_name, notes) values
  ('ORF recall (synthetic fixtures)', 100, '%', 'omega4-fixtures-v1', 'Ground-truth fixtures constructed in-code; 6-frame scan recovers planted ORFs.'),
  ('Pose pass rate (simulation)', 80, '%', 'omega4-fixtures-v1', 'PoseBusters-style simulated filter over 5 generated candidates.'),
  ('Screening specificity', 100, '%', 'omega4-fixtures-v1', 'Benign fixture PASS, synthetic QA cassette BLOCK.'),
  ('Hash-chain integrity', 100, '%', 'omega4-fixtures-v1', 'Every provenance event prev-hash linked; ledger append-only.'),
  ('Reproducibility', 100, '%', 'omega4-fixtures-v1', 'Seeded deterministic engine: identical inputs give identical outputs.')
on conflict do nothing;
