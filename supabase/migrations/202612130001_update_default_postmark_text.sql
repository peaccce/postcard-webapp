alter table public.postcards
  alter column stamp_design set default '{"template":"classic","topText":"POSTCARD","mainText":"24","bottomText":"MOMENTS","postmark":{"applied":false,"text":"沿途邮局","date":"","color":"red"}}'::jsonb;
