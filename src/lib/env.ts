/**
 * Central list of environment variables the service needs to run.
 *
 * The landing page and the /api/health route use this to report whether the
 * deployment is fully configured. Nothing here throws — validation is
 * reported, not enforced, so the site stays up even when a value is missing.
 */

export type EnvRequirement = {
  name: string;
  /** What this variable is for — shown on the status page. */
  description: string;
  /** Public (NEXT_PUBLIC_*) values are safe to expose to the browser. */
  public?: boolean;
};

export const REQUIRED_ENV: readonly EnvRequirement[] = [
  { name: "NEXT_PUBLIC_SUPABASE_URL", description: "Supabase project URL", public: true },
  { name: "SUPABASE_SERVICE_ROLE_KEY", description: "Supabase service role key (server-only)" },
  { name: "META_APP_SECRET", description: "Meta app secret for webhook signature checks" },
  { name: "META_VERIFY_TOKEN", description: "Token used to verify the Meta webhook subscription" },
  { name: "META_ACCESS_TOKEN", description: "Instagram Messaging API access token" },
  { name: "IG_BUSINESS_ACCOUNT_ID", description: "Instagram business account ID that receives events" },
  { name: "CRON_SECRET", description: "Protects the daily maintenance endpoint" },
] as const;

export type EnvStatus = {
  name: string;
  description: string;
  public: boolean;
  set: boolean;
};

/** Returns the set/missing status of every required variable. */
export function checkEnv(): EnvStatus[] {
  return REQUIRED_ENV.map((item) => ({
    name: item.name,
    description: item.description,
    public: Boolean(item.public),
    set: Boolean(process.env[item.name]?.trim()),
  }));
}

/** True when every required variable is present. */
export function isEnvValid(): boolean {
  return checkEnv().every((item) => item.set);
}
