-- Kết nối xóm làng (bước 1–3): Ấp của tôi, Sổ vần công (đổi công), Bà con biết nhà.
-- App không giữ tiền: đổi công tính bằng công (ngày làm); trả bằng tiền chỉ được ghi lại.

-- ───────────── 1. Ấp ─────────────
-- Ấp/khóm thuộc một xã. Tên gõ tự do, gộp trùng theo khoá không dấu, không chữ "ấp".
create or replace function public.hamlet_key(p_name text) returns text
language sql immutable as $$
  select trim(regexp_replace(
           regexp_replace(
             lower(translate(coalesce(p_name, ''),
               'àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ',
               'aaaaaaaaaaaaaaaaaeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyydaaaaaaaaaaaaaaaaaeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyyd')),
             '^\s*(ap|khom|xom|thon)\s+', ''),
           '\s+', ' ', 'g'));
$$;

create table public.hamlets (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 60),
  commune text not null,
  district text,
  name_key text generated always as (public.hamlet_key(name)) stored,
  commune_key text generated always as (lower(trim(commune))) stored,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (commune_key, name_key)
);

alter table public.profiles add column hamlet_id uuid references public.hamlets (id) on delete set null;
create index profiles_hamlet_idx on public.profiles (hamlet_id) where hamlet_id is not null;

alter table public.hamlets enable row level security;
create policy "hamlets: đã đăng nhập thì xem" on public.hamlets for select to authenticated using (true);
-- Không insert/update trực tiếp: đi qua set_my_hamlet.

-- Chọn ấp: theo id (ấp có sẵn, phải cùng xã) hoặc theo tên (chưa có thì tạo). Trả về id ấp, hoặc null nếu sai.
create or replace function public.set_my_hamlet(p_hamlet uuid default null, p_name text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); p public.profiles; h uuid; nm text;
begin
  select * into p from public.profiles where id = me;
  if not found or p.is_banned or coalesce(trim(p.commune), '') = '' then return null; end if;
  if p_hamlet is not null then
    select id into h from public.hamlets where id = p_hamlet and commune_key = lower(trim(p.commune));
    if h is null then return null; end if;
  else
    nm := trim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
    if char_length(nm) < 2 or char_length(nm) > 60 then return null; end if;
    -- "Phú Hoà" -> "Ấp Phú Hoà" cho đồng bộ
    if nm !~* '^(ấp|ap|khóm|khom|xóm|xom|thôn|thon)\s' then
      nm := 'Ấp ' || nm;
    end if;
    select id into h from public.hamlets
     where commune_key = lower(trim(p.commune)) and name_key = public.hamlet_key(nm);
    if h is null then
      insert into public.hamlets (name, commune, district, created_by)
      values (nm, trim(p.commune), p.district, me)
      on conflict (commune_key, name_key) do nothing
      returning id into h;
      if h is null then
        select id into h from public.hamlets where commune_key = lower(trim(p.commune)) and name_key = public.hamlet_key(nm);
      end if;
    end if;
  end if;
  update public.profiles set hamlet_id = h, updated_at = now() where id = me;
  return h;
end $$;

-- Danh sách ấp trong xã của mình, kèm số nhà đang dùng (cho màn chọn ấp)
create or replace function public.hamlets_near_me()
returns table (id uuid, name text, homes bigint) language sql stable security definer set search_path = public as $$
  select h.id, h.name, (select count(*) from public.profiles x where x.hamlet_id = h.id and not x.is_banned) homes
    from public.hamlets h
   where h.commune_key = (select lower(trim(commune)) from public.profiles where id = auth.uid())
   order by homes desc, h.name
   limit 60;
$$;

