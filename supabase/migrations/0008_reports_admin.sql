-- Sprint 4 (US-10): báo cáo tin / người, trang quản trị, khoá tài khoản. Sprint 5: số liệu pilot.

-- Quản trị viên: chỉ đặt bằng SQL (không cấp quyền update cho người dùng)
alter table public.profiles add column is_admin boolean not null default false;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin and not is_banned from public.profiles where id = auth.uid()), false);
$$;

create or replace function public.is_active_user() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select not is_banned from public.profiles where id = auth.uid()), false);
$$;

-- Báo cáo: lý do chọn sẵn + ghi chú, mỗi người báo 1 lần cho mỗi tin / mỗi người
alter table public.reports
  add column reason_code text not null default 'khac'
    check (reason_code in ('lua_dao', 'tin_rac', 'sai_thong_tin', 'khong_tra_cong', 'bung_viec', 'thai_do', 'khac')),
  add column resolved_at timestamptz,
  add column resolution text check (resolution is null or resolution in ('hidden', 'banned', 'dismissed')),
  add constraint reports_target check (job_id is not null or profile_id is not null),
  add constraint reports_reason_len check (reason is null or char_length(reason) <= 300);
create unique index reports_once on public.reports
  (reporter_id, coalesce(job_id, '00000000-0000-0000-0000-000000000000'::uuid), coalesce(profile_id, '00000000-0000-0000-0000-000000000000'::uuid));

drop policy "reports: tự gửi báo cáo" on public.reports;
create policy "reports: tự gửi báo cáo"
  on public.reports for insert to authenticated
  with check (reporter_id = auth.uid() and resolved = false and profile_id is distinct from auth.uid());
create policy "reports: xem báo cáo của mình, admin xem hết"
  on public.reports for select to authenticated
  using (reporter_id = auth.uid() or public.is_admin());

-- Admin xem được cả tin đã ẩn
create policy "jobs: admin xem hết"
  on public.jobs for select to authenticated using (public.is_admin());

-- Tài khoản bị khoá: không đăng tin, không ghi lượt liên hệ, không chấm sao
drop policy "jobs: tự đăng tin" on public.jobs;
create policy "jobs: tự đăng tin"
  on public.jobs for insert to authenticated with check (owner_id = auth.uid() and public.is_active_user());
drop policy "contacts: tự ghi lượt liên hệ" on public.contacts;
create policy "contacts: tự ghi lượt liên hệ"
  on public.contacts for insert to authenticated with check (from_id = auth.uid() and public.is_active_user());
drop policy "ratings: chấm người đã làm cùng tin" on public.ratings;
create policy "ratings: chấm người đã làm cùng tin"
  on public.ratings for insert to authenticated
  with check (
    from_id = auth.uid()
    and to_id <> auth.uid()
    and public.is_active_user()
    and exists (
      select 1 from public.applications a join public.jobs j on j.id = a.job_id
      where a.job_id = ratings.job_id and a.status in ('chosen', 'no_show')
        and ((j.owner_id = auth.uid() and a.worker_id = ratings.to_id)
          or (j.owner_id = ratings.to_id and a.worker_id = auth.uid()))
    )
  );

-- Thời điểm tin có đủ người (để đo thời gian tìm được người)
alter table public.jobs add column filled_at timestamptz;
create or replace function public.jobs_filled_at() returns trigger
language plpgsql as $$
begin
  if new.status in ('filled', 'done') and new.filled_at is null then new.filled_at := now(); end if;
  if new.status = 'open' then new.filled_at := null; end if;
  return new;
end $$;
create trigger jobs_filled_at before update of status on public.jobs
  for each row execute function public.jobs_filled_at();

