import { getSupabase } from "@/lib/supabase";

/**
 * Record that a user interacted: insert them if new, and bump last_interaction.
 * We store nothing else about the person — just the ID and timestamps.
 * Non-throwing: a logging/tracking failure must not block resource delivery.
 */
export async function recordInteraction(instagramId: string): Promise<void> {
  const { error } = await getSupabase()
    .from("users")
    .upsert(
      { instagram_id: instagramId, last_interaction: new Date().toISOString() },
      { onConflict: "instagram_id" },
    );

  if (error) {
    console.error("[users] failed to record interaction", { instagramId, error });
  }
}

/**
 * Erase everything we hold about a user: logs, delivery claims and users row.
 * Backs the Meta data-deletion callback and manual GDPR/CCPA requests. Throws
 * on failure so the caller can report that deletion did not complete.
 */
export async function deleteUserData(instagramId: string): Promise<void> {
  const supabase = getSupabase();

  const logs = await supabase.from("logs").delete().eq("instagram_id", instagramId);
  if (logs.error) throw logs.error;

  const claims = await supabase.from("delivery_claims").delete().eq("instagram_id", instagramId);
  // PGRST205: migration 0008 not applied yet, so there are no claims to erase.
  if (claims.error && claims.error.code !== "PGRST205") throw claims.error;

  const user = await supabase.from("users").delete().eq("instagram_id", instagramId);
  if (user.error) throw user.error;
}
