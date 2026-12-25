/** Row shapes for the three Supabase tables. */

export type User = {
  instagram_id: string;
  created_at: string;
  last_interaction: string;
};

export type Resource = {
  keyword: string;
  title: string;
  /** Single link used by the default template. Optional when `message` is set. */
  resource_url: string | null;
  active: boolean;
  /** When set, the keyword only fires on comments on this specific reel/post. */
  media_id: string | null;
  /** Full custom DM body. When set, it is sent verbatim (template is ignored). */
  message: string | null;
  /** When true, the keyword fires only on direct messages, never on comments. */
  dm_only: boolean;
  /** When true, only an exact message (just the keyword) matches, not a sentence. */
  exact_match: boolean;
};

/** Log statuses written by the workflow. */
export type LogStatus = "delivered" | "duplicate" | "failed";
