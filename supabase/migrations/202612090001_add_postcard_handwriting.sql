alter table public.postcards
  add column if not exists message_mode text not null default 'text',
  add column if not exists handwriting jsonb not null default '[]'::jsonb;

alter table public.postcards
  add constraint postcards_message_mode_value check (message_mode in ('text', 'handwriting')),
  add constraint postcards_handwriting_array check (jsonb_typeof(handwriting) = 'array'),
  add constraint postcards_handwriting_size check (octet_length(handwriting::text) <= 500000);
