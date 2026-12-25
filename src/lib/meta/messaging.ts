import { getAccessToken } from "@/lib/meta/token";

/**
 * Meta Instagram Messaging service.
 *
 * The single place that talks to the Graph API. It only transports messages —
 * no business logic (who to message, what copy to use) belongs here.
 */

// This app uses the Instagram-login API ("Manage messaging & content on
// Instagram"), whose host is graph.instagram.com. Override with META_GRAPH_HOST
// if you use the Facebook-Page-linked flow (graph.facebook.com).
const GRAPH_VERSION = process.env.META_GRAPH_VERSION || "v26.0";
const GRAPH_HOST = process.env.META_GRAPH_HOST || "graph.instagram.com";
const GRAPH_BASE = `https://${GRAPH_HOST}/${GRAPH_VERSION}`;

const MAX_ATTEMPTS = 4;
const RETRY_DELAY_MS = 300;
const RATE_LIMIT_DELAY_MS = 2000;
const REQUEST_TIMEOUT_MS = 15_000;

// Meta/Instagram rate-limit error codes. These come back as HTTP 400/403 (i.e.
// < 500) but ARE retryable — the request will succeed once the window resets.
const RATE_LIMIT_CODES = new Set([4, 9, 17, 32, 613, 80004, 80007]);

/**
 * Why a Graph API call failed:
 *  - transient: network, 5xx or rate limit — worth trying again later
 *  - config:    our token or permissions are wrong — nothing the user can fix
 *  - refused:   Instagram rejected this particular message or recipient
 */
export type MetaErrorKind = "transient" | "config" | "refused";

export class MetaApiError extends Error {
  constructor(
    message: string,
    readonly kind: MetaErrorKind,
  ) {
    super(message);
    this.name = "MetaApiError";
  }
}

function classify(status: number, code: number | null, subcode: number | null): MetaErrorKind {
  if (status >= 500 || status === 429 || RATE_LIMIT_CODES.has(code ?? -1)) return "transient";
  // Code 10 with a subcode is about the recipient (e.g. outside the messaging
  // window); without one it is a missing app permission.
  if (code === 10) return subcode === null ? "config" : "refused";
  if (status === 401 || code === 190 || code === 102 || code === 3) return "config";
  if (code !== null && code >= 200 && code <= 299) return "config";
  return "refused";
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function errorField(json: unknown, field: "code" | "error_subcode"): number | null {
  if (json && typeof json === "object" && "error" in json) {
    const code = (json as { error?: Record<string, unknown> }).error?.[field];
    return typeof code === "number" ? code : null;
  }
  return null;
}

function extractError(json: unknown): string | null {
  if (json && typeof json === "object" && "error" in json) {
    const err = (json as { error?: { message?: string; code?: number; error_subcode?: number } })
      .error;
    if (err?.message) {
      const parts = [err.message];
      if (err.code != null) parts.push(`code ${err.code}`);
      if (err.error_subcode != null) parts.push(`subcode ${err.error_subcode}`);
      return parts.join(" | ");
    }
  }
  return null;
}

/**
 * POST to the Graph API with retry on network/5xx errors; no retry on 4xx.
 * The access token is sent as a Bearer header (never in the URL) so it can't
 * leak into request logs.
 */
async function graphPost(path: string, body: Record<string, unknown>): Promise<unknown> {
  const token = await getAccessToken();
  if (!token) throw new MetaApiError("META_ACCESS_TOKEN is not configured", "config");

  const url = `${GRAPH_BASE}/${path}`;
  let lastError = new MetaApiError("Meta API request failed", "transient");

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    let res: Response;
    try {
      res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (err) {
      // Network failure — retry.
      lastError = new MetaApiError(err instanceof Error ? err.message : String(err), "transient");
      if (attempt < MAX_ATTEMPTS) await sleep(RETRY_DELAY_MS * attempt);
      continue;
    }

    const json = await res.json().catch(() => ({}));
    if (res.ok) return json;

    const message = extractError(json) ?? res.statusText;
    const code = errorField(json, "code");
    const kind = classify(res.status, code, errorField(json, "error_subcode"));
    const error = new MetaApiError(`Meta API ${res.status}: ${message}`, kind);

    // Retry rate limits (with a longer backoff) and 5xx; other 4xx are permanent
    // client errors that won't succeed on retry.
    if (kind !== "transient") throw error;

    lastError = error;
    const rateLimited = res.status === 429 || RATE_LIMIT_CODES.has(code ?? -1);
    if (attempt < MAX_ATTEMPTS) {
      await sleep((rateLimited ? RATE_LIMIT_DELAY_MS : RETRY_DELAY_MS) * attempt);
    }
  }

  throw lastError;
}

function messagesPath(): string {
  const id = process.env.IG_BUSINESS_ACCOUNT_ID;
  if (!id) throw new MetaApiError("IG_BUSINESS_ACCOUNT_ID is not configured", "config");
  return `${id}/messages`;
}

/** Send a plain-text DM. */
export async function sendText(recipientId: string, text: string): Promise<unknown> {
  return graphPost(messagesPath(), {
    recipient: { id: recipientId },
    message: { text },
  });
}

/** Post a public reply beneath a comment. */
export async function replyToComment(commentId: string, message: string): Promise<unknown> {
  return graphPost(`${commentId}/replies`, { message });
}

/**
 * Send a private reply DM to a comment. This is the only sanctioned way to DM
 * someone who commented but hasn't messaged the account first (within 7 days of
 * the comment). Addressed by comment_id rather than the user's ID.
 */
export async function sendPrivateReply(commentId: string, text: string): Promise<unknown> {
  return graphPost(messagesPath(), {
    recipient: { comment_id: commentId },
    message: { text },
  });
}
