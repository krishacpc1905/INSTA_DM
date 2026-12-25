-- Optional per-reel scoping for keywords.
--
-- When media_id is set, that keyword only triggers on comments on that specific
-- reel/post. When null (the default), the keyword works on any post and via DM.
alter table public.resources add column if not exists media_id text;
