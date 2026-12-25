/**
 * Seed example resources into Supabase.
 *
 * Usage: npm run seed
 * Requires NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local.
 */
import { config } from "dotenv";
config({ path: ".env.local" });

import { getSupabase } from "../src/lib/supabase";
import type { Resource } from "../src/types/db";

const RESOURCES: Resource[] = [
  {
    keyword: "guide",
    title: "The Complete Guide",
    resource_url: "https://www.notion.so/example-guide",
    active: true,
    media_id: null,
    message: null,
    dm_only: false,
    exact_match: false,
  },
  {
    keyword: "prompt",
    title: "Prompt Pack (PDF)",
    resource_url: "https://example.com/prompt-pack.pdf",
    active: true,
    media_id: null,
    message: null,
    dm_only: false,
    exact_match: false,
  },
  {
    keyword: "website",
    title: "Website Template",
    resource_url: "https://drive.google.com/example-website-template",
    active: true,
    media_id: null,
    message: null,
    dm_only: false,
    exact_match: false,
  },
  {
    keyword: "🔥",
    title: "Secret Resource",
    resource_url: "https://example.com/secret",
    active: true,
    media_id: null,
    message: null,
    dm_only: false,
    exact_match: false,
  },
];

async function main() {
  const supabase = getSupabase();
  const { error } = await supabase
    .from("resources")
    .upsert(RESOURCES, { onConflict: "keyword" });

  if (error) {
    console.error("[seed] failed:", error.message);
    process.exit(1);
  }

  console.log(`[seed] upserted ${RESOURCES.length} resources:`);
  for (const r of RESOURCES) {
    console.log(`  ${r.keyword} → ${r.title}`);
  }
}

main();
