-- US-11: thông báo. Trigger tự tạo thông báo trong hộp thư; server gửi thông báo đẩy (web push) cho ai đã bật.

create table public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null,          -- new_job | applied | chosen | filled | withdrawn
  title text not null,
  body text,
  url text not null default '/trang-chu',
  job_id uuid references public.jobs (id) on delete cascade,
  read_at timestamptz,
  pushed_at timestamptz,       -- đã gửi thông báo đẩy (hoặc không cần gửi)
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_unpushed_idx on public.notifications (created_at) where pushed_at is null;

alter table public.notifications enable row level security;
create policy "notifications: xem của mình" on public.notifications
  for select to authenticated using (user_id = auth.uid());
create policy "notifications: đánh dấu đã đọc" on public.notifications
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant update (read_at) on public.notifications to authenticated;

-- Đăng ký thông báo đẩy của từng điện thoại
create table public.push_subscriptions (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  endpoint text not null unique check (char_length(endpoint) <= 1000),
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 100),
  created_at timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
create policy "push: tự quản lý của mình" on public.push_subscriptions
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Cài đặt: báo việc mới gần nhà, trong bán kính bao nhiêu km
alter table public.profiles
  add column notify_new_jobs boolean not null default true,
  add column notify_radius_km int not null default 10 check (notify_radius_km between 1 and 50);
grant update (notify_new_jobs, notify_radius_km) on public.profiles to authenticated;

-- Tiện ích
create or replace function public.job_brief(j public.jobs) returns text
language sql stable as $$
  select (case j.job_type
            when 'gat_lua' then 'Gặt lúa' when 'phun_thuoc' then 'Phun thuốc' when 'cay_dat' then 'Cày đất'
            when 'cuoc_liep' then 'Cuốc liếp' when 'hai_rau' then 'Hái rau' when 'hai_trai' then 'Hái trái cây'
            when 'khuan_vac' then 'Khuân vác' when 'cay_lua' then 'Cấy / sạ lúa' else 'Việc đồng áng' end)
         || ' ngày ' || to_char(j.work_date, 'DD/MM') || ' ở ' || j.commune;
$$;

create or replace function public.km_between(lat1 float8, lng1 float8, lat2 float8, lng2 float8) returns float8
language sql immutable as $$
  select 6371 * 2 * asin(sqrt(power(sin(radians(lat2 - lat1) / 2), 2)
       + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)));
$$;

create or replace function public.notify(p_user uuid, p_kind text, p_title text, p_body text, p_url text, p_job uuid)
returns void language sql security definer set search_path = public as $$
  insert into public.notifications (user_id, kind, title, body, url, job_id)
  select p_user, p_kind, p_title, p_body, p_url, p_job
   where exists (select 1 from public.profiles where id = p_user and not is_banned);
$$;
revoke all on function public.notify(uuid, text, text, text, text, uuid) from public, anon, authenticated;

-- Tin mới: báo người làm biết việc này, ở gần (trong bán kính họ chọn, hoặc cùng xã nếu thiếu vị trí)
create or replace function public.jobs_notify_new() returns trigger
language plpgsql security definer set search_path = public as $$
declare owner_name text;
begin
  if new.status <> 'open' then return null; end if;
  select coalesce(full_name, 'Chủ ruộng') into owner_name from public.profiles where id = new.owner_id;
  insert into public.notifications (user_id, kind, title, body, url, job_id)
  select p.id, 'new_job', '🆕 Việc mới gần bạn: ' || public.job_brief(new),
         owner_name || coalesce(' · ' || new.wage_note, '') || ' · Chạm để xem và nhận việc',
         '/trang-chu?loai=' || new.job_type, new.id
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
create trigger jobs_notify_new after insert on public.jobs
  for each row execute function public.jobs_notify_new();

-- Nhận việc / được chọn / rút
create or replace function public.applications_notify() returns trigger
language plpgsql security definer set search_path = public as $$
declare j public.jobs; wname text; oname text;
begin
  select * into j from public.jobs where id = new.job_id;
  select coalesce(full_name, 'Người làm') into wname from public.profiles where id = new.worker_id;
  select coalesce(full_name, 'Chủ ruộng') into oname from public.profiles where id = j.owner_id;
  if new.status = 'pending' and new.via = 'apply' and (tg_op = 'INSERT' or old.status in ('withdrawn', 'later')) then
    perform public.notify(j.owner_id, 'applied', '🙋 ' || wname || ' muốn nhận việc',
      public.job_brief(j) || ' · Chạm để chọn người', '/viec-cua-toi', j.id);
  elsif new.status = 'chosen' and (tg_op = 'INSERT' or old.status <> 'chosen') and coalesce(old.status, '') <> 'no_show' then
    perform public.notify(new.worker_id, 'chosen', '🎉 ' || oname || ' đã chọn bạn!',
      public.job_brief(j) || ' · Nhớ tới đúng giờ nhé', '/viec-toi-nhan', j.id);
  elsif tg_op = 'UPDATE' and new.status = 'withdrawn' and old.status = 'chosen' then
    perform public.notify(j.owner_id, 'withdrawn', '⚠️ ' || wname || ' báo không đi được',
      public.job_brief(j) || ' · Tin đã mở lại để tìm thêm người', '/viec-cua-toi', j.id);
  end if;
  return null;
end $$;
create trigger applications_notify after insert or update of status on public.applications
  for each row execute function public.applications_notify();

-- Đủ người: báo những ai đang chờ mà chưa được chọn
create or replace function public.jobs_notify_filled() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.status = 'open' and new.status = 'filled' then
    insert into public.notifications (user_id, kind, title, body, url, job_id)
    select a.worker_id, 'filled', 'Tin đã đủ người', public.job_brief(new) || ' · Lần sau nhé, còn nhiều việc khác gần bạn', '/trang-chu', new.id
      from public.applications a join public.profiles p on p.id = a.worker_id
     where a.job_id = new.id and a.status in ('pending', 'later') and not p.is_banned;
  end if;
  return null;
end $$;
create trigger jobs_notify_filled after update of status on public.jobs
  for each row execute function public.jobs_notify_filled();
