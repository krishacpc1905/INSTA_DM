import { getSupabase } from "@/lib/supabase";
import type { LogStatus } from "@/types/db";

/** Append an event to the log. Never throws — logging must not break the flow. */
export async function addLog(
  instagramId: string,
  status: LogStatus,
  keyword: string | null = null,
): Promise<void> {
  const { error } = await getSupabase()
    .from("logs")
    .insert({ instagram_id: instagramId, status, keyword });

  if (error) {
    console.error("[logs] failed to write log entry", { instagramId, status, keyword, error });
  }
}

/**
 * Anti-spam check: has this user already produced a log with the given status
 * for this keyword within the last `withinMinutes`?
 *
 * Fails open (returns false) on error so a transient DB issue never blocks a
 * legitimate delivery — at worst a duplicate slips through during an outage.
 */
export async function hasRecentLog(
  instagramId: string,
  keyword: string,
  status: LogStatus,
  withinMinutes: number,
): Promise<boolean> {
  const since = new Date(Date.now() - withinMinutes * 60_000).toISOString();
  const { data, error } = await getSupabase()
    .from("logs")
    .select("id")
    .eq("instagram_id", instagramId)
    .eq("keyword", keyword)
    .eq("status", status)
    .gte("timestamp", since)
    .limit(1)
    .maybeSingle();

  if (error) {
    console.error("[logs] failed to read recent log", { instagramId, keyword, status, error });
    return false;
  }
  return data !== null;
}
