grant select, insert, update, delete on table public.postcards to service_role;
grant execute on function public.mark_postcard_opened(uuid) to service_role;
