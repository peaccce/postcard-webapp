create type public.postcard_link_status as enum ('active', 'revoked');

create table public.postcard_public_links (
  id uuid primary key default gen_random_uuid(),
  postcard_id uuid not null references public.postcards(id) on delete cascade,
  public_slug text not null unique,
  status public.postcard_link_status not null default 'active',
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  constraint postcard_public_links_slug_format check (public_slug ~ '^[A-Za-z0-9_-]{20,64}$')
);

create unique index postcard_public_links_one_active_idx
on public.postcard_public_links (postcard_id)
where status = 'active';

create index postcard_public_links_postcard_idx
on public.postcard_public_links (postcard_id, created_at desc);

insert into public.postcard_public_links (postcard_id, public_slug, status, created_at)
select id, public_slug, 'active', coalesce(published_at, created_at)
from public.postcards
where status = 'published'
on conflict (public_slug) do nothing;

alter table public.postcard_public_links enable row level security;
revoke all on table public.postcard_public_links from public, anon, authenticated;
grant select, insert, update, delete on table public.postcard_public_links to service_role;
