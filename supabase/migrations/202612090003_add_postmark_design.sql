alter table public.postcards
  alter column stamp_design set default '{"template":"classic","topText":"POSTCARD","mainText":"24","bottomText":"MOMENTS","postmark":{"applied":false,"text":"想念邮局","date":"","color":"red"}}'::jsonb;

update public.postcards
set stamp_design = stamp_design || jsonb_build_object(
  'postmark',
  jsonb_build_object('applied', false, 'text', '想念邮局', 'date', '', 'color', 'red')
)
where not (stamp_design ? 'postmark');