-- Việc của admin
create or replace function public.admin_hide_job(p_job uuid, p_hide boolean default true) returns text
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then return 'not_admin'; end if;
  update public.jobs set status = case when p_hide then 'hidden'::job_status else 'open'::job_status end where id = p_job;
  if p_hide then
    update public.reports set resolved = true, resolved_at = now(), resolution = 'hidden'
     where job_id = p_job and not resolved;
  end if;
  return 'ok';
end $$;

create or replace function public.admin_ban(p_profile uuid, p_ban boolean default true) returns text
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then return 'not_admin'; end if;
  if p_profile = auth.uid() then return 'self'; end if;
  update public.profiles set is_banned = p_ban, updated_at = now() where id = p_profile;
  if p_ban then
    update public.jobs set status = 'hidden' where owner_id = p_profile and status = 'open';
    update public.applications set status = 'withdrawn', updated_at = now()
     where worker_id = p_profile and status in ('pending', 'later');
    update public.reports set resolved = true, resolved_at = now(), resolution = 'banned'
     where not resolved and (profile_id = p_profile or job_id in (select id from public.jobs where owner_id = p_profile));
  end if;
  return 'ok';
end $$;

create or replace function public.admin_dismiss_report(p_report bigint) returns text
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then return 'not_admin'; end if;
  update public.reports set resolved = true, resolved_at = now(), resolution = 'dismissed' where id = p_report;
  return 'ok';
end $$;

-- Số liệu pilot (North Star: tỉ lệ tin tìm được người), trong p_days ngày gần nhất
create or replace function public.admin_stats(p_days int default 30) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare since timestamptz := now() - make_interval(days => greatest(1, least(p_days, 365))); r jsonb;
begin
  if not public.is_admin() then return null; end if;
  select jsonb_build_object(
    'days', p_days,
    'users', (select jsonb_object_agg(coalesce(role::text, 'chua_chon'), n) from
               (select role, count(*) n from public.profiles group by role) x),
    'new_users', (select count(*) from public.profiles where created_at >= since),
    'jobs', (select count(*) from public.jobs where created_at >= since and status <> 'hidden'),
    'jobs_filled', (select count(*) from public.jobs where created_at >= since and status in ('filled', 'done')),
    'jobs_done', (select count(*) from public.jobs where created_at >= since and status = 'done'),
    'jobs_hidden', (select count(*) from public.jobs where created_at >= since and status = 'hidden'),
    'median_hours_to_fill', (select round((percentile_cont(0.5) within group (order by extract(epoch from filled_at - created_at)) / 3600)::numeric, 1)
                             from public.jobs where created_at >= since and filled_at is not null),
    'contacts', (select count(*) from public.contacts where created_at >= since),
    'jobs_with_contact', (select count(distinct job_id) from public.contacts where created_at >= since and job_id is not null),
    'applications', (select count(*) from public.applications where created_at >= since),
    'chosen', (select count(*) from public.applications where created_at >= since and status in ('chosen', 'no_show')),
    'no_show', (select count(*) from public.applications where created_at >= since and status = 'no_show'),
    'ratings', (select count(*) from public.ratings where created_at >= since),
    'avg_stars', (select round(avg(stars)::numeric, 1) from public.ratings where created_at >= since),
    'open_reports', (select count(*) from public.reports where not resolved),
    'by_commune', (select coalesce(jsonb_agg(x order by x.jobs desc), '[]'::jsonb) from
                    (select commune, count(*) jobs, count(*) filter (where status in ('filled', 'done')) filled
                       from public.jobs where created_at >= since and status <> 'hidden' group by commune order by count(*) desc limit 10) x)
  ) into r;
  return r;
end $$;

revoke all on function public.admin_hide_job(uuid, boolean), public.admin_ban(uuid, boolean),
  public.admin_dismiss_report(bigint), public.admin_stats(int) from public, anon;
grant execute on function public.admin_hide_job(uuid, boolean), public.admin_ban(uuid, boolean),
  public.admin_dismiss_report(bigint), public.admin_stats(int), public.is_admin(), public.is_active_user() to authenticated;
