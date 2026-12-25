import { getSupabase } from "@/lib/supabase";

const TOKEN_ID = "instagram";

export type StoredToken = {
  access_token: string;
  /** Hash of the META_ACCESS_TOKEN this one was refreshed from. */
  source_hash: string;
  expires_at: string;
  updated_at: string;
};

/** The last refreshed token, or null when none is stored. Throws on DB errors. */
export async function readStoredToken(): Promise<StoredToken | null> {
  const { data, error } = await getSupabase()
    .from("api_tokens")
    .select("access_token, source_hash, expires_at, updated_at")
    .eq("id", TOKEN_ID)
    .maybeSingle();
  if (error) throw new Error(`reading stored token failed: ${error.message}`);
  return data as StoredToken | null;
}

export async function saveStoredToken(token: StoredToken): Promise<void> {
  const { error } = await getSupabase()
    .from("api_tokens")
    .upsert({ id: TOKEN_ID, ...token }, { onConflict: "id" });
  if (error) throw new Error(`saving refreshed token failed: ${error.message}`);
}
