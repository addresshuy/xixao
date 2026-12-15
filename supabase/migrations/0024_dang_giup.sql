-- Đăng giúp: người rành điện thoại (con cháu, tổ trưởng) đăng tin việc / bán nông sản giùm cô chú không dùng app.
-- Cô chú không cần tài khoản: chỉ là "người nhờ" trong danh sách của người đăng giúp (tối đa 5, tổ trưởng 30 do quản trị cho).
-- Tin vẫn do người đăng giúp quản lý; người xem thấy "Anh A đăng giúp cô Sáu" và gọi số người đăng chọn.

alter table public.profiles
  add column help_limit int not null default 5 check (help_limit between 0 and 100),
  add column is_helper boolean not null default false;  -- sẵn lòng nhận "Nhờ đăng giùm" của bà con trong ấp

create table public.helped_people (
  id uuid primary key default gen_random_uuid(),
  helper_id uuid not null references public.profiles (id) on delete cascade,
  full_name text not null check (char_length(full_name) between 1 and 60),
  relation text check (relation is null or char_length(relation) <= 60),   -- VD: hàng xóm, má vợ
  phone text check (phone is null or phone ~ '^0[0-9]{9}$'),
  commune text check (commune is null or char_length(commune) <= 80),
  lat double precision,
  lng double precision,
  consent_at timestamptz not null default now(),   -- người đăng giúp đã hỏi ý cô chú
  created_at timestamptz not null default now()
);
create index helped_people_helper_idx on public.helped_people (helper_id);
alter table public.helped_people enable row level security;
create policy "helped people: của mình" on public.helped_people for select to authenticated
  using (helper_id = (select auth.uid()));
create policy "helped people: tự sửa" on public.helped_people for update to authenticated
  using (helper_id = (select auth.uid())) with check (helper_id = (select auth.uid()));
create policy "helped people: tự xoá" on public.helped_people for delete to authenticated
  using (helper_id = (select auth.uid()));

-- Thêm người nhờ đăng giùm (giữ giới hạn). Trả về id hoặc lỗi: full | bad | not_allowed.
create or replace function public.add_helped_person(p_name text, p_relation text, p_phone text, p_commune text,
                                                    p_lat float8, p_lng float8)
returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); p public.profiles; nid uuid; ph text := nullif(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), '');
begin
  select * into p from public.profiles where id = me;
  if not found or p.is_banned or p.full_name is null then return jsonb_build_object('error', 'not_allowed'); end if;
  if nullif(trim(coalesce(p_name, '')), '') is null then return jsonb_build_object('error', 'bad'); end if;
  if ph is not null and ph like '84%' then ph := '0' || substr(ph, 3); end if;
  if ph is not null and ph !~ '^0[0-9]{9}$' then return jsonb_build_object('error', 'bad_phone'); end if;
  perform 1 from public.profiles where id = me for update;
  if (select count(*) from public.helped_people where helper_id = me) >= p.help_limit then
    return jsonb_build_object('error', 'full');
  end if;
  insert into public.helped_people (helper_id, full_name, relation, phone, commune, lat, lng)
  values (me, left(trim(p_name), 60), left(nullif(trim(coalesce(p_relation, '')), ''), 60), ph,
          left(coalesce(nullif(trim(coalesce(p_commune, '')), ''), p.commune), 80),
          coalesce(p_lat, p.lat), coalesce(p_lng, p.lng))
  returning id into nid;
  return jsonb_build_object('id', nid);
end $$;

-- Tin việc / tin bán đăng giùm: tên + số gọi được chép vào tin (người xem không đọc được danh sách người nhờ).
alter table public.jobs
  add column for_person uuid references public.helped_people (id) on delete set null,
  add column for_name text check (for_name is null or char_length(for_name) <= 60),
  add column for_phone text check (for_phone is null or char_length(for_phone) <= 15);
alter table public.produce_listings
  add column for_person uuid references public.helped_people (id) on delete set null,
  add column for_name text check (for_name is null or char_length(for_name) <= 60),
  add column for_phone text check (for_phone is null or char_length(for_phone) <= 15);

-- Kiểm tra người nhờ là của người đăng; chép tên. for_phone: client gửi 'person' để dùng số cô chú, khác thì gọi người đăng.
create or replace function public.fill_for_person() returns trigger
language plpgsql security definer set search_path = public as $$
declare h public.helped_people;
begin
  if new.for_person is null then
    -- Bỏ người nhờ khỏi danh sách (on delete set null): tin cũ vẫn giữ tên; không cho tự gõ tên khác
    if tg_op = 'UPDATE' then new.for_name := old.for_name; new.for_phone := old.for_phone;
    else new.for_name := null; new.for_phone := null; end if;
    return new;
  end if;
  if tg_op = 'UPDATE' and new.for_person is not distinct from old.for_person
     and new.for_name is not distinct from old.for_name and new.for_phone is not distinct from old.for_phone then
    return new;
  end if;
  select * into h from public.helped_people where id = new.for_person and helper_id = new.owner_id;
  if not found then raise exception 'for_person không phải người bạn đăng giúp'; end if;
  new.for_name := h.full_name;
  new.for_phone := case when new.for_phone = 'person' and h.phone is not null then '84' || substr(h.phone, 2) end;
  return new;
