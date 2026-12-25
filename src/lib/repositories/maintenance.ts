import { getSupabase } from "@/lib/supabase";

const DEFAULT_RETENTION_DAYS = 7;

export type PurgeResult = { days: number; logs: number; events: number; claims: number };

/** Delete logs, processed event IDs and delivery claims past the retention window. */
export async function purgeOldData(): Promise<PurgeResult> {
  const configured = Number(process.env.LOG_RETENTION_DAYS);
  const days = configured > 0 ? configured : DEFAULT_RETENTION_DAYS;
  const cutoff = new Date(Date.now() - days * 86_400_000).toISOString();

  const purge = async (table: string, column: string): Promise<number> => {
    const { count, error } = await getSupabase()
      .from(table)
      .delete({ count: "exact" })
      .lt(column, cutoff);
    if (error) throw new Error(`purging ${table} failed: ${error.message}`);
    return count ?? 0;
  };

  return {
    days,
    logs: await purge("logs", "timestamp"),
    events: await purge("processed_events", "created_at"),
    claims: await purge("delivery_claims", "claimed_at"),
  };
}
