-- Delivery claims, refreshed access token, and resource sanity checks.

-- One row per (user, keyword) being delivered. Stops two simultaneous comments
-- from both passing the anti-spam check and sending two DMs.
create table if not exists public.delivery_claims (
  instagram_id text        not null,
  keyword      text        not null,
  claimed_at   timestamptz not null default now(),
  primary key (instagram_id, keyword)
);

alter table public.delivery_claims enable row level security;

-- Returns true for exactly one caller until the claim is p_minutes old.
create or replace function public.claim_delivery(
  p_instagram_id text,
  p_keyword      text,
  p_minutes      integer
) returns boolean
language plpgsql
set search_path = ''
as $$
begin
  insert into public.delivery_claims as c (instagram_id, keyword, claimed_at)
  values (p_instagram_id, p_keyword, now())
  on conflict (instagram_id, keyword) do update
    set claimed_at = now()
    where c.claimed_at < now() - make_interval(mins => p_minutes);
  return found;
end;
$$;

revoke execute on function public.claim_delivery(text, text, integer) from public, anon, authenticated;
grant execute on function public.claim_delivery(text, text, integer) to service_role;

-- The Instagram token after its latest refresh. Only the service-role key can
-- read it: RLS is on with no policies.
create table if not exists public.api_tokens (
  id           text primary key,
  access_token text        not null,
  source_hash  text        not null,
  expires_at   timestamptz not null,
  updated_at   timestamptz not null default now()
);

alter table public.api_tokens enable row level security;

-- Reject resources that can't work: blank keywords, stray spaces around the
-- keyword, or nothing to send. "not valid" leaves existing rows alone, but they
-- must be corrected the next time they are edited.
alter table public.resources drop constraint if exists resources_keyword_trimmed;
alter table public.resources add constraint resources_keyword_trimmed
  check (keyword <> '' and keyword = btrim(keyword, E' \t\r\n')) not valid;

alter table public.resources drop constraint if exists resources_has_content;
alter table public.resources add constraint resources_has_content
  check (btrim(coalesce(message, '')) <> '' or btrim(coalesce(resource_url, '')) <> '') not valid;
