import { after, NextRequest, NextResponse } from "next/server";
import { verifyMetaSignature } from "@/lib/meta/signature";
import { parseWebhook } from "@/lib/webhook";
import { processEvents } from "@/lib/workflow";
import type { MetaWebhookBody } from "@/types/webhook";

export const dynamic = "force-dynamic";

/** Leaves room for retries in the background after Meta got its 200. */
export const maxDuration = 300;

/**
 * Webhook verification handshake.
 * Meta calls this once with hub.mode/hub.verify_token/hub.challenge.
 */
export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const mode = params.get("hub.mode");
  const token = params.get("hub.verify_token");
  const challenge = params.get("hub.challenge");

  if (mode === "subscribe" && token && token === process.env.META_VERIFY_TOKEN) {
    return new NextResponse(challenge ?? "", { status: 200 });
  }
  return new NextResponse("Forbidden", { status: 403 });
}

/**
 * Receive Instagram events. Verifies the signature, normalizes the payload,
 * and stores/updates each user. Always acknowledges quickly with a 200 so Meta
 * does not retry; per-event failures are logged but never crash the request.
 */
export async function POST(req: NextRequest) {
  const raw = await req.text();
  const secret = process.env.META_APP_SECRET;

  if (!secret) {
    console.error("[webhook] META_APP_SECRET is not configured");
    return new NextResponse("Server not configured", { status: 500 });
  }

  if (!verifyMetaSignature(raw, req.headers.get("x-hub-signature-256"), secret)) {
    return new NextResponse("Invalid signature", { status: 401 });
  }

  let body: MetaWebhookBody;
  try {
    body = JSON.parse(raw) as MetaWebhookBody;
  } catch {
    return new NextResponse("Invalid JSON", { status: 400 });
  }

  if (body.object !== "instagram") {
    return NextResponse.json({ ok: true, ignored: body.object });
  }

  const events = parseWebhook(body);

  // Acknowledge Meta IMMEDIATELY so it never times out (~5s) and re-delivers the
  // same event. The actual work runs in the background via after(); duplicate
  // deliveries are still guarded by the processed_events de-dup table.
  if (events.length > 0) after(() => processEvents(events));

  return NextResponse.json({ ok: true, received: events.length });
}
