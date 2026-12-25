import {
  recordInteraction,
  listActiveResources,
  addLog,
  hasRecentLog,
  markProcessed,
  unmarkProcessed,
  claimDelivery,
  releaseDelivery,
} from "@/lib/repositories";
import {
  MetaApiError,
  sendText,
  sendPrivateReply,
  replyToComment,
  type MetaErrorKind,
} from "@/lib/meta/messaging";
import {
  randomCommentReply,
  randomInitialDm,
  randomDuplicateNotice,
  renderResourceDelivery,
  renderCannotDmReply,
  isBotReply,
} from "@/lib/messages";
import { findCatchAll, isCatchAll, isUsable, matchResource, normalize } from "@/lib/intent";
import type { NormalizedEvent } from "@/types/webhook";
import type { Resource } from "@/types/db";

/** Don't re-deliver the same resource to the same user within this window. */
const SPAM_WINDOW_MINUTES = 30;

/** Waits between attempts at events that hit a temporary failure. */
const RETRY_DELAYS_MS: readonly number[] = [5_000, 20_000, 60_000];

/** Start no new retry round after this long (the route may run for 300s). */
const RETRY_BUDGET_MS = 180_000;

/**
 * handled: finished, never process again.
 * retry:   temporary failure, worth another attempt.
 * failed:  our configuration is broken; retrying now won't help.
 */
type Outcome = "handled" | "retry" | "failed";

/** Run a side-effecting call without letting its failure break the workflow. */
async function safe(action: () => Promise<unknown>, label: string): Promise<void> {
  try {
    await action();
  } catch (err) {
    console.error(`[workflow] ${label} failed:`, err instanceof Error ? err.message : err);
  }
}

/**
 * Process a batch of events, retrying the ones that hit a temporary failure.
 *
 * Meta already got its 200, so it will not re-deliver: this is the only retry an
 * event gets. Retries happen in rounds so one bad event can't hold up the rest.
 */
export async function processEvents(
  events: NormalizedEvent[],
  delaysMs: readonly number[] = RETRY_DELAYS_MS,
): Promise<void> {
  const startedAt = Date.now();
  let pending = events;

  for (let round = 0; pending.length > 0; round++) {
    const delay = delaysMs[round];
    const lastAttempt =
      delay === undefined || Date.now() - startedAt + delay > RETRY_BUDGET_MS;
    const retry: NormalizedEvent[] = [];

    for (const event of pending) {
      let outcome: Outcome;
      try {
        outcome = await handleEvent(event, lastAttempt);
      } catch (err) {
        console.error("[workflow] event failed:", err instanceof Error ? err.message : err);
        outcome = "retry";
      }
      if (outcome === "retry") retry.push(event);
    }

    if (lastAttempt) {
      for (const event of retry) {
        console.error("[workflow] giving up on event", { type: event.type, eventId: event.eventId });
      }
      return;
    }
    pending = retry;
    if (pending.length > 0) await new Promise((resolve) => setTimeout(resolve, delay));
  }
}

/**
 * Entry point for a single normalized webhook event.
 *
 *   keyword/emoji → matched resource?
 *     delivered to this user in the last 30 min → notify once, then stay silent
 *     otherwise → public reply (comments) + deliver the resource by DM
 */
export async function handleEvent(event: NormalizedEvent, lastAttempt = true): Promise<Outcome> {
  // Never act on our own account's events (message echoes of what the bot sent,
  // or the account commenting on its own post). Without this, an outgoing DM that
  // happens to contain a keyword gets echoed back and re-triggers itself —
  // an infinite self-DM loop.
  // Instagram uses more than one ID for the same account, so also compare with
  // the ID on the webhook itself and recognize our own reply texts.
  if (event.instagramId === process.env.IG_BUSINESS_ACCOUNT_ID?.trim()) return "handled";
  if (event.instagramId === event.accountId) return "handled";
  if (event.type === "comment" && isBotReply(event.text)) return "handled";

  // Idempotency: mark the event so a concurrent duplicate can't double-process.
  // If handling ends in a FAILED send we unmark it (below) so it isn't lost.
  if (event.eventId && !(await markProcessed(event.eventId))) return "handled";

  let outcome: Outcome = "retry";
  try {
    outcome = await route(event, lastAttempt);
    return outcome;
  } finally {
    // Not finished → let the event be processed again.
    if (outcome !== "handled" && event.eventId) await unmarkProcessed(event.eventId);
  }
}