-- Ấp mình đang trồng gì: số nhà theo loại cây (thửa của bà con là riêng tư, chỉ trả số đếm)
create or replace function public.hamlet_crops(p_hamlet uuid)
returns table (crop text, crop_name text, homes bigint, harvest_soon bigint)
language sql stable security definer set search_path = public as $$
  select pl.crop, case when pl.crop = 'khac' then min(pl.crop_name) end,
         count(distinct pl.owner_id),
         count(distinct pl.owner_id) filter (
           where pl.harvest_date between (now() at time zone 'Asia/Ho_Chi_Minh')::date
                                     and (now() at time zone 'Asia/Ho_Chi_Minh')::date + 14)
    from public.plots pl join public.profiles p on p.id = pl.owner_id
   where p.hamlet_id = p_hamlet and not p.is_banned
   group by pl.crop, case when pl.crop = 'khac' then public.hamlet_key(pl.crop_name) end
   order by 3 desc
   limit 8;
$$;

create or replace function public.my_hamlet() returns uuid
language sql stable security definer set search_path = public as $$
  select hamlet_id from public.profiles where id = auth.uid();
$$;

-- ───────────── 2. Sổ vần công ─────────────
-- Tin việc: trả bằng tiền, đổi công, hay cả hai. Tin có đổi công chỉ bà con cùng ấp thấy.
alter table public.jobs
  add column pay_kind text not null default 'tien' check (pay_kind in ('tien', 'doi_cong', 'ca_hai')),
  add column hamlet_id uuid references public.hamlets (id) on delete set null;
create index jobs_hamlet_idx on public.jobs (hamlet_id, status) where hamlet_id is not null;

create or replace function public.jobs_set_hamlet() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  select hamlet_id into new.hamlet_id from public.profiles where id = new.owner_id;
  if new.pay_kind <> 'tien' and new.hamlet_id is null then
    raise exception 'need_hamlet' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger jobs_set_hamlet before insert on public.jobs
  for each row execute function public.jobs_set_hamlet();

-- Đã nhận tin này chưa (security definer để policy của jobs không vòng sang policy của applications)
create or replace function public.applied_to(p_job uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.applications where job_id = p_job and worker_id = auth.uid());
$$;

drop policy "jobs: xem tin chưa bị ẩn" on public.jobs;
create policy "jobs: xem tin chưa bị ẩn"
  on public.jobs for select to authenticated
  using (
    owner_id = (select auth.uid())
    or (
      status <> 'hidden'
      and (
        pay_kind = 'tien'
        or hamlet_id = (select public.my_hamlet())
        or public.applied_to(id)
      )
    )
  );

-- Nhận việc: người làm như cũ; tin đổi công thì cả chủ ruộng, đội máy cùng ấp cũng nhận được.
create or replace function public.apply_job(p_job uuid) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); j public.jobs; p public.profiles; pending int;
begin
  select * into p from public.profiles where id = me;
  if me is null or not found or p.is_banned then return 'not_worker'; end if;
  select * into j from public.jobs where id = p_job;
  if not found or j.status <> 'open' or j.work_date < (now() at time zone 'Asia/Ho_Chi_Minh')::date then return 'not_open'; end if;
  if j.pay_kind = 'tien' then
    if p.role <> 'worker' then return 'not_worker'; end if;
  else
    if p.role not in ('worker', 'farmer', 'service') then return 'not_worker'; end if;
    if j.hamlet_id is distinct from p.hamlet_id then return 'not_hamlet'; end if;
  end if;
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

-- Tin đổi công mới: báo bà con cùng ấp (mọi vai trò làm ruộng), không báo người ngoài ấp.
create or replace function public.jobs_notify_new() returns trigger
language plpgsql security definer set search_path = public as $$
declare owner_name text; wage text;
begin
  if new.status <> 'open' then return null; end if;
  select coalesce(full_name, 'Chủ ruộng') into owner_name from public.profiles where id = new.owner_id;
  if new.pay_kind <> 'tien' then
    insert into public.notifications (user_id, kind, title, body, url, job_id)
    select p.id, 'new_job', '🤝 Đổi công trong ấp: ' || public.job_brief(new),
           owner_name || ' cần ' || new.workers_needed || ' người, đổi công. Chạm để xem.',
           '/viec/' || new.id, new.id
      from public.profiles p
     where p.hamlet_id = new.hamlet_id and p.id <> new.owner_id and not p.is_banned
       and p.notify_new_jobs and p.role in ('worker', 'farmer', 'service')
     limit 300;
    return null;
  end if;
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

