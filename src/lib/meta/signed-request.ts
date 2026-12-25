import crypto from "node:crypto";

/**
 * Parse and verify Meta's `signed_request` (used by the Data Deletion callback).
 *
 * Format: `<base64url signature>.<base64url payload>`. The signature is an
 * HMAC-SHA256 of the payload string using the app secret. Returns the decoded
 * payload only if the signature is valid, otherwise null.
 */
export type SignedRequest = {
  user_id?: string;
  algorithm?: string;
  issued_at?: number;
};

export function parseSignedRequest(signedRequest: string, appSecret: string): SignedRequest | null {
  const [encodedSig, payload] = signedRequest.split(".");
  if (!encodedSig || !payload) return null;

  const sig = Buffer.from(encodedSig, "base64url");
  const expected = crypto.createHmac("sha256", appSecret).update(payload).digest();
  if (sig.length !== expected.length || !crypto.timingSafeEqual(sig, expected)) return null;

  try {
    return JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as SignedRequest;
  } catch {
    return null;
  }
}
