-- Optional DM-only keywords.
--
-- When dm_only is true, the keyword fires only on direct messages, never on
-- comments — useful for enquiry keywords (e.g. "site"). Default false keeps the
-- existing behavior (works on comments and DMs).
alter table public.resources add column if not exists dm_only boolean not null default false;
