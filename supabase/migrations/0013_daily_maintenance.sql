-- Việc chạy mỗi sáng (gọi từ /api/cron/hang-ngay bằng khoá server):
-- tin đã đủ người qua ngày làm -> Đã xong + nhắc chủ ruộng chấm sao; tin chưa đủ người qua ngày -> Đã qua ngày.
-- File riêng vì dùng giá trị 'expired' vừa thêm ở 0012.
create or replace function public.daily_maintenance()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  today date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
  n_done int; n_expired int; n_rate int;
begin
  -- Tin có người được chọn mà đã qua ngày làm: coi như đã làm xong
  with d as (
    update public.jobs j set status = 'done'
     where j.status in ('filled', 'open') and j.work_date < today
       and exists (select 1 from public.applications a where a.job_id = j.id and a.status = 'chosen')
    returning j.id, j.owner_id
  ), n as (
    insert into public.notifications (user_id, kind, title, body, url, job_id, dedupe)
    select d.owner_id, 'rate_reminder', '⭐ Chấm sao người làm',
           'Việc ' || public.job_brief(j) || ' đã xong. Chấm sao giúp bà con chọn người làm kỹ.',
           '/viec-cua-toi?tin=' || d.id, d.id, 'rate:' || d.id
      from d join public.jobs j on j.id = d.id
     where exists (select 1 from public.profiles p where p.id = d.owner_id and not p.is_banned)
    on conflict (user_id, dedupe) do nothing
    returning 1
  )
  select (select count(*) from d), (select count(*) from n) into n_done, n_rate;

  -- Tin chưa ai được chọn mà đã qua ngày
  update public.jobs set status = 'expired'
   where status in ('open', 'filled') and work_date < today;
  get diagnostics n_expired = row_count;

  -- Xoá log lỗi cũ hơn 60 ngày
  delete from public.app_errors where created_at < now() - interval '60 days';

  return jsonb_build_object('done', n_done, 'expired', n_expired, 'rate_reminders', n_rate);
end $$;
revoke all on function public.daily_maintenance() from public, anon, authenticated;