-- Sổ: mỗi dòng là "debtor nợ creditor `days` công" (kind 'lam'), hoặc debtor đã trả bằng tiền (kind 'tra_tien', trừ nợ).
-- Dòng từ việc đã xong: tự ghi, ok luôn. Dòng tự ghi tay: chờ người kia xác nhận.
create table public.swap_entries (
  id uuid primary key default gen_random_uuid(),
  debtor_id uuid not null references public.profiles (id) on delete cascade,
  creditor_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null default 'lam' check (kind in ('lam', 'tra_tien')),
  days numeric(4, 1) not null check (days > 0 and days <= 60),
  amount bigint check (amount is null or (amount > 0 and amount <= 1000000000)),
  task text check (task is null or char_length(task) <= 80),
  job_id uuid references public.jobs (id) on delete set null,
  worked_on date not null default (now() at time zone 'Asia/Ho_Chi_Minh')::date,
  created_by uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'ok', 'rejected')),
  created_at timestamptz not null default now(),
  check (debtor_id <> creditor_id),
  check ((kind = 'tra_tien') = (amount is not null))
);
create unique index swap_entries_job_uq on public.swap_entries (job_id, creditor_id) where job_id is not null;
create index swap_entries_debtor_idx on public.swap_entries (debtor_id, status);
create index swap_entries_creditor_idx on public.swap_entries (creditor_id, status);

alter table public.swap_entries enable row level security;
create policy "swap: hai bên xem" on public.swap_entries for select to authenticated
  using (debtor_id = (select auth.uid()) or creditor_id = (select auth.uid()));
-- Ghi/xác nhận qua hàm.

-- Việc đổi công xong: chủ tin nợ mỗi người được chọn 1 công.
create or replace function public.jobs_swap_done() returns trigger
language plpgsql security definer set search_path = public as $$
declare owner_name text;
begin
  if new.status = 'done' and old.status is distinct from 'done' and new.pay_kind <> 'tien' then
    select coalesce(full_name, 'Chủ ruộng') into owner_name from public.profiles where id = new.owner_id;
    with ins as (
      insert into public.swap_entries (debtor_id, creditor_id, kind, days, task, job_id, worked_on, created_by, status)
      select new.owner_id, a.worker_id, 'lam', 1, left(public.job_brief(new), 80), new.id, new.work_date, new.owner_id, 'ok'
        from public.applications a where a.job_id = new.id and a.status = 'chosen'
      on conflict (job_id, creditor_id) where job_id is not null do nothing
      returning creditor_id
    )
    insert into public.notifications (user_id, kind, title, body, url, job_id)
    select creditor_id, 'swap', '🤝 Đã ghi vào Sổ vần công', owner_name || ' nợ bạn 1 công (' || public.job_brief(new) || ').',
           '/van-cong', new.id
      from ins;
  end if;
  return null;
end $$;
create trigger jobs_swap_done after update of status on public.jobs
  for each row execute function public.jobs_swap_done();