/** Match one event to a resource and act on it. */
async function route(event: NormalizedEvent, lastAttempt: boolean): Promise<Outcome> {
  const igId = event.instagramId;
  await recordInteraction(igId);

  const resources = (await listActiveResources()).filter((r) => {
    if (isUsable(r)) return true;
    console.warn(`[workflow] skipping resource "${r.keyword}": needs a keyword and a link or message`);
    return false;
  });

  // Scoping:
  //  - dm_only resources fire only on direct messages, never on comments.
  //  - a media_id pin restricts which reel's COMMENTS trigger the keyword; it
  //    must never block DMs, because the fallback comment reply tells blocked
  //    users to DM the keyword.
  //  - in DMs, pinned emoji/symbol keywords (e.g. 🙌) only fire when the whole
  //    message is exactly that emoji, so casual "thanks 🙌" replies don't
  //    trigger a delivery. Pinned word keywords (source, playbook) match
  //    normally.
  const applicable = resources.filter((r) => {
    if (r.dm_only && event.type !== "message") return false;
    if (r.media_id) {
      if (event.type === "comment") return r.media_id === event.mediaId;
      const keyword = normalize(r.keyword);
      return /^[a-z0-9]+$/.test(keyword) || normalize(event.text) === keyword;
    }
    return true;
  });
  const keywordMatch = matchResource(
    event.text,
    applicable.filter((r) => !isCatchAll(r)),
  );
  // Catch-alls only answer top-level comments: never DMs (that would hijack every
  // private conversation) and not replies, where people are talking to each other.
  const resource =
    keywordMatch ??
    (event.type === "comment" && event.parentId === null ? findCatchAll(applicable) : null);
  if (!resource) {
    // IDs only: message and comment text is never logged.
    if (event.type === "comment") {
      console.log(`[workflow] no keyword match (comment ${event.commentId}, media ${event.mediaId})`);
    }
    return "handled"; // nothing actionable — don't retry
  }

  // Anti-spam: if we already delivered this resource recently, don't send it
  // again. Send the "already received" note at most once per window, then go
  // silent so repeated comments can't fan out into repeated DMs.
  if (await hasRecentLog(igId, resource.keyword, "delivered", SPAM_WINDOW_MINUTES)) {
    // With a catch-all the user didn't ask for anything, so a note would be noise.
    if (isCatchAll(resource)) return "handled";
    return notifyDuplicateOnce(event, resource.keyword);
  }

  // Two requests at the same moment both pass the check above. The claim is
  // atomic in the database, so only one of them gets to deliver.
  if (!(await claimDelivery(igId, resource.keyword))) return "handled";

  let outcome: Outcome = "retry";
  try {
    outcome = await deliverResource(event, resource, lastAttempt);
    return outcome;
  } finally {
    if (outcome !== "handled") await releaseDelivery(igId, resource.keyword);
  }
}

/**
 * Deliver a DM. Comment triggers use a "private reply" (addressed by comment_id)
 * — the only way to DM a commenter who hasn't messaged first. Direct-DM triggers
 * already have an open conversation, so a normal message works.
 * Returns null when sent, otherwise why it failed.
 */
async function sendDm(event: NormalizedEvent, text: string): Promise<MetaErrorKind | null> {
  try {
    // Comment triggers must use a private reply (the only way to DM a fresh
    // commenter). Direct-DM triggers already have an open conversation.
    if (event.type === "comment" && event.commentId) {
      await sendPrivateReply(event.commentId, text);
    } else {
      await sendText(event.instagramId, text);
    }
    return null;
  } catch (err) {
    // Full context so we can see WHY: nested comment? which user? which media?
    console.error("[workflow] DM send failed:", err instanceof Error ? err.message : err, {
      user: event.instagramId,
      type: event.type,
      commentId: event.commentId,
      nested: event.parentId !== null,
      parentId: event.parentId,
      mediaId: event.mediaId,
    });
    return err instanceof MetaApiError ? err.kind : "transient";
  }
}

async function notifyDuplicateOnce(event: NormalizedEvent, keyword: string): Promise<Outcome> {
  const alreadyNotified = await hasRecentLog(
    event.instagramId,
    keyword,
    "duplicate",
    SPAM_WINDOW_MINUTES,
  );
  if (alreadyNotified) return "handled"; // stay silent — no more DMs this window

  // Only log the notice if it actually sent, so a failed send doesn't silence us.
  const failure = await sendDm(event, randomDuplicateNotice());
  if (failure === null) await addLog(event.instagramId, "duplicate", keyword);
  return failure === "transient" ? "retry" : "handled";
}

async function deliverResource(
  event: NormalizedEvent,
  resource: Resource,
  lastAttempt: boolean,
): Promise<Outcome> {
  // A custom message (if set) is sent verbatim; otherwise a randomized greeting
  // followed by the randomized delivery line.
  const dm =
    resource.message && resource.message.trim().length > 0
      ? resource.message
      : `${randomInitialDm()}\n\n${renderResourceDelivery(resource.title, resource.resource_url ?? "")}`;

  // Send the DM FIRST. Publicly replying to a comment first can make it
  // ineligible for a private reply ("invalid for a private reply"), so the
  // private reply must go out before we touch the comment.
  const failure = await sendDm(event, dm);
  const sent = failure === null;

  // Temporary problem: say nothing yet, another attempt is coming.
  if (failure === "transient" && !lastAttempt) return "retry";

  // Then reply publicly — and only claim "check your DMs" if a DM really went
  // out. If it didn't, publicly ask them to DM us so they aren't silently lost —
  // unless our own setup is broken, when a DM from them wouldn't work either.
  // A catch-all has no keyword they could DM us, so it stays silent on failure.
  const canReply = sent || (failure !== "config" && !isCatchAll(resource));
  if (event.type === "comment" && event.commentId && canReply) {
    const reply = sent ? randomCommentReply() : renderCannotDmReply(resource.keyword.trim());
    await safe(() => replyToComment(event.commentId as string, reply), "comment reply");
  }

  // Only mark "delivered" if the DM actually sent, else anti-spam would wrongly
  // say "already received".
  if (sent) {
    await addLog(event.instagramId, "delivered", resource.keyword);
    console.log(`[workflow] delivered "${resource.keyword}" to ${event.instagramId} (${event.type})`);
    return "handled";
  }
  await addLog(event.instagramId, "failed", resource.keyword);
  return failure === "config" ? "failed" : "handled";
}
