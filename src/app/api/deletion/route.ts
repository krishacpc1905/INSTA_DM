import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { parseSignedRequest } from "@/lib/meta/signed-request";
import { deleteUserData } from "@/lib/repositories";

export const dynamic = "force-dynamic";

/**
 * Meta Data Deletion Request callback.
 *
 * Meta POSTs `signed_request` (form-encoded). We verify it with the app secret,
 * erase the user's data, and return the required { url, confirmation_code } JSON
 * pointing at a status page.
 */
export async function POST(req: NextRequest) {
  const secret = process.env.META_APP_SECRET;
  if (!secret) {
    console.error("[deletion] META_APP_SECRET is not configured");
    return new NextResponse("Server not configured", { status: 500 });
  }

  let signedRequest: FormDataEntryValue | null;
  try {
    signedRequest = (await req.formData()).get("signed_request");
  } catch {
    return new NextResponse("Invalid request body", { status: 400 });
  }
  if (typeof signedRequest !== "string") {
    return new NextResponse("Missing signed_request", { status: 400 });
  }

  const data = parseSignedRequest(signedRequest, secret);
  if (!data?.user_id) {
    return new NextResponse("Invalid signed_request", { status: 401 });
  }

  try {
    await deleteUserData(data.user_id);
  } catch (err) {
    // Never confirm a deletion that didn't happen. The erase is safe to repeat.
    const { message } = err as { message?: string };
    console.error("[deletion] failed to delete user data:", message ?? err);
    return new NextResponse("Deletion failed, please try again", { status: 500 });
  }

  return NextResponse.json({
    url: `${req.nextUrl.origin}/deletion`,
    confirmation_code: crypto.randomUUID(),
  });
}
