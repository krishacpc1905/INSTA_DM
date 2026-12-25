import { getSupabase } from "@/lib/supabase";

/** Longer than one webhook run, so a crashed run can't block a user for long. */
const CLAIM_MINUTES = 5;

/**
 * Atomically claim the delivery of a resource to a user. Returns false when
 * another request is already delivering it. Fails open on database errors, like
 * the other anti-spam checks.
 */
export async function claimDelivery(instagramId: string, keyword: string): Promise<boolean> {
  const { data, error } = await getSupabase().rpc("claim_delivery", {
    p_instagram_id: instagramId,
    p_keyword: keyword,
    p_minutes: CLAIM_MINUTES,
  });

  if (error) {
    console.error("[claims] claimDelivery failed", error);
    return true;
  }
  return data !== false;
}

/** Give a claim back after a failed delivery so the next attempt can run. */
export async function releaseDelivery(instagramId: string, keyword: string): Promise<void> {
  const { error } = await getSupabase()
    .from("delivery_claims")
    .delete()
    .eq("instagram_id", instagramId)
    .eq("keyword", keyword);
  if (error) console.error("[claims] releaseDelivery failed", error);
}
