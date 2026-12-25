/** Types for the Instagram webhook payload and our normalized view of it. */

// ---- Raw Meta payload (partial — only the fields we consume) ----

export type MetaWebhookBody = {
  object: string;
  entry?: MetaEntry[];
};

export type MetaEntry = {
  id: string;
  time?: number;
  /** Direct-message events. */
  messaging?: MetaMessaging[];
  /** Comment (and other change-based) events. */
  changes?: MetaChange[];
};

export type MetaMessaging = {
  sender?: { id: string };
  recipient: { id: string };
  timestamp?: number;
  message?: {
    mid: string;
    text?: string;
    is_echo?: boolean;
  };
};

export type MetaChange = {
  field: string;
  value: MetaCommentValue;
};

export type MetaCommentValue = {
  id: string;
  text?: string;
  from?: { id: string };
  media?: { id: string };
  /** Present when this comment is a REPLY to another comment (nested). */
  parent_id?: string;
};

// ---- Normalized event used by the rest of the app ----

export type NormalizedEventType = "comment" | "message";

export type NormalizedEvent = {
  type: NormalizedEventType;
  /** The Instagram account the webhook was delivered for (ours). */
  accountId: string | null;
  /** Stable event ID (comment id or message mid) — used to de-duplicate retries. */
  eventId: string | null;
  /** Instagram-scoped ID of the sender/commenter. */
  instagramId: string;
  /** Message or comment text (may be empty). */
  text: string;
  /** Comment ID — used to reply publicly. Null for DMs. */
  commentId: string | null;
  /** Parent comment ID when this is a reply-to-a-comment (nested). Null otherwise. */
  parentId: string | null;
  /** ID of the reel/post the comment is on. Null for DMs. Used for reel scoping. */
  mediaId: string | null;
};
