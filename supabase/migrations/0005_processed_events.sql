-- Idempotency for webhook events.
--
-- Meta re-delivers the same event (retries/duplicates). Recording each event ID
-- lets us process it exactly once — preventing double DMs and the
-- "comment is invalid for a private reply" error (one private reply per comment).
create table if not exists public.processed_events (
  event_id   text primary key,
  created_at timestamptz not null default now()
);

alter table public.processed_events enable row level security;
