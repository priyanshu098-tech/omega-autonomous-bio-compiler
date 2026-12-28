import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Browser client — anon/publishable key ONLY (safe to expose).
 * Server client — service_role key, server-only (never NEXT_PUBLIC_).
 */
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

let browserClient: SupabaseClient | null = null;

export function getBrowserClient(): SupabaseClient | null {
  if (!URL || !ANON) return null;
  if (!browserClient) browserClient = createClient(URL, ANON);
  return browserClient;
}

export function getServerClient(): SupabaseClient | null {
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (!URL || !serviceKey) return null;
  return createClient(URL, serviceKey, { auth: { persistSession: false } });
}

export function isSupabaseConfigured(): boolean {
  return Boolean(URL && ANON);
}
