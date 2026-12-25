-- Optional exact-match keywords.
--
-- When exact_match is true, the keyword fires only when the message is exactly
-- the keyword (e.g. "site"), not when it appears inside a longer sentence.
-- Default false keeps the existing whole-word matching.
alter table public.resources add column if not exists exact_match boolean not null default false;