end $$;
revoke all on function public.fill_for_person() from public, anon, authenticated;
create trigger jobs_fill_for_person before insert or update of for_person, for_name, for_phone on public.jobs
  for each row execute function public.fill_for_person();
create trigger listings_fill_for_person before insert or update of for_person, for_name, for_phone on public.produce_listings
  for each row execute function public.fill_for_person();

-- Nhờ đăng giùm: bà con (có tài khoản nhưng ngại gõ) nói 1 câu, người đăng giúp trong ấp nhận được thông báo.
create table public.help_requests (
  id uuid primary key default gen_random_uuid(),
  from_id uuid not null references public.profiles (id) on delete cascade,
  to_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('viec', 'ban', 'khac')),
  body text not null check (char_length(body) between 1 and 500),
  status text not null default 'open' check (status in ('open', 'done', 'declined')),
  created_at timestamptz not null default now()
);
create index help_requests_to_idx on public.help_requests (to_id, status, created_at desc);
alter table public.help_requests enable row level security;
create policy "help requests: hai bên xem" on public.help_requests for select to authenticated
  using (from_id = (select auth.uid()) or to_id = (select auth.uid()));
create policy "help requests: người gửi rút" on public.help_requests for delete to authenticated
  using (from_id = (select auth.uid()));

-- Người đăng giúp gần tôi: cùng ấp, hoặc trong 5 km.
create or replace function public.helpers_near_me()
returns table (id uuid, full_name text, hamlet text, same_hamlet boolean)
language sql stable security definer set search_path = public as $$
  with me as (select * from public.profiles where id = auth.uid())
  select x.id, x.full_name, h.name, (x.hamlet_id is not null and x.hamlet_id = me.hamlet_id)
    from public.profiles x cross join me left join public.hamlets h on h.id = x.hamlet_id
   where x.is_helper and x.id <> me.id and not x.is_banned and x.full_name is not null
     and ((x.hamlet_id is not null and x.hamlet_id = me.hamlet_id)
          or (x.lat is not null and me.lat is not null and public.km_between(x.lat, x.lng, me.lat, me.lng) <= 5))
   order by 4 desc, 2
   limit 30;
$$;

create or replace function public.request_help(p_to uuid, p_kind text, p_body text) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); p public.profiles; rid uuid;
begin
  select * into p from public.profiles where id = me;
  if not found or p.is_banned or p.full_name is null then return 'not_allowed'; end if;
  if p_kind not in ('viec', 'ban', 'khac') or nullif(trim(coalesce(p_body, '')), '') is null then return 'bad'; end if;
  if not exists (select 1 from public.helpers_near_me() h where h.id = p_to) then return 'far'; end if;
  if (select count(*) from public.help_requests where from_id = me and created_at > now() - interval '24 hours') >= 5 then
    return 'too_many';
  end if;
  insert into public.help_requests (from_id, to_id, kind, body) values (me, p_to, p_kind, left(trim(p_body), 500))
  returning id into rid;
  insert into public.notifications (user_id, kind, title, body, url, dedupe)
  values (p_to, 'help', '🙏 ' || p.full_name || ' nhờ bạn đăng giùm', left(trim(p_body), 120), '/dang-giup', 'help:' || rid);
  return 'ok';
end $$;

-- Người đăng giúp trả lời: done (đã đăng) / declined (không giúp được); báo lại người nhờ.
create or replace function public.answer_help_request(p_id uuid, p_status text, p_url text default null) returns text
language plpgsql security definer set search_path = public as $$
declare r public.help_requests; nm text;
begin
  if p_status not in ('done', 'declined') then return 'bad'; end if;
  update public.help_requests set status = p_status where id = p_id and to_id = auth.uid() and status = 'open' returning * into r;
  if not found then return 'gone'; end if;
  select full_name into nm from public.profiles where id = r.to_id;
  perform public.notify(r.from_id, 'help',
    case when p_status = 'done' then '✅ ' || coalesce(nm, 'Bà con') || ' đã đăng giùm bạn' else coalesce(nm, 'Bà con') || ' chưa đăng giùm được' end,
    left(r.body, 100),
    case when p_status = 'done' and p_url ~ '^/(viec|cho)/[0-9a-f-]{36}$' then p_url else '/dang-giup/nho' end, null);
  return 'ok';
end $$;

-- Quản trị: cho làm tổ trưởng (đăng giúp tới 30 người) hoặc trả về 5.
create or replace function public.admin_set_help_limit(p_user uuid, p_limit int) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not admin'; end if;
  update public.profiles set help_limit = greatest(0, least(100, p_limit)) where id = p_user;
end $$;

-- help_limit không nằm trong cột được tự sửa (column grants); is_helper thì tự bật / tắt.
grant update (is_helper) on public.profiles to authenticated;

revoke all on function public.add_helped_person(text, text, text, text, float8, float8), public.helpers_near_me(),
  public.request_help(uuid, text, text), public.answer_help_request(uuid, text, text), public.admin_set_help_limit(uuid, int) from public, anon;
grant execute on function public.add_helped_person(text, text, text, text, float8, float8), public.helpers_near_me(),
  public.request_help(uuid, text, text), public.answer_help_request(uuid, text, text), public.admin_set_help_limit(uuid, int) to authenticated;
