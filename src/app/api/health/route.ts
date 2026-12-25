import { NextResponse } from "next/server";
import { checkEnv, isEnvValid } from "@/lib/env";
import { getTokenStatus } from "@/lib/meta/token";

export const dynamic = "force-dynamic";

/** Health check — reports service liveness and environment configuration. */
export async function GET() {
  const env = checkEnv();

  return NextResponse.json({
    status: "ok",
    service: "ig-linkdm",
    time: new Date().toISOString(),
    env: {
      valid: isEnvValid(),
      missing: env.filter((item) => !item.set).map((item) => item.name),
    },
    token: await getTokenStatus(),
  });
}
