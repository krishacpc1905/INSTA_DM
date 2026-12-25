/**
 * Delete logs, processed event IDs and delivery claims older than the retention
 * window (LOG_RETENTION_DAYS, default 7 days).
 *
 * The daily Vercel Cron job does the same; use this if you host elsewhere.
 * Usage: npm run purge
 */
import { config } from "dotenv";
config({ path: ".env.local" });

import { purgeOldData } from "../src/lib/repositories";

async function main() {
  try {
    const { days, logs, events, claims } = await purgeOldData();
    console.log(
      `[purge] removed ${logs} logs, ${events} processed events and ${claims} delivery claims older than ${days} days.`,
    );
  } catch (err) {
    console.error("[purge] failed:", err instanceof Error ? err.message : err);
    process.exit(1);
  }
}

main();
