-- Việc chung của xóm: nạo vét kênh, đắp bờ bao, lịch bơm nước, sửa đường cầu, đám tiệc, đám tang cần phụ.
-- Bà con bấm "Tôi tham gia" hoặc "Nhà tôi góp" (ghi tự do, app không thu tiền).
-- Bơm nước: chia phí theo diện tích (chỉ tính, không thu). Xong việc thì ghi công cho người đã tới.
-- Đám tang: chỉ người trong ấp thấy.

create table public.community_tasks (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles (id) on delete cascade,
  hamlet_id uuid not null references public.hamlets (id) on delete cascade,
  commune text,
  kind text not null check (kind in ('nao_vet', 'bo_bao', 'bom_nuoc', 'sua_duong', 'dam_tiec', 'dam_tang', 'khac')),
  title text not null check (char_length(title) between 2 and 80),
  note text check (note is null or char_length(note) <= 500),
  work_date date not null,
  work_time time,
  place text check (place is null or char_length(place) <= 80),
  people_needed int check (people_needed is null or people_needed between 1 and 200),
  bring text check (bring is null or char_length(bring) <= 120),
  fee bigint check (fee is null or fee between 1000 and 10000000000),
  status text not null default 'open' check (status in ('open', 'done', 'cancelled')),
  created_at timestamptz not null default now()
);
create index community_tasks_hamlet_idx on public.community_tasks (hamlet_id, work_date);
create index community_tasks_commune_idx on public.community_tasks (lower(trim(commune)), work_date);

create table public.community_task_members (
  task_id uuid not null references public.community_tasks (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null check (role in ('join', 'give')),
  note text check (note is null or char_length(note) <= 120),
  area numeric(8, 2) check (area is null or (area > 0 and area <= 10000)),   -- công, cho lịch bơm nước
  credited boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (task_id, user_id, role)
);
create index community_task_members_user_idx on public.community_task_members (user_id) where credited;

-- Ai thấy: người cùng ấp; việc không phải đám tang thì cả xã thấy.
create or replace function public.can_see_community_task(p_hamlet uuid, p_commune text, p_kind text, p_author uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select p_author = auth.uid() or exists (
    select 1 from public.profiles me where me.id = auth.uid() and not me.is_banned
       and (me.hamlet_id = p_hamlet
            or (p_kind <> 'dam_tang' and coalesce(trim(p_commune), '') <> '' and lower(trim(me.commune)) = lower(trim(p_commune)))));
$$;

alter table public.community_tasks enable row level security;
alter table public.community_task_members enable row level security;
create policy "community: cùng ấp / cùng xã xem" on public.community_tasks for select to authenticated
  using ((select public.can_see_community_task(hamlet_id, commune, kind, author_id)));
create policy "community members: ai thấy việc thì thấy" on public.community_task_members for select to authenticated
  using (exists (select 1 from public.community_tasks t where t.id = task_id));

create or replace function public.community_label(p_kind text) returns text language sql immutable as $$
  select case p_kind when 'nao_vet' then '🛶 Nạo vét kênh' when 'bo_bao' then '🧱 Đắp bờ bao' when 'bom_nuoc' then '💧 Bơm nước'
    when 'sua_duong' then '🌉 Sửa đường, cầu' when 'dam_tiec' then '🎉 Đám tiệc cần phụ' when 'dam_tang' then '🕯️ Đám tang cần phụ' else '🤝 Việc chung' end;
$$;

-- Rủ bà con: báo cho người cùng ấp. Trả về {id} hoặc {error}.
create or replace function public.post_community_task(p_kind text, p_title text, p_note text, p_date date, p_time time,
                                                      p_place text, p_people int, p_bring text, p_fee bigint)
returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); p public.profiles; t public.community_tasks; today date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
begin
  select * into p from public.profiles where id = me;
  if not found or p.is_banned or p.full_name is null then return jsonb_build_object('error', 'not_allowed'); end if;
  if p.hamlet_id is null then return jsonb_build_object('error', 'no_hamlet'); end if;
  if p_kind not in ('nao_vet', 'bo_bao', 'bom_nuoc', 'sua_duong', 'dam_tiec', 'dam_tang', 'khac') then return jsonb_build_object('error', 'bad'); end if;
  if p_date is null or p_date < today or p_date > today + 90 then return jsonb_build_object('error', 'bad_date'); end if;
  if (select count(*) from public.community_tasks where author_id = me and created_at > now() - interval '24 hours') >= 5 then
    return jsonb_build_object('error', 'too_many');
  end if;
  insert into public.community_tasks (author_id, hamlet_id, commune, kind, title, note, work_date, work_time, place, people_needed, bring, fee)
  values (me, p.hamlet_id, p.commune, p_kind,
          left(coalesce(nullif(trim(coalesce(p_title, '')), ''), substr(public.community_label(p_kind), 3)), 80),
          left(nullif(trim(coalesce(p_note, '')), ''), 500), p_date, p_time,
          left(nullif(trim(coalesce(p_place, '')), ''), 80),
          case when p_people between 1 and 200 then p_people end,
          left(nullif(trim(coalesce(p_bring, '')), ''), 120),
          case when p_kind = 'bom_nuoc' and p_fee between 1000 and 10000000000 then p_fee end)
  returning * into t;
  insert into public.notifications (user_id, kind, title, body, url, dedupe)
  select x.id, 'community', left(public.community_label(t.kind) || ': ' || t.title, 120),
         coalesce(p.full_name, 'Bà con') || ' rủ bà con trong ấp · ' || to_char(t.work_date, 'DD/MM') || coalesce(' ' || to_char(t.work_time, 'HH24:MI'), ''),
         '/viec-chung/' || t.id, 'ct:' || t.id
    from public.profiles x
   where x.hamlet_id = t.hamlet_id and x.id <> me and not x.is_banned
   limit 500
  on conflict (user_id, dedupe) do nothing;
  return jsonb_build_object('id', t.id);
end $$;

-- Tham gia / góp. p_role join|give. Trả về ok | not_allowed | closed | bad.
create or replace function public.join_community_task(p_task uuid, p_role text, p_note text, p_area numeric)
returns text language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); t public.community_tasks; nm text; first boolean;
begin
  if not exists (select 1 from public.profiles where id = me and not is_banned and full_name is not null) then return 'not_allowed'; end if;
  select * into t from public.community_tasks where id = p_task;
  if not found or not public.can_see_community_task(t.hamlet_id, t.commune, t.kind, t.author_id) then return 'not_allowed'; end if;
  if t.status <> 'open' then return 'closed'; end if;
  if p_role not in ('join', 'give') then return 'bad'; end if;
  if p_role = 'give' and nullif(trim(coalesce(p_note, '')), '') is null then return 'bad'; end if;
  if p_area is not null and (p_area <= 0 or p_area > 10000) then return 'bad'; end if;
  first := not exists (select 1 from public.community_task_members where task_id = p_task and user_id = me and role = p_role);
  insert into public.community_task_members (task_id, user_id, role, note, area)
  values (p_task, me, p_role, left(nullif(trim(coalesce(p_note, '')), ''), 120), case when t.kind = 'bom_nuoc' then round(p_area, 2) end)
  on conflict (task_id, user_id, role) do update set note = excluded.note, area = excluded.area;
  if first and t.author_id <> me then
    select full_name into nm from public.profiles where id = me;
    insert into public.notifications (user_id, kind, title, body, url, dedupe)
    values (t.author_id, 'community',
            case p_role when 'join' then '🙋 ' || coalesce(nm, 'Bà con') || ' tham gia' else '💚 ' || coalesce(nm, 'Bà con') || ' góp: ' || left(trim(p_note), 60) end,
            t.title, '/viec-chung/' || t.id, 'ctj:' || t.id || ':' || me || ':' || p_role)
    on conflict (user_id, dedupe) do nothing;
  end if;
  return 'ok';
