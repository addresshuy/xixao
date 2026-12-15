-- Báo nhanh chuyện chung: nước mặn, sâu bệnh, mưa đá gió lốc, mất trộm, giá rớt, dịch vật nuôi.
-- Tin mới chỉ báo cho bà con trong 5 km; đủ 3 nhà (kể cả người báo) xác nhận mới báo cho cả vùng 10 km.
-- Tin tự hết sau 72 giờ; mỗi lần có người xác nhận thì còn ít nhất 24 giờ nữa.

create table public.alerts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('man', 'sau', 'thoi_tiet', 'trom', 'gia', 'vat_nuoi')),
  body text check (body is null or char_length(body) <= 300),
  photo text check (photo is null or char_length(photo) <= 200),             -- đường dẫn trong bucket 'posts'
  measure numeric(4, 1) check (measure is null or (measure >= 0 and measure <= 60)), -- độ mặn ‰
  crop text check (crop is null or char_length(crop) <= 40),
  pest_key text check (pest_key is null or char_length(pest_key) <= 40),
  price int check (price is null or price between 100 and 10000000),         -- giá rớt: đồng/ký
  lat double precision,
  lng double precision,
  commune text,
  district text,
  hamlet_id uuid references public.hamlets (id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'hidden')),
  yes_count int not null default 1,   -- tính cả người báo
  no_count int not null default 0,
  expires_at timestamptz not null default now() + interval '72 hours',
  confirmed_at timestamptz,
  created_at timestamptz not null default now()
);
create index alerts_live_idx on public.alerts (expires_at desc) where status <> 'hidden';
create index alerts_author_idx on public.alerts (author_id, created_at desc);

create table public.alert_votes (
  alert_id uuid not null references public.alerts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  yes boolean not null,
  measure numeric(4, 1) check (measure is null or (measure >= 0 and measure <= 60)),
  lat double precision,
  lng double precision,
  hamlet_id uuid references public.hamlets (id) on delete set null,
  commune text,
  created_at timestamptz not null default now(),
  primary key (alert_id, user_id)
);
create index alert_votes_user_idx on public.alert_votes (user_id);

alter table public.alerts enable row level security;
alter table public.alert_votes enable row level security;
create policy "alerts: xem tin chưa bị ẩn" on public.alerts for select to authenticated
  using (status <> 'hidden' or author_id = (select auth.uid()) or (select public.is_admin()));
create policy "alerts: tự xoá tin" on public.alerts for delete to authenticated
  using (author_id = (select auth.uid()));
create policy "alert votes: xem của mình" on public.alert_votes for select to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.alert_label(p_kind text) returns text
language sql immutable as $$
  select case p_kind
    when 'man' then 'Nước mặn, nước lên' when 'sau' then 'Sâu bệnh bộc phát' when 'thoi_tiet' then 'Mưa đá, gió lốc'
    when 'trom' then 'Mất trộm, người lạ' when 'gia' then 'Giá rớt, bị ép giá' when 'vat_nuoi' then 'Dịch trên vật nuôi'
    else 'Báo nhanh' end;
$$;

-- Người này có ở gần tin không: có GPS thì trong p_km, không thì cùng xã.
create or replace function public.alert_near(a public.alerts, p public.profiles, p_km float8) returns boolean
language sql stable as $$
  select case
    when a.lat is not null and p.lat is not null then public.km_between(a.lat, a.lng, p.lat, p.lng) <= p_km
    else lower(trim(coalesce(a.commune, ''))) <> '' and lower(trim(coalesce(a.commune, ''))) = lower(trim(coalesce(p.commune, '')))
  end;
$$;

-- Báo nhanh. Nước mặn: nếu gần đó (3 km) đã có tin nước mặn còn hạn thì số đo được gộp vào tin đó như một lần xác nhận.
-- Trả về jsonb {id, merged} hoặc {error: not_allowed | no_place | too_many | bad}.
create or replace function public.post_alert(p_kind text, p_body text default null, p_photo text default null,
                                             p_measure numeric default null, p_crop text default null,
                                             p_pest text default null, p_price int default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); p public.profiles; a public.alerts; nm text; near_id uuid;
