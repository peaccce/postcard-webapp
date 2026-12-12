alter table public.postcards
  add column if not exists layout_orientation text not null default 'landscape';

alter table public.postcards
  add constraint postcards_layout_orientation_value check (layout_orientation in ('landscape', 'portrait'));
