-- Custom per-keyword DM body.
--
-- When `message` is set, the whole DM is sent verbatim (any text, multiple
-- links, your own wording) and the title/url template is ignored. When null,
-- the default greeting + "{title}: {url}" template is used.
alter table public.resources add column if not exists message text;

-- resource_url is optional when a custom message is used instead.
alter table public.resources alter column resource_url drop not null;
