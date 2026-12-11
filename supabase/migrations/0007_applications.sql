-- Nhận việc và chọn người.
-- Người làm bấm "Tôi nhận việc này" (hoặc chỉ gọi điện); chủ ruộng chọn đủ người thì tin tự "Đã đủ người".
-- Mọi thay đổi đi qua các hàm bên dưới để giữ đúng luật (ai được làm gì, giới hạn, tự chuyển trạng thái).

create table public.applications (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs (id) on delete cascade,
  worker_id uuid not null references public.profiles (id) on delete cascade,
  -- pending: chờ chọn · chosen: được chọn · later: chủ ruộng để sau · withdrawn: người làm rút · no_show: được chọn mà không tới
  status text not null default 'pending' check (status in ('pending', 'chosen', 'later', 'withdrawn', 'no_show')),
  via text not null default 'apply' check (via in ('apply', 'call')), -- tự bấm nhận, hay chủ ruộng chọn từ người đã gọi
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (job_id, worker_id)
);
create index applications_worker_idx on public.applications (worker_id, status);

alter table public.applications enable row level security;
create policy "applications: người làm hoặc chủ tin xem"
  on public.applications for select to authenticated
  using (
    worker_id = auth.uid()
    or exists (select 1 from public.jobs j where j.id = job_id and j.owner_id = auth.uid())
  );
-- Không có policy insert/update/delete: chỉ sửa qua các hàm security definer.

-- Độ tin cậy: số lần đi đúng hẹn / không tới
alter table public.profiles
  add column kept_count int not null default 0,
  add column no_show_count int not null default 0;

create or replace function public.refresh_reliability(w uuid) returns void
language sql security definer set search_path = public as $$
  update public.profiles p set
    kept_count = (select count(*) from public.applications a join public.jobs j on j.id = a.job_id
                  where a.worker_id = w and a.status = 'chosen' and j.status = 'done'),
    no_show_count = (select count(*) from public.applications a where a.worker_id = w and a.status = 'no_show')
  where p.id = w;
$$;

create or replace function public.applications_after() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.refresh_reliability(coalesce(new.worker_id, old.worker_id));
  return null;
end $$;
create trigger applications_reliability after insert or update or delete on public.applications
  for each row execute function public.applications_after();

create or replace function public.jobs_status_after() returns trigger
language plpgsql security definer set search_path = public as $$
declare w uuid;
begin
  if new.status is distinct from old.status then
    for w in select worker_id from public.applications where job_id = new.id and status = 'chosen' loop
      perform public.refresh_reliability(w);
    end loop;
  end if;
  return null;
end $$;
create trigger jobs_reliability after update of status on public.jobs
  for each row execute function public.jobs_status_after();

-- Người làm bấm "Tôi nhận việc này". Trả về: ok | not_worker | not_open | own | limit
create or replace function public.apply_job(p_job uuid) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); j public.jobs; pending int;
begin
  if me is null or not exists (select 1 from public.profiles where id = me and role = 'worker' and not is_banned) then
    return 'not_worker';
  end if;
  select * into j from public.jobs where id = p_job;
  if not found or j.status <> 'open' or j.work_date < (now() at time zone 'Asia/Ho_Chi_Minh')::date then return 'not_open'; end if;
  if j.owner_id = me then return 'own'; end if;
  select count(*) into pending from public.applications a join public.jobs x on x.id = a.job_id
   where a.worker_id = me and a.status = 'pending' and x.status = 'open' and a.job_id <> p_job;
  if pending >= 5 then return 'limit'; end if;
  insert into public.applications (job_id, worker_id) values (p_job, me)
  on conflict (job_id, worker_id) do update
    set status = case when applications.status in ('withdrawn', 'later') then 'pending' else applications.status end,
        via = 'apply', updated_at = now();
  return 'ok';
end $$;

-- Người làm rút (không đi được nữa). Đang được chọn mà rút thì tin mở lại để tìm thêm người.
create or replace function public.withdraw_job(p_job uuid) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  update public.applications set status = 'withdrawn', updated_at = now()
   where job_id = p_job and worker_id = me and status in ('pending', 'chosen', 'later');
  if not found then return 'none'; end if;
  update public.jobs j set status = 'open'
   where j.id = p_job and j.status = 'filled'
     and (select count(*) from public.applications where job_id = p_job and status = 'chosen') < j.workers_needed;
  return 'ok';
end $$;

-- Chủ tin chọn / để sau / bỏ chọn / báo không tới.
-- decision: chosen | later | pending | no_show. Người chỉ gọi điện (chưa bấm nhận) cũng chọn được.
-- Trả về: ok | not_owner | not_candidate | bad | too_early
create or replace function public.decide_application(p_job uuid, p_worker uuid, p_decision text) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); j public.jobs; cur text; chosen int;
begin
  if p_decision not in ('chosen', 'later', 'pending', 'no_show') then return 'bad'; end if;
  select * into j from public.jobs where id = p_job;
  if not found or j.owner_id is distinct from me then return 'not_owner'; end if;
  select status into cur from public.applications where job_id = p_job and worker_id = p_worker;
  if cur is null then
    -- chưa bấm nhận: phải là người đã gọi / nhắn về tin này
    if not exists (select 1 from public.contacts where job_id = p_job and from_id = p_worker and to_id = me) then
      return 'not_candidate';
    end if;
    insert into public.applications (job_id, worker_id, status, via) values (p_job, p_worker, 'pending', 'call');
    cur := 'pending';
  end if;
  if cur = 'withdrawn' then return 'not_candidate'; end if;
  if p_decision = 'no_show' then
    if cur not in ('chosen', 'no_show') then return 'bad'; end if;
    if j.work_date > (now() at time zone 'Asia/Ho_Chi_Minh')::date then return 'too_early'; end if;
  end if;
  update public.applications set status = p_decision, updated_at = now() where job_id = p_job and worker_id = p_worker;

  select count(*) into chosen from public.applications where job_id = p_job and status = 'chosen';
  if j.status = 'open' and chosen >= j.workers_needed then
    update public.jobs set status = 'filled' where id = p_job;
  elsif j.status = 'filled' and p_decision in ('later', 'pending') and chosen < j.workers_needed then
    update public.jobs set status = 'open' where id = p_job;
  end if;
  return 'ok';
end $$;

revoke all on function public.apply_job(uuid), public.withdraw_job(uuid), public.decide_application(uuid, uuid, text) from public, anon;
grant execute on function public.apply_job(uuid), public.withdraw_job(uuid), public.decide_application(uuid, uuid, text) to authenticated;
revoke all on function public.refresh_reliability(uuid) from public, anon, authenticated;

-- Sao: chỉ chấm người được chọn (chủ tin → người làm), hoặc người được chọn chấm chủ tin
drop policy "ratings: chấm người đã liên hệ về tin" on public.ratings;
create policy "ratings: chấm người đã làm cùng tin"
  on public.ratings for insert to authenticated
  with check (
    from_id = auth.uid()
    and to_id <> auth.uid()
    and exists (
      select 1 from public.applications a join public.jobs j on j.id = a.job_id
      where a.job_id = ratings.job_id and a.status in ('chosen', 'no_show')
        and ((j.owner_id = auth.uid() and a.worker_id = ratings.to_id)
          or (j.owner_id = ratings.to_id and a.worker_id = auth.uid()))
    )
  );
