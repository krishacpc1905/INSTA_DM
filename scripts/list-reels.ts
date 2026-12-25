/**
 * List recent reels and posts with the ID to put in `resources.media_id`.
 *
 * Usage: npm run reels       (25 newest reels and posts)
 *        npm run reels 10    (10 newest reels only)
 * Requires META_ACCESS_TOKEN in .env.local.
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

type Media = {
  id: string;
  caption?: string;
  media_product_type?: string;
  permalink?: string;
  timestamp?: string;
};

const token = process.env.META_ACCESS_TOKEN?.trim() ?? "";
// Unified Login tokens (EAA...) only work on graph.facebook.com.
const host =
  process.env.META_GRAPH_HOST ||
  (token.startsWith("EAA") ? "graph.facebook.com" : "graph.instagram.com");
const version = process.env.META_GRAPH_VERSION || "v26.0";

async function get<T>(path: string): Promise<T[]> {
  const res = await fetch(`https://${host}/${version}/${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(15_000),
  });
  const json = (await res.json()) as { data?: T[]; error?: { message?: string } };
  if (!res.ok) throw new Error(json.error?.message ?? `HTTP ${res.status}`);
  return json.data ?? [];
}

async function main() {
  const arg = process.argv[2];
  const count = Number(arg);
  if (arg !== undefined && !(Number.isInteger(count) && count > 0)) {
    throw new Error("the number of reels must be a whole number, e.g. npm run reels 10");
  }

  if (!token) throw new Error("META_ACCESS_TOKEN is missing in .env.local");

  let account = "me";
  if (host === "graph.facebook.com") {
    const accounts = await get<{ id: string }>("me/assigned_instagram_accounts?fields=id");
    const configured = process.env.IG_BUSINESS_ACCOUNT_ID?.trim();
    const match = accounts.find((a) => a.id === configured) ?? accounts[0];
    if (!match) throw new Error("this token has no Instagram account assigned");
    account = match.id;
  }

  // Posts are mixed in with reels, so fetch the maximum when only reels are wanted.
  const latest = await get<Media>(
    `${account}/media?fields=id,caption,media_product_type,permalink,timestamp&limit=${arg ? 100 : 25}`,
  );
  const media = arg
    ? latest.filter((m) => m.media_product_type === "REELS").slice(0, count)
    : latest;
  if (media.length === 0) console.log("No reels or posts found.");
  for (const m of media) {
    const kind = m.media_product_type === "REELS" ? "REEL" : "POST";
    const caption = (m.caption ?? "(no caption)").replace(/\s+/g, " ").slice(0, 60);
    console.log(`${kind}  ${m.timestamp?.slice(0, 10)}  ID: ${m.id}\n      ${caption}\n      ${m.permalink}\n`);
  }
}

main().catch((err) => {
  console.error("[reels] failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
