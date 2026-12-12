alter table public.postcards
  add column if not exists stamp_design jsonb not null default '{"template":"classic","topText":"POSTCARD","mainText":"24","bottomText":"MOMENTS","postmark":{"applied":false,"text":"想念邮局","date":"","color":"red"}}'::jsonb;

alter table public.postcards
  add constraint postcards_stamp_design_object check (jsonb_typeof(stamp_design) = 'object'),
  add constraint postcards_stamp_design_size check (octet_length(stamp_design::text) <= 4000);
