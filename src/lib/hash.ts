/**
 * SHA-256 helpers. Uses WebCrypto (`crypto.subtle`) — available in all
 * modern browsers on HTTPS / localhost and in Node 22+. Falls back to a
 * deterministic FNV-1a hex mixer only in non-secure contexts so the demo
 * never hard-crashes; the fallback is clearly a last resort.
 */
export async function sha256Hex(input: string): Promise<string> {
  const subtle = (globalThis as { crypto?: Crypto }).crypto?.subtle;
  if (subtle) {
    const data = new TextEncoder().encode(input);
    const digest = await subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  // Deterministic fallback (non-secure-context only)
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b) >>> 0;
  }
  const part = (n: number) => n.toString(16).padStart(16, "0");
  return (part(h1) + part(h2)).repeat(4).slice(0, 64);
}

export const GENESIS_HASH = "OMEGA4_GENESIS::0000000000000000000000000000000000000000000000000000000000000000";

export function shortHash(h: string, n = 12): string {
  if (h.length <= n * 2) return h;
  return `${h.slice(0, n)}…${h.slice(-6)}`;
}

export function fnv1a(str: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** Deterministic mulberry32 RNG seeded from any string. */
export function seededRng(seed: string): () => number {
  let a = fnv1a(seed) || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function uid(prefix = "id"): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `${prefix}-${rand}-${Date.now().toString(36).toUpperCase()}`;
}