end $$;

create or replace function public.leave_community_task(p_task uuid, p_role text) returns void
language sql security definer set search_path = public as $$
  delete from public.community_task_members m using public.community_tasks t
   where m.task_id = p_task and m.user_id = auth.uid() and m.role = p_role and t.id = m.task_id and t.status = 'open';
$$;

-- Người rủ báo xong: ghi công cho người tham gia, trừ ai không tới.
create or replace function public.finish_community_task(p_task uuid, p_absent uuid[]) returns text
language plpgsql security definer set search_path = public as $$
declare t public.community_tasks;
begin
  select * into t from public.community_tasks where id = p_task and author_id = auth.uid();
  if not found then return 'not_allowed'; end if;
  if t.status <> 'open' then return 'closed'; end if;
  update public.community_tasks set status = 'done' where id = p_task;
  update public.community_task_members set credited = true
   where task_id = p_task and role = 'join' and not (user_id = any (coalesce(p_absent, '{}')));
  insert into public.notifications (user_id, kind, title, body, url, dedupe)
  select m.user_id, 'community', '🙏 Cảm ơn bạn đã góp sức', t.title || ' đã xong. Đã ghi vào hồ sơ của bạn.', '/viec-chung/' || t.id, 'ctd:' || t.id
    from public.community_task_members m where m.task_id = p_task and m.credited and m.user_id <> t.author_id
  on conflict (user_id, dedupe) do nothing;
  return 'ok';
end $$;

create or replace function public.cancel_community_task(p_task uuid) returns text
language plpgsql security definer set search_path = public as $$
declare t public.community_tasks;
begin
  select * into t from public.community_tasks where id = p_task and author_id = auth.uid() and status = 'open';
  if not found then return 'not_allowed'; end if;
  update public.community_tasks set status = 'cancelled' where id = p_task;
  insert into public.notifications (user_id, kind, title, body, url, dedupe)
  select distinct m.user_id, 'community', '❌ Hoãn: ' || t.title, 'Người rủ đã hoãn việc này.', '/viec-chung/' || t.id, 'ctx:' || t.id
    from public.community_task_members m where m.task_id = p_task and m.user_id <> t.author_id
  on conflict (user_id, dedupe) do nothing;
  return 'ok';
end $$;

-- Số việc chung đã góp sức (hiện trên hồ sơ, không xếp hạng).
create or replace function public.community_credit_count(p_user uuid) returns int
language sql stable security definer set search_path = public as $$
  select count(distinct task_id)::int from public.community_task_members where user_id = p_user and credited;
$$;

revoke all on function public.can_see_community_task(uuid, text, text, uuid), public.post_community_task(text, text, text, date, time, text, int, text, bigint),
  public.join_community_task(uuid, text, text, numeric), public.leave_community_task(uuid, text), public.finish_community_task(uuid, uuid[]),
  public.cancel_community_task(uuid), public.community_credit_count(uuid) from public, anon;
grant execute on function public.can_see_community_task(uuid, text, text, uuid), public.post_community_task(text, text, text, date, time, text, int, text, bigint),
  public.join_community_task(uuid, text, text, numeric), public.leave_community_task(uuid, text), public.finish_community_task(uuid, uuid[]),
  public.cancel_community_task(uuid), public.community_credit_count(uuid) to authenticated;
