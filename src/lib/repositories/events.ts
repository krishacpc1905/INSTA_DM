import { getSupabase } from "@/lib/supabase";

/**
 * Record a webhook event ID for idempotency.
 *
 * Returns true if this is the first time we've seen the event (process it), or
 * false if it was already processed — a Meta retry/duplicate that must be
 * skipped. Fails open (returns true) on unexpected errors so a transient DB
 * issue never silently drops a real event.
 */
export async function markProcessed(eventId: string): Promise<boolean> {
  const { error } = await getSupabase()
    .from("processed_events")
    .insert({ event_id: eventId });

  if (!error) return true;
  if (error.code === "23505") return false; // unique violation → already handled
  console.error("[events] markProcessed failed", error);
  return true;
}

/**
 * Remove a processed-event marker so the event can be handled again. Called when
 * delivery failed, so a later duplicate delivery (or manual retry) isn't skipped.
 */
export async function unmarkProcessed(eventId: string): Promise<void> {
  const { error } = await getSupabase()
    .from("processed_events")
    .delete()
    .eq("event_id", eventId);
  if (error) console.error("[events] unmarkProcessed failed", error);
}
