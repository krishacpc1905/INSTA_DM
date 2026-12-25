/**
 * Manually erase a single user's data (logs + users row).
 *
 * For honoring a GDPR/CCPA erasure request that arrives outside Meta's
 * automated deletion callback.
 * Usage: npm run delete-user -- <instagram_id>
 */
import { config } from "dotenv";
config({ path: ".env.local" });

import { deleteUserData } from "../src/lib/repositories";

async function main() {
  const instagramId = process.argv[2];
  if (!instagramId) {
    console.error("Usage: npm run delete-user -- <instagram_id>");
    process.exit(1);
  }

  try {
    await deleteUserData(instagramId);
    console.log(`[delete-user] erased all data for ${instagramId}.`);
  } catch (err) {
    console.error("[delete-user] failed:", err instanceof Error ? err.message : err);
    process.exit(1);
  }
}

main();
