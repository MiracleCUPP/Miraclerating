-- Автосинхронизация FACEIT турниров с сайтом.
-- Запустить один раз в Supabase SQL Editor.
-- Функция sync-faceit должна быть задеплоена с --no-verify-jwt.

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Если задача уже была создана, удаляем её перед пересозданием.
do $$
begin
  if exists (select 1 from cron.job where jobname = 'sync-faceit-every-minute') then
    perform cron.unschedule('sync-faceit-every-minute');
  end if;
end $$;

select cron.schedule(
  'sync-faceit-every-minute',
  '* * * * *',
  $$
  select net.http_post(
    url := 'https://eubwpzbcfhippybvzskk.supabase.co/functions/v1/sync-faceit',
    headers := '{"Content-Type":"application/json","x-sync-secret":"REPLACE_WITH_SYNC_FACEIT_SECRET"}'::jsonb,
    body := '{}'::jsonb
  );
  $$
);

-- Проверка:
-- select jobid, jobname, schedule, active from cron.job where jobname = 'sync-faceit-every-minute';
