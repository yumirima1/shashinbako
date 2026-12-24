-- 休み中に Supabase の無料プランが止まるのを防ぐ。本番の SQL Editor で一度だけ流す（手元の PostgreSQL には pg_cron がないので、migrations には入れない）
-- 4時間ごとに、サイトと同じ入り口から今週のお題を読む。<ref> はプロジェクトの番号、origin はサイトの住所に替える
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
select cron.schedule('shashinbako-awake', '17 */4 * * *', $$
  select net.http_post(
    url := 'https://<ref>.supabase.co/functions/v1/api/theme',
    headers := '{"content-type":"application/json","origin":"https://yumirima1.github.io"}'::jsonb,
    body := '{}'::jsonb, timeout_milliseconds := 20000)
$$);
-- 動いた記録は30日で消す
select cron.schedule('shashinbako-awake-log', '40 3 * * *', $$ delete from cron.job_run_details where end_time < now() - interval '30 days' $$);
