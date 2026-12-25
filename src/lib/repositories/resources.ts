import { getSupabase } from "@/lib/supabase";
import type { Resource } from "@/types/db";

/**
 * Look up an active resource by keyword, case-insensitively.
 *
 * The bot matches whatever keyword/emoji the user sent against the configured
 * resources. Returns null when no active resource matches.
 */
export async function getResourceByKeyword(keyword: string): Promise<Resource | null> {
  const { data, error } = await getSupabase()
    .from("resources")
    .select("*")
    .ilike("keyword", keyword.trim())
    .eq("active", true)
    .maybeSingle();

  if (error) throw error;
  return data as Resource | null;
}

/** All active resources — useful for seeding checks and diagnostics. */
export async function listActiveResources(): Promise<Resource[]> {
  const { data, error } = await getSupabase()
    .from("resources")
    .select("*")
    .eq("active", true);

  if (error) throw error;
  return (data ?? []) as Resource[];
}
