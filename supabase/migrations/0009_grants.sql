-- Let the service (service-role key) use its tables.
--
-- Newer Supabase projects no longer grant table access automatically, and the
-- bot then fails with "permission denied for table ...". Public keys (anon,
-- authenticated) are deliberately not granted anything.
grant usage on schema public to service_role;

grant select, insert, update, delete on
  public.users,
  public.resources,
  public.logs,
  public.processed_events,
  public.delivery_claims,
  public.api_tokens
to service_role;
