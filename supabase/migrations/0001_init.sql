-- IG LinkDM schema
-- Three tables only: users, resources, logs.

-- Users who have interacted with the bot. Keyed by their Instagram ID.
-- No username, no follow state — the minimum needed to message and rate-limit.
create table if not exists public.users (
  instagram_id     text primary key,
  created_at       timestamptz not null default now(),
  last_interaction timestamptz not null default now()
);

-- Deliverable resources, looked up dynamically by keyword/emoji.
create table if not exists public.resources (
  keyword      text primary key,
  title        text        not null,
  resource_url text        not null,
  active       boolean     not null default true
);

-- Append-only event log.
create table if not exists public.logs (
  id           bigint generated always as identity primary key,
  instagram_id text        not null,
  keyword      text,
  status       text        not null,
  timestamp    timestamptz not null default now()
);

create index if not exists logs_instagram_id_idx on public.logs (instagram_id);

-- The service connects with the service-role key, which bypasses RLS.
-- Enabling RLS with no policies keeps the anon/public keys from reading data.
alter table public.users     enable row level security;
alter table public.resources enable row level security;
alter table public.logs      enable row level security;