begin
  select * into p from public.profiles where id = me;
  if not found or p.is_banned or p.full_name is null then return jsonb_build_object('error', 'not_allowed'); end if;
  if p.lat is null and coalesce(trim(p.commune), '') = '' then return jsonb_build_object('error', 'no_place'); end if;
  if p_kind not in ('man', 'sau', 'thoi_tiet', 'trom', 'gia', 'vat_nuoi') then return jsonb_build_object('error', 'bad'); end if;
  if p_measure is not null and (p_measure < 0 or p_measure > 60) then return jsonb_build_object('error', 'bad'); end if;
  if (select count(*) from public.alerts where author_id = me and created_at > now() - interval '24 hours') >= 5 then
    return jsonb_build_object('error', 'too_many');
  end if;

  if p_kind = 'man' and p_measure is not null and p.lat is not null then
    select x.id into near_id from public.alerts x
     where x.kind = 'man' and x.status <> 'hidden' and x.expires_at > now() and x.author_id <> me and x.lat is not null
       and public.km_between(x.lat, x.lng, p.lat, p.lng) <= 3
     order by x.created_at desc limit 1;
    if near_id is not null then
      perform public.vote_alert(near_id, true, p_measure);
      return jsonb_build_object('id', near_id, 'merged', true);
    end if;
  end if;

  insert into public.alerts (author_id, kind, body, photo, measure, crop, pest_key, price, lat, lng, commune, district, hamlet_id)
  values (me, p_kind, left(nullif(trim(coalesce(p_body, '')), ''), 300),
          case when p_photo like me::text || '/%' then left(p_photo, 200) end,
          case when p_kind = 'man' then round(p_measure, 1) end,
          case when p_kind in ('sau', 'gia') then left(nullif(p_crop, ''), 40) end,
          case when p_kind = 'sau' then left(nullif(p_pest, ''), 40) end,
          case when p_kind = 'gia' and p_price between 100 and 10000000 then p_price end,
          p.lat, p.lng, p.commune, p.district, p.hamlet_id)
  returning * into a;

  nm := coalesce(p.full_name, 'Bà con');
  insert into public.notifications (user_id, kind, title, body, url, dedupe)
  select x.id, 'alert', '📣 ' || public.alert_label(a.kind) || ' gần bạn',
         nm || ' báo' || coalesce(': ' || left(a.body, 80), '') || '. Chỗ bạn có vậy không?',
         '/bao-nhanh/' || a.id, 'alert:' || a.id
    from public.profiles x
   where x.id <> me and not x.is_banned and public.alert_near(a, x, 5)
   limit 300
  on conflict (user_id, dedupe) do nothing;
  return jsonb_build_object('id', a.id, 'merged', false);
end $$;

