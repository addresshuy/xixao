-- Giờ bắt đầu và làm chừng bao lâu, mỗi người tự ghi cho từng việc / từng chuyến của mình.
-- Dùng để coi một ngày có việc nào trùng giờ, sát giờ hay không. Chỉ mình xem được.
create table public.work_times (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  -- job: tin việc; own_job: việc ngoài app; trip: chuyến chở; own_trip: chuyến ngoài app
  kind text not null check (kind in ('job', 'own_job', 'trip', 'own_trip')),
  ref uuid not null,
  shift text check (shift in ('sang', 'trua', 'chieu')),
  -- phút tính từ 0 giờ, giờ Việt Nam
  start_min smallint check (start_min between 0 and 1439),
  dur_min smallint check (dur_min between 15 and 1440),
  updated_at timestamptz not null default now(),
  primary key (user_id, kind, ref)
);
alter table public.work_times enable row level security;
create policy "work times: của mình" on public.work_times for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.is_active_user());
grant select, insert, update, delete on public.work_times to authenticated;
revoke all on public.work_times from anon;
