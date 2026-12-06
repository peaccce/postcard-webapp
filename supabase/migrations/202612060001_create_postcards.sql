create extension if not exists pgcrypto;

create type public.postcard_status as enum ('draft', 'published');

create table public.postcards (
  id uuid primary key default gen_random_uuid(),
  public_slug text not null unique,
  edit_token_hash text not null,
  status public.postcard_status not null default 'draft',
  editor_stage text not null default 'front',
  photo_path text,
  photo_name text,
  photo_type text,
  front_caption text not null default '',
  message text not null default '',
  sender_name text not null default '',
  recipient_name text not null default '',
  published_at timestamptz,
  opened_at timestamptz,
  open_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint postcards_public_slug_format check (public_slug ~ '^[A-Za-z0-9_-]{20,64}$'),
  constraint postcards_edit_token_hash_format check (edit_token_hash ~ '^[a-f0-9]{64}$'),
  constraint postcards_editor_stage_value check (editor_stage in ('front', 'back', 'preview')),
  constraint postcards_front_caption_length check (char_length(front_caption) <= 30),
  constraint postcards_message_length check (char_length(message) <= 160),
  constraint postcards_sender_name_length check (char_length(sender_name) <= 20),
  constraint postcards_recipient_name_length check (char_length(recipient_name) <= 40)
);

create index postcards_status_public_slug_idx on public.postcards (status, public_slug);

create function public.set_postcards_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger set_postcards_updated_at
before update on public.postcards
for each row execute function public.set_postcards_updated_at();

alter table public.postcards enable row level security;
revoke all on table public.postcards from anon, authenticated;
grant select, insert, update, delete on table public.postcards to service_role;

create function public.mark_postcard_opened(p_id uuid)
returns void
language sql
set search_path = ''
as $$
  update public.postcards
  set opened_at = now(), open_count = open_count + 1
  where id = p_id and status = 'published';
$$;

revoke all on function public.mark_postcard_opened(uuid) from public, anon, authenticated;
grant execute on function public.mark_postcard_opened(uuid) to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'postcard-photos',
  'postcard-photos',
  false,
  15728640,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