-- Ghi tay: p_dir 'ho_lam' = người kia làm cho mình (mình nợ), 'minh_lam' = mình làm cho họ (họ nợ),
-- 'tra_tien' = mình trả tiền cho người mình đang nợ. Người kia phải xác nhận. Trả về ok | bad | not_near
create or replace function public.add_swap(p_other uuid, p_dir text, p_days numeric, p_task text default null, p_amount bigint default null)
returns text language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); a public.profiles; b public.profiles; d uuid; c uuid; my_name text;
begin
  if p_dir not in ('ho_lam', 'minh_lam', 'tra_tien') or p_days is null or p_days <= 0 or p_days > 60 or p_other = me then return 'bad'; end if;
  if (p_dir = 'tra_tien') <> (p_amount is not null and p_amount > 0) then return 'bad'; end if;
  select * into a from public.profiles where id = me;
  select * into b from public.profiles where id = p_other;
  if a.id is null or b.id is null or a.is_banned or b.is_banned then return 'bad'; end if;
  -- Chỉ ghi với bà con cùng ấp, hoặc người đã có trong sổ với mình
  if a.hamlet_id is distinct from b.hamlet_id or a.hamlet_id is null then
    if not exists (select 1 from public.swap_entries where (debtor_id = me and creditor_id = p_other) or (debtor_id = p_other and creditor_id = me)) then
      return 'not_near';
    end if;
  end if;
  if p_dir = 'minh_lam' then d := p_other; c := me; else d := me; c := p_other; end if;
  insert into public.swap_entries (debtor_id, creditor_id, kind, days, amount, task, created_by)
  values (d, c, case when p_dir = 'tra_tien' then 'tra_tien' else 'lam' end, round(p_days, 1),
          case when p_dir = 'tra_tien' then p_amount end, left(nullif(trim(coalesce(p_task, '')), ''), 80), me);
  my_name := coalesce(a.full_name, 'Bà con');
  perform public.notify(p_other, 'swap', '🤝 Xác nhận Sổ vần công',
    my_name || case p_dir
      when 'ho_lam' then ' ghi: nợ bạn ' || round(p_days, 1) || ' công'
      when 'minh_lam' then ' ghi: bạn nợ ' || round(p_days, 1) || ' công'
      else ' ghi: đã trả bạn ' || replace(to_char(p_amount, 'FM999,999,999,999'), ',', '.') || 'đ cho ' || round(p_days, 1) || ' công' end
    || '. Chạm để xác nhận.', '/van-cong', null);
  return 'ok';
end $$;

-- Người kia xác nhận / báo sai. Dòng trả tiền được xác nhận thì ghi luôn vào Sổ thu chi của hai bên.
create or replace function public.confirm_swap(p_entry uuid, p_ok boolean) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); e public.swap_entries;
begin
  select * into e from public.swap_entries where id = p_entry;
  if not found or e.status <> 'pending' or e.created_by = me or me not in (e.debtor_id, e.creditor_id) then return 'bad'; end if;
  update public.swap_entries set status = case when p_ok then 'ok' else 'rejected' end where id = p_entry;
  if p_ok and e.kind = 'tra_tien' then
    insert into public.money_entries (owner_id, dir, kind, amount, note, spent_on, ref) values
      (e.creditor_id, 'thu', 'doi_cong', e.amount, 'Trả tiền thay ' || e.days || ' công', current_date, e.id),
      (e.debtor_id, 'chi', 'doi_cong', e.amount, 'Trả tiền thay ' || e.days || ' công', current_date, e.id);
  end if;
  perform public.notify(e.created_by, 'swap',
    case when p_ok then '🤝 Đã xác nhận Sổ vần công' else '⚠️ Bà con báo dòng vần công chưa đúng' end,
    coalesce((select full_name from public.profiles where id = me), 'Bà con')
      || case when p_ok then ' đã xác nhận.' else ' báo chưa đúng. Bạn gọi hỏi lại nhé.' end,
    '/van-cong', null);
  return 'ok';
end $$;

-- Người ghi tự xoá dòng còn chờ (ghi nhầm)
create or replace function public.cancel_swap(p_entry uuid) returns text
language sql security definer set search_path = public as $$
  with d as (delete from public.swap_entries where id = p_entry and created_by = auth.uid() and status = 'pending' returning 1)
  select case when exists (select 1 from d) then 'ok' else 'bad' end;
$$;

-- Nhóm vần công xoay vòng: vài nhà cùng ấp làm ruộng từng nhà theo lịch.
create table public.swap_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 60),
  hamlet_id uuid not null references public.hamlets (id) on delete cascade,
  created_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
create table public.swap_group_members (
  group_id uuid not null references public.swap_groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  work_date date,                -- ngày cả nhóm qua làm ruộng nhà này
  cong numeric(5, 1) check (cong is null or (cong > 0 and cong <= 500)), -- diện tích, công đất
  note text check (note is null or char_length(note) <= 80),
  primary key (group_id, user_id)
);
create index swap_group_members_user_idx on public.swap_group_members (user_id);

create or replace function public.in_swap_group(p_group uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.swap_group_members where group_id = p_group and user_id = auth.uid());
$$;

