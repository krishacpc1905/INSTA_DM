import type { MetaWebhookBody, NormalizedEvent } from "@/types/webhook";

/**
 * Flatten a raw Instagram webhook body into normalized events.
 *
 * Handles two event kinds:
 *  - DMs (`entry[].messaging`) — echoes (our own outbound messages) and
 *    non-message events (reads/deliveries) are skipped.
 *  - Comments (`entry[].changes` where field is "comments").
 */
export function parseWebhook(body: MetaWebhookBody): NormalizedEvent[] {
  const events: NormalizedEvent[] = [];

  for (const entry of body.entry ?? []) {
    for (const m of entry.messaging ?? []) {
      if (!m.message || m.message.is_echo || !m.sender?.id) continue;
      events.push({
        type: "message",
        accountId: entry.id ?? null,
        eventId: m.message.mid ?? null,
        instagramId: m.sender.id,
        text: m.message.text ?? "",
        commentId: null,
        parentId: null,
        mediaId: null,
      });
    }

    for (const change of entry.changes ?? []) {
      if (change.field !== "comments") continue;
      const value = change.value;
      if (!value?.from?.id) continue;
      events.push({
        type: "comment",
        accountId: entry.id ?? null,
        eventId: value.id ?? null,
        instagramId: value.from.id,
        text: value.text ?? "",
        commentId: value.id ?? null,
        parentId: value.parent_id ?? null,
        mediaId: value.media?.id ?? null,
      });
    }
  }

  return events;
}
