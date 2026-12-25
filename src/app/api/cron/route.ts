import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { refreshAccessToken } from "@/lib/meta/token";
import { purgeOldData } from "@/lib/repositories";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function isAuthorized(header: string | null, secret: string): boolean {
  const digest = (value: string) => crypto.createHash("sha256").update(value).digest();
  return crypto.timingSafeEqual(digest(header ?? ""), digest(`Bearer ${secret}`));
}

/**
 * Daily maintenance, called by Vercel Cron (see vercel.json): purge old data and
 * keep the Instagram token alive. Returns 500 if either task fails so the run
 * shows up as failed in Vercel.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    console.error("[cron] CRON_SECRET is not configured");
    return new NextResponse("Server not configured", { status: 500 });
  }
  if (!isAuthorized(req.headers.get("authorization"), secret)) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  const [purge, token] = await Promise.allSettled([purgeOldData(), refreshAccessToken()]);
  for (const result of [purge, token]) {
    if (result.status === "rejected") {
      console.error("[cron]", result.reason instanceof Error ? result.reason.message : result.reason);
    }
  }

  const ok = purge.status === "fulfilled" && token.status === "fulfilled";
  return NextResponse.json(
    {
      ok,
      purge: purge.status === "fulfilled" ? purge.value : "failed",
      token: token.status === "fulfilled" ? token.value : "failed",
    },
    { status: ok ? 200 : 500 },
  );
}