alter table public.swap_groups enable row level security;
alter table public.swap_group_members enable row level security;
create policy "swap groups: thành viên xem" on public.swap_groups for select to authenticated
  using ((select public.in_swap_group(id)));
create policy "swap group members: thành viên xem" on public.swap_group_members for select to authenticated
  using ((select public.in_swap_group(group_id)));

-- Lập nhóm với bà con cùng ấp (tối đa 12 nhà). Trả về id nhóm.
create or replace function public.create_swap_group(p_name text, p_members uuid[]) returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); h uuid; g uuid; nm text := trim(coalesce(p_name, ''));
begin
  select hamlet_id into h from public.profiles where id = me and not is_banned;
  if h is null or char_length(nm) < 2 or char_length(nm) > 60 then return null; end if;
  if coalesce(array_length(p_members, 1), 0) > 11 then return null; end if;
  insert into public.swap_groups (name, hamlet_id, created_by) values (nm, h, me) returning id into g;
  insert into public.swap_group_members (group_id, user_id)
  select g, p.id from public.profiles p
   where (p.id = me or p.id = any (coalesce(p_members, '{}'))) and p.hamlet_id = h and not p.is_banned
  on conflict do nothing;
  insert into public.notifications (user_id, kind, title, body, url)
  select user_id, 'swap', '🤝 Bạn được thêm vào nhóm vần công', nm || '. Chạm để chọn ngày làm ruộng nhà mình.', '/van-cong/nhom/' || g
    from public.swap_group_members where group_id = g and user_id <> me;
  return g;
end $$;

-- Thành viên sửa dòng của mình; người lập nhóm sửa được mọi dòng (xếp lịch giúp cả nhóm).
create or replace function public.set_swap_turn(p_group uuid, p_user uuid, p_date date, p_cong numeric, p_note text) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if not public.in_swap_group(p_group) then return 'bad'; end if;
  if p_user <> me and not exists (select 1 from public.swap_groups where id = p_group and created_by = me) then return 'bad'; end if;
  update public.swap_group_members
     set work_date = p_date, cong = case when p_cong > 0 and p_cong <= 500 then round(p_cong, 1) end,
         note = left(nullif(trim(coalesce(p_note, '')), ''), 80)
   where group_id = p_group and user_id = p_user;
  return case when found then 'ok' else 'bad' end;
end $$;

-- Rời nhóm (người lập nhóm rời thì nhóm giải tán)
create or replace function public.leave_swap_group(p_group uuid) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if exists (select 1 from public.swap_groups where id = p_group and created_by = me) then
    delete from public.swap_groups where id = p_group;
  else
    delete from public.swap_group_members where group_id = p_group and user_id = me;
  end if;
  return 'ok';
end $$;

-- Báo cả nhóm lịch hiện tại (tối đa 1 lần mỗi giờ)
create or replace function public.notify_swap_group(p_group uuid, p_text text) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); g public.swap_groups; my_name text;
begin
  if not public.in_swap_group(p_group) then return 'bad'; end if;
  select * into g from public.swap_groups where id = p_group;
  if exists (select 1 from public.notifications where kind = 'swap_group' and url = '/van-cong/nhom/' || p_group
              and created_at > now() - interval '1 hour') then return 'wait'; end if;
  select coalesce(full_name, 'Bà con') into my_name from public.profiles where id = me;
  insert into public.notifications (user_id, kind, title, body, url)
  select m.user_id, 'swap_group', '🤝 ' || g.name || ': lịch làm',
         my_name || ': ' || left(coalesce(nullif(trim(p_text), ''), 'Cả nhóm xem lại lịch nhé.'), 160),
         '/van-cong/nhom/' || p_group
    from public.swap_group_members m where m.group_id = p_group and m.user_id <> me;
  return 'ok';
end $$;

-- ───────────── 3. Bà con biết nhà ─────────────
create table public.vouches (
  from_id uuid not null references public.profiles (id) on delete cascade,
  to_id uuid not null references public.profiles (id) on delete cascade,
  relations text[] not null default '{}' check (relations <@ array['hang_xom', 'ba_con', 'lam_chung', 'mua_ban']::text[]),
  created_at timestamptz not null default now(),
  primary key (from_id, to_id),
  check (from_id <> to_id)
);
create index vouches_to_idx on public.vouches (to_id);
alter table public.profiles add column vouch_count int not null default 0;