-- Hàng xóm xác nhận: "Chỗ tôi cũng vậy" (yes) hoặc "Chỗ tôi không thấy". Chỉ người trong 5 km (không GPS: cùng xã).
-- Trả về ok | own | far | gone | bad.
create or replace function public.vote_alert(p_id uuid, p_yes boolean, p_measure numeric default null) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); p public.profiles; a public.alerts; y int; n int;
begin
  select * into p from public.profiles where id = me;
  if not found or p.is_banned or p_yes is null then return 'bad'; end if;
  select * into a from public.alerts where id = p_id for update;
  if not found or a.status = 'hidden' or a.expires_at <= now() then return 'gone'; end if;
  if a.author_id = me then return 'own'; end if;
  if not public.alert_near(a, p, 5) then return 'far'; end if;
  if p_measure is not null and (p_measure < 0 or p_measure > 60) then return 'bad'; end if;

  insert into public.alert_votes (alert_id, user_id, yes, measure, lat, lng, hamlet_id, commune)
  values (p_id, me, p_yes, case when p_yes and a.kind = 'man' then round(p_measure, 1) end, p.lat, p.lng, p.hamlet_id, p.commune)
  on conflict (alert_id, user_id) do update
    set yes = excluded.yes, measure = coalesce(excluded.measure, alert_votes.measure), created_at = now();

  select 1 + count(*) filter (where yes), count(*) filter (where not yes) into y, n from public.alert_votes where alert_id = p_id;
  update public.alerts
     set yes_count = y, no_count = n,
         expires_at = case when p_yes then greatest(expires_at, now() + interval '24 hours') else expires_at end
   where id = p_id;

  if y >= 3 and a.status = 'pending' then
    update public.alerts set status = 'confirmed', confirmed_at = now(), expires_at = greatest(expires_at, now() + interval '72 hours')
     where id = p_id;
    perform public.notify(a.author_id, 'alert', '✅ Tin báo nhanh đã được xác nhận',
      'Đủ 3 nhà xác nhận: ' || public.alert_label(a.kind) || '. App đã báo cho bà con trong 10 km.', '/bao-nhanh/' || a.id, null);
    insert into public.notifications (user_id, kind, title, body, url, dedupe)
    select x.id, 'alert', '🚨 Đã xác nhận: ' || public.alert_label(a.kind),
           coalesce(left(a.body, 100), public.alert_label(a.kind)) || ' · ' || y || ' nhà xác nhận',
           '/bao-nhanh/' || a.id, 'alert-ok:' || a.id
      from public.profiles x
     where x.id <> a.author_id and not x.is_banned and public.alert_near(a, x, 10)
       and not exists (select 1 from public.alert_votes v where v.alert_id = a.id and v.user_id = x.id)
     limit 1000
    on conflict (user_id, dedupe) do nothing;
  end if;
  return 'ok';
end $$;

-- Độ mặn quanh đây: số đo trong 24 giờ qua và 24 giờ trước đó, gom theo ấp (không có ấp thì theo xã).
create or replace function public.salinity_board(p_km int default 20)
returns table (place text, now_avg numeric, prev_avg numeric, n_now int, last_at timestamptz)
language sql stable security definer set search_path = public as $$
  with me as (select * from public.profiles where id = auth.uid()),
  pts as (
    select a.measure, a.created_at as at, a.lat, a.lng, a.hamlet_id, a.commune from public.alerts a
     where a.kind = 'man' and a.measure is not null and a.status <> 'hidden' and a.created_at > now() - interval '48 hours'
    union all
    select v.measure, v.created_at, v.lat, v.lng, v.hamlet_id, v.commune from public.alert_votes v join public.alerts a on a.id = v.alert_id
     where a.kind = 'man' and a.status <> 'hidden' and v.measure is not null and v.created_at > now() - interval '48 hours'
  ),
  near as (
    select pts.*, coalesce(h.name, initcap(pts.commune), 'Không rõ') as place, pts.at > now() - interval '24 hours' as cur
      from pts cross join me left join public.hamlets h on h.id = pts.hamlet_id
     where (pts.lat is not null and me.lat is not null and public.km_between(pts.lat, pts.lng, me.lat, me.lng) <= p_km)
        or ((pts.lat is null or me.lat is null) and lower(trim(coalesce(pts.commune, ''))) = lower(trim(coalesce(me.commune, ''))))
  )
  select place,
         round(avg(measure) filter (where cur), 1),
         round(avg(measure) filter (where not cur), 1),
         (count(*) filter (where cur))::int,
         max(at)
    from near group by place
   having count(*) filter (where cur) > 0
   order by 2 desc nulls last
   limit 30;
$$;

-- Quản trị: ẩn / hiện tin báo nhanh sai.
create or replace function public.admin_hide_alert(p_id uuid, p_hide boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not admin'; end if;
  update public.alerts set status = case when p_hide then 'hidden' when yes_count >= 3 then 'confirmed' else 'pending' end where id = p_id;
end $$;

revoke all on function public.post_alert(text, text, text, numeric, text, text, int), public.vote_alert(uuid, boolean, numeric),
  public.salinity_board(int), public.admin_hide_alert(uuid, boolean) from public, anon;
grant execute on function public.post_alert(text, text, text, numeric, text, text, int), public.vote_alert(uuid, boolean, numeric),
  public.salinity_board(int), public.admin_hide_alert(uuid, boolean) to authenticated;
revoke all on function public.alert_near(public.alerts, public.profiles, float8) from public, anon;
