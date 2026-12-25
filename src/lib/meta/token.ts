import crypto from "node:crypto";
import { readStoredToken, saveStoredToken, type StoredToken } from "@/lib/repositories/tokens";

/**
 * Instagram access token, kept alive.
 *
 * Long-lived Instagram tokens expire after 60 days unless refreshed. The daily
 * cron job refreshes ours and stores the result in Supabase. META_ACCESS_TOKEN
 * stays the source: replacing it makes any stored token obsolete immediately.
 */

const CACHE_MS = 5 * 60_000;
const REFRESH_EVERY_MS = 7 * 86_400_000;

let cache: { token: string; source: string; until: number } | null = null;

function sourceToken(): string | null {
  return process.env.META_ACCESS_TOKEN?.trim() || null;
}

function hash(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

/** The stored token, if it was refreshed from the current META_ACCESS_TOKEN. */
async function currentStoredToken(source: string): Promise<StoredToken | null> {
  const stored = await readStoredToken();
  return stored && stored.source_hash === hash(source) ? stored : null;
}

/** Token to call the API with. Falls back to META_ACCESS_TOKEN on DB errors. */
export async function getAccessToken(): Promise<string | null> {
  const source = sourceToken();
  if (!source) return null;
  if (cache && cache.source === source && cache.until > Date.now()) return cache.token;

  try {
    const token = (await currentStoredToken(source))?.access_token ?? source;
    cache = { token, source, until: Date.now() + CACHE_MS };
    return token;
  } catch (err) {
    console.error("[token]", err instanceof Error ? err.message : err);
    return source;
  }
}

export type TokenStatus = "ok" | "expired" | "unknown";

/** Whether the token is known to be valid. "unknown" until the first refresh. */
export async function getTokenStatus(): Promise<TokenStatus> {
  const source = sourceToken();
  if (!source) return "unknown";
  try {
    const stored = await currentStoredToken(source);
    if (!stored) return "unknown";
    return Date.parse(stored.expires_at) > Date.now() ? "ok" : "expired";
  } catch {
    return "unknown";
  }
}

/**
 * Refresh the token if it wasn't refreshed in the last 7 days. Throws on
 * failure. Instagram refuses tokens younger than 24 hours, so the first run
 * after creating a token may fail once.
 */
export async function refreshAccessToken(): Promise<"refreshed" | "fresh" | "skipped"> {
  // Page tokens (graph.facebook.com flow) are not refreshed through this endpoint.
  const host = process.env.META_GRAPH_HOST || "graph.instagram.com";
  if (host !== "graph.instagram.com") return "skipped";

  const source = sourceToken();
  if (!source) throw new Error("META_ACCESS_TOKEN is not configured");

  const stored = await currentStoredToken(source);
  if (stored && Date.now() - Date.parse(stored.updated_at) < REFRESH_EVERY_MS) return "fresh";

  // Instagram only accepts the token as a query parameter here, so never log this URL.
  const url = new URL("https://graph.instagram.com/refresh_access_token");
  url.searchParams.set("grant_type", "ig_refresh_token");
  url.searchParams.set("access_token", stored?.access_token ?? source);

  const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
  const json = (await res.json().catch(() => ({}))) as {
    access_token?: string;
    expires_in?: number;
    error?: { message?: string };
  };
  if (!res.ok || !json.access_token || !json.expires_in) {
    throw new Error(`token refresh failed (${res.status}): ${json.error?.message ?? "unexpected response"}`);
  }

  await saveStoredToken({
    access_token: json.access_token,
    source_hash: hash(source),
    expires_at: new Date(Date.now() + json.expires_in * 1000).toISOString(),
    updated_at: new Date().toISOString(),
  });
  cache = null;
  return "refreshed";
}