alter table public.vouches enable row level security;
create policy "vouches: đã đăng nhập thì xem" on public.vouches for select to authenticated using (true);

create or replace function public.vouches_count() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set vouch_count = (select count(*) from public.vouches where to_id = coalesce(new.to_id, old.to_id))
   where id = coalesce(new.to_id, old.to_id);
  return null;
end $$;
create trigger vouches_count after insert or delete on public.vouches
  for each row execute function public.vouches_count();

-- Bấm "Tôi biết nhà này". Chỉ người cùng ấp hoặc ở trong 5 km, tối đa 30 nhà.
-- Trả về ok | self | far | limit | bad
create or replace function public.vouch(p_to uuid, p_relations text[]) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); a public.profiles; b public.profiles; rel text[];
begin
  if p_to = me then return 'self'; end if;
  select * into a from public.profiles where id = me;
  select * into b from public.profiles where id = p_to;
  if a.id is null or b.id is null or a.is_banned or b.is_banned or a.full_name is null then return 'bad'; end if;
  if not ((a.hamlet_id is not null and a.hamlet_id = b.hamlet_id)
          or (a.lat is not null and b.lat is not null and public.km_between(a.lat, a.lng, b.lat, b.lng) <= 5)) then
    return 'far';
  end if;
  rel := array(select distinct x from unnest(coalesce(p_relations, '{}')) x
               where x in ('hang_xom', 'ba_con', 'lam_chung', 'mua_ban'));
  if not exists (select 1 from public.vouches where from_id = me and to_id = p_to)
     and (select count(*) from public.vouches where from_id = me) >= 30 then
    return 'limit';
  end if;
  insert into public.vouches (from_id, to_id, relations) values (me, p_to, rel)
  on conflict (from_id, to_id) do update set relations = excluded.relations;
  perform public.notify(p_to, 'vouch', '🏡 Có người biết nhà bạn',
    coalesce(a.full_name, 'Bà con') || ' vừa xác nhận biết nhà bạn trên Xì Xào.', '/nguoi/' || p_to, null);
  return 'ok';
end $$;

create or replace function public.unvouch(p_to uuid) returns text
language sql security definer set search_path = public as $$
  with d as (delete from public.vouches where from_id = auth.uid() and to_id = p_to returning 1)
  select case when exists (select 1 from d) then 'ok' else 'none' end;
$$;

-- ───────────── Quyền ─────────────
revoke all on function
  public.set_my_hamlet(uuid, text), public.hamlets_near_me(), public.hamlet_crops(uuid), public.my_hamlet(), public.applied_to(uuid),
  public.add_swap(uuid, text, numeric, text, bigint), public.confirm_swap(uuid, boolean), public.cancel_swap(uuid),
  public.in_swap_group(uuid), public.create_swap_group(text, uuid[]), public.set_swap_turn(uuid, uuid, date, numeric, text),
  public.leave_swap_group(uuid), public.notify_swap_group(uuid, text),
  public.vouch(uuid, text[]), public.unvouch(uuid)
from public, anon;
grant execute on function
  public.set_my_hamlet(uuid, text), public.hamlets_near_me(), public.hamlet_crops(uuid), public.my_hamlet(), public.applied_to(uuid),
  public.add_swap(uuid, text, numeric, text, bigint), public.confirm_swap(uuid, boolean), public.cancel_swap(uuid),
  public.in_swap_group(uuid), public.create_swap_group(text, uuid[]), public.set_swap_turn(uuid, uuid, date, numeric, text),
  public.leave_swap_group(uuid), public.notify_swap_group(uuid, text),
  public.vouch(uuid, text[]), public.unvouch(uuid)
to authenticated;
revoke all on function public.jobs_set_hamlet(), public.jobs_swap_done(), public.vouches_count() from public, anon, authenticated;
