-- Deploy v1, tuần 2: đồng ý điều khoản, ghi lỗi app, tin quá ngày, nhắc việc hằng ngày.

-- 1. Đồng ý Điều khoản + Chính sách quyền riêng tư (Nghị định 13/2023: lưu lại thời điểm và phiên bản)
alter table public.profiles
  add column terms_version text,
  add column terms_accepted_at timestamptz;

create or replace function public.accept_terms(p_version text)
returns void language sql security definer set search_path = public as $$
  update public.profiles
     set terms_version = left(p_version, 20), terms_accepted_at = now()
   where id = auth.uid() and (terms_version is distinct from left(p_version, 20));
$$;
revoke all on function public.accept_terms(text) from public, anon;
grant execute on function public.accept_terms(text) to authenticated;

-- 2. Ghi lỗi app (thay cho dịch vụ theo dõi lỗi bên ngoài ở bản đầu). Chỉ quản trị viên đọc.
create table public.app_errors (
  id bigint generated always as identity primary key,
  user_id uuid references public.profiles (id) on delete set null,
  path text,
  message text,
  digest text,
  user_agent text,
  created_at timestamptz not null default now()
);
create index app_errors_time_idx on public.app_errors (created_at desc);
alter table public.app_errors enable row level security;
create policy "app_errors: quản trị viên xem" on public.app_errors for select to authenticated using (public.is_admin());

create or replace function public.log_app_error(p_path text, p_message text, p_digest text, p_ua text)
returns void language plpgsql security definer set search_path = public as $$
begin
  -- Chặn spam: tối đa 30 lỗi / phút toàn hệ thống từ mỗi người (hoặc khách)
  if (select count(*) from public.app_errors
       where created_at > now() - interval '1 minute'
         and user_id is not distinct from auth.uid()) >= 30 then
    return;
  end if;
  insert into public.app_errors (user_id, path, message, digest, user_agent)
  values (auth.uid(), left(p_path, 300), left(p_message, 1000), left(p_digest, 100), left(p_ua, 300));
end $$;
revoke all on function public.log_app_error(text, text, text, text) from public;
grant execute on function public.log_app_error(text, text, text, text) to anon, authenticated;

-- 3. Tin quá ngày mà chưa đủ người: trạng thái riêng, không lẫn với "Đã xong"
alter type public.job_status add value if not exists 'expired';

-- 4. Thông báo không gửi trùng (nhắc việc mùa vụ, nhắc chấm sao chạy mỗi ngày)
alter table public.notifications add column dedupe text;
-- NULL không trùng nhau nên thông báo thường (không có dedupe) không bị ảnh hưởng
create unique index notifications_dedupe_idx on public.notifications (user_id, dedupe);

-- 5. Tin mới: mở thẳng trang chi tiết, có tiền công dạng số
create or replace function public.jobs_notify_new() returns trigger
language plpgsql security definer set search_path = public as $$
declare owner_name text; wage text;
begin
  if new.status <> 'open' then return null; end if;
  select coalesce(full_name, 'Chủ ruộng') into owner_name from public.profiles where id = new.owner_id;
  wage := case
    when new.wage_amount is not null then replace(to_char(new.wage_amount, 'FM999,999,999'), ',', '.') || 'đ'
    else new.wage_note
  end;
  insert into public.notifications (user_id, kind, title, body, url, job_id)
  select p.id, 'new_job', '🆕 Việc mới gần bạn: ' || public.job_brief(new),
         owner_name || coalesce(' · ' || wage, '') || ' · Chạm để xem và nhận việc',
         '/viec/' || new.id, new.id
    from public.profiles p
   where p.role = 'worker' and not p.is_banned and p.notify_new_jobs and p.id <> new.owner_id
     and (new.job_type = any (p.skills) or (new.job_type = 'viec_chung'))
     and (
       (p.lat is not null and new.lat is not null and public.km_between(p.lat, p.lng, new.lat, new.lng) <= p.notify_radius_km)
       or ((p.lat is null or new.lat is null) and lower(trim(p.commune)) = lower(trim(new.commune)))
     )
   limit 300;
  return null;
end $$;
