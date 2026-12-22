-- Tìm xe chở hàng (bậc 1): người bán đăng chuyến, người có xe quanh đó bấm "Tôi chở được" kèm giá đề nghị,
-- người đăng chọn 1 xe, chở xong thì báo xong và chấm sao cho nhau.
-- App KHÔNG điều xe, KHÔNG ấn định giá cước, KHÔNG thu tiền: hai bên tự thỏa và tự trả với nhau.
-- Bất kỳ vai trò nào cũng bật được "Tôi nhận chở hàng thuê" (người làm, đội máy, thương lái có xe...).

-- 1. Hồ sơ xe
alter table public.profiles
  add column haul_on boolean not null default false,
  add column haul_vehicle text check (haul_vehicle is null or haul_vehicle in ('xe_tai', 'xe_tai_lon', 'xe_ba_gac', 'ghe', 'xe_may')),
  add column haul_capacity_kg int check (haul_capacity_kg is null or haul_capacity_kg between 50 and 40000),
  add column haul_radius_km int not null default 20 check (haul_radius_km between 1 and 200),
  add column haul_helper boolean not null default false,
  add column haul_cover boolean not null default false,
  add column haul_permit boolean not null default false,   -- tự khai có giấy phép kinh doanh vận tải + phù hiệu
  add column haul_trip_count int not null default 0;
grant update (haul_on, haul_vehicle, haul_capacity_kg, haul_radius_km, haul_helper, haul_cover, haul_permit) on public.profiles to authenticated;

-- 2. Chuyến hàng cần chở
create table public.haul_trips (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  listing_id uuid references public.produce_listings (id) on delete set null,
  goods text not null check (char_length(goods) between 2 and 80),
  quantity_kg numeric(10, 1) check (quantity_kg is null or (quantity_kg > 0 and quantity_kg <= 1000000)),
  from_place text not null check (char_length(from_place) between 2 and 120),
  to_place text not null check (char_length(to_place) between 2 and 120),
  trip_date date not null,
  trip_time text check (trip_time is null or char_length(trip_time) <= 40),
  need_helper boolean not null default false,
  need_cover boolean not null default false,
  price_offer bigint check (price_offer is null or price_offer between 1000 and 1000000000),
  note text check (note is null or char_length(note) <= 500),
  commune text,
  district text,
  lat float8,
  lng float8,
  status text not null default 'open' check (status in ('open', 'booked', 'done', 'cancelled', 'hidden')),
  driver_id uuid references public.profiles (id) on delete set null,
  agreed_price bigint,
  done_at timestamptz,
  created_at timestamptz not null default now()
);
create index haul_trips_open_idx on public.haul_trips (trip_date) where status = 'open';
create index haul_trips_owner_idx on public.haul_trips (owner_id, created_at desc);
create index haul_trips_driver_idx on public.haul_trips (driver_id) where driver_id is not null;

create table public.haul_bids (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.haul_trips (id) on delete cascade,
  driver_id uuid not null references public.profiles (id) on delete cascade,
  price bigint check (price is null or price between 1000 and 1000000000),
  note text check (note is null or char_length(note) <= 200),
  status text not null default 'pending' check (status in ('pending', 'chosen', 'declined', 'withdrawn')),
  created_at timestamptz not null default now(),
  unique (trip_id, driver_id)
);
create index haul_bids_driver_idx on public.haul_bids (driver_id, created_at desc);

alter table public.haul_trips enable row level security;
alter table public.haul_bids enable row level security;
create policy "haul trips: đã đăng nhập thì xem chuyến chưa ẩn" on public.haul_trips for select to authenticated
  using (status <> 'hidden' or owner_id = auth.uid() or public.is_admin());
create policy "haul bids: người đăng chuyến và người nhận xem" on public.haul_bids for select to authenticated
  using (driver_id = auth.uid() or public.is_admin()
         or exists (select 1 from public.haul_trips t where t.id = trip_id and t.owner_id = auth.uid()));

create or replace function public.haul_vehicle_label(p text) returns text language sql immutable as $$
  select case p when 'xe_tai' then 'Xe tải nhỏ' when 'xe_tai_lon' then 'Xe tải lớn' when 'xe_ba_gac' then 'Ba gác máy'
                when 'ghe' then 'Ghe, xuồng' when 'xe_may' then 'Xe máy' else 'Xe' end;
$$;

-- 3. Đăng chuyến. Lấy vị trí từ tin bán (nếu là tin của mình) hoặc từ hồ sơ. Báo người có xe trong bán kính họ chạy.
create or replace function public.post_haul_trip(p_listing uuid, p_goods text, p_qty numeric, p_from text, p_to text, p_date date,
                                                 p_time text, p_helper boolean, p_cover boolean, p_price bigint, p_note text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); p public.profiles; l public.produce_listings; t public.haul_trips;
        today date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
        v_lat float8; v_lng float8; v_commune text; v_district text;
begin
  select * into p from public.profiles where id = me;
  if not found or p.is_banned or p.full_name is null then return jsonb_build_object('error', 'not_allowed'); end if;
  if char_length(trim(coalesce(p_goods, ''))) < 2 or char_length(trim(coalesce(p_from, ''))) < 2 or char_length(trim(coalesce(p_to, ''))) < 2 then
    return jsonb_build_object('error', 'bad');
  end if;
  if p_date is null or p_date < today or p_date > today + 60 then return jsonb_build_object('error', 'bad_date'); end if;
  if p_qty is not null and (p_qty <= 0 or p_qty > 1000000) then return jsonb_build_object('error', 'bad'); end if;
  if p_price is not null and (p_price < 1000 or p_price > 1000000000) then return jsonb_build_object('error', 'bad'); end if;
  if (select count(*) from public.haul_trips where owner_id = me and created_at > now() - interval '24 hours') >= 10 then
    return jsonb_build_object('error', 'too_many');
  end if;
  v_lat := p.lat; v_lng := p.lng; v_commune := p.commune; v_district := p.district;
  if p_listing is not null then
    select * into l from public.produce_listings where id = p_listing and owner_id = me;
    if found then
      v_lat := coalesce(l.lat, p.lat); v_lng := coalesce(l.lng, p.lng);
      v_commune := coalesce(l.commune, p.commune); v_district := coalesce(l.district, p.district);
    end if;
  end if;
  insert into public.haul_trips (owner_id, listing_id, goods, quantity_kg, from_place, to_place, trip_date, trip_time,
                                 need_helper, need_cover, price_offer, note, commune, district, lat, lng)
  values (me, l.id, left(trim(p_goods), 80), round(p_qty, 1), left(trim(p_from), 120), left(trim(p_to), 120), p_date,
          left(nullif(trim(coalesce(p_time, '')), ''), 40), coalesce(p_helper, false), coalesce(p_cover, false), p_price,
          left(nullif(trim(coalesce(p_note, '')), ''), 500), v_commune, v_district, v_lat, v_lng)
  returning * into t;
  insert into public.notifications (user_id, kind, title, body, url, dedupe)
  select x.id, 'haul_trip',
         left('🚚 Cần xe chở: ' || t.goods || coalesce(' · ' || trim(to_char(t.quantity_kg, 'FM999G999G990D0')) || ' ký', ''), 120),
         left(t.from_place || ' → ' || t.to_place || ' · ' || to_char(t.trip_date, 'DD/MM'), 200),
         '/xe-cho/' || t.id, 'ht:' || t.id
    from public.profiles x
   where x.haul_on and not x.is_banned and x.id <> me
     and case when t.lat is not null and x.lat is not null
              then public.km_between(t.lat, t.lng, x.lat, x.lng) <= x.haul_radius_km
              else lower(trim(coalesce(x.district, ''))) = lower(trim(coalesce(t.district, '-')))
                or lower(trim(coalesce(x.commune, ''))) = lower(trim(coalesce(t.commune, '-'))) end
   limit 300
  on conflict (user_id, dedupe) do nothing;
  return jsonb_build_object('id', t.id);
end $$;

-- 4. Người có xe: "Tôi chở được" (gửi lại thì sửa giá). Trả về ok | not_hauler | not_open | own | bad | banned.
create or replace function public.bid_haul_trip(p_trip uuid, p_price bigint, p_note text) returns text
language plpgsql security definer set search_path = public as $$
declare me public.profiles; t public.haul_trips; first boolean;
begin
  select * into me from public.profiles where id = auth.uid();
  if me.id is null then return 'not_hauler'; end if;
  if me.is_banned then return 'banned'; end if;
  if not me.haul_on then return 'not_hauler'; end if;
  select * into t from public.haul_trips where id = p_trip;
  if not found or t.status <> 'open' or t.trip_date < (now() at time zone 'Asia/Ho_Chi_Minh')::date then return 'not_open'; end if;
  if t.owner_id = me.id then return 'own'; end if;
  if p_price is not null and (p_price < 1000 or p_price > 1000000000) then return 'bad'; end if;
  first := not exists (select 1 from public.haul_bids where trip_id = p_trip and driver_id = me.id and status = 'pending');
  insert into public.haul_bids (trip_id, driver_id, price, note)
  values (p_trip, me.id, p_price, left(nullif(trim(coalesce(p_note, '')), ''), 200))
  on conflict (trip_id, driver_id) do update set price = excluded.price, note = excluded.note, status = 'pending', created_at = now();
  if first then
    insert into public.notifications (user_id, kind, title, body, url, dedupe)
    values (t.owner_id, 'haul_bid',
            left('🚚 ' || coalesce(me.full_name, 'Người có xe') || ' chở được ' || t.goods, 120),
            public.haul_vehicle_label(me.haul_vehicle)
              || coalesce(' · đề nghị ' || trim(to_char(p_price, 'FM999G999G999')) || 'đ', '') || ' · Chạm để xem và gọi',
            '/xe-cho/' || t.id, 'hb:' || t.id || ':' || me.id)
    on conflict (user_id, dedupe) do update set read_at = null, created_at = now();
  end if;
  return 'ok';
end $$;

create or replace function public.withdraw_haul_bid(p_trip uuid) returns text
language plpgsql security definer set search_path = public as $$
begin
  update public.haul_bids b set status = 'withdrawn'
    from public.haul_trips t
   where b.trip_id = p_trip and b.driver_id = auth.uid() and b.status = 'pending' and t.id = b.trip_id and t.status = 'open';
  return case when found then 'ok' else 'not_pending' end;
end $$;

-- 5. Người đăng chọn 1 xe: chuyến thành "đã có xe", báo xe được chọn và các xe khác.
create or replace function public.choose_haul_bid(p_bid uuid) returns text
language plpgsql security definer set search_path = public as $$
declare b public.haul_bids; t public.haul_trips; oname text;
begin
  select * into b from public.haul_bids where id = p_bid;
  if not found then return 'not_yours'; end if;
  select * into t from public.haul_trips where id = b.trip_id and owner_id = auth.uid() for update;
  if not found then return 'not_yours'; end if;
  if t.status <> 'open' then return 'not_open'; end if;
  if b.status <> 'pending' then return 'not_pending'; end if;
  update public.haul_trips set status = 'booked', driver_id = b.driver_id, agreed_price = coalesce(b.price, t.price_offer) where id = t.id;
  update public.haul_bids set status = case when id = b.id then 'chosen' else 'declined' end where trip_id = t.id and status = 'pending';
  select coalesce(full_name, 'Chủ hàng') into oname from public.profiles where id = t.owner_id;
  perform public.notify(b.driver_id, 'haul_chosen', '🎉 ' || oname || ' chọn xe của bạn',
                        left(t.goods || ' · ' || to_char(t.trip_date, 'DD/MM') || ' · ' || t.from_place, 200), '/xe-cho/' || t.id, null);
  insert into public.notifications (user_id, kind, title, body, url, dedupe)
  select x.driver_id, 'haul_taken', left('Chuyến ' || t.goods || ' đã có xe', 120), 'Cảm ơn bạn đã nhận lời. Lần sau nhé!',
         '/xe-cho/' || t.id, 'hx:' || t.id
    from public.haul_bids x where x.trip_id = t.id and x.status = 'declined'
  on conflict (user_id, dedupe) do nothing;
  return 'ok';
end $$;

-- 6. Chở xong (người đăng báo) / huỷ chuyến.
create or replace function public.finish_haul_trip(p_trip uuid) returns text
language plpgsql security definer set search_path = public as $$
declare t public.haul_trips;
begin
  select * into t from public.haul_trips where id = p_trip and owner_id = auth.uid() for update;
  if not found then return 'not_yours'; end if;
  if t.status <> 'booked' then return 'not_booked'; end if;
  update public.haul_trips set status = 'done', done_at = now() where id = t.id;
  update public.profiles set haul_trip_count = haul_trip_count + 1 where id = t.driver_id;
  perform public.notify(t.driver_id, 'haul_done', '✅ Chuyến ' || t.goods || ' đã xong', 'Chạm để chấm sao cho chủ hàng', '/xe-cho/' || t.id, null);
  return 'ok';
end $$;

create or replace function public.cancel_haul_trip(p_trip uuid) returns text
language plpgsql security definer set search_path = public as $$
declare t public.haul_trips;
begin
  select * into t from public.haul_trips where id = p_trip and owner_id = auth.uid() for update;
  if not found then return 'not_yours'; end if;
  if t.status not in ('open', 'booked') then return 'not_open'; end if;
  update public.haul_trips set status = 'cancelled' where id = t.id;
  insert into public.notifications (user_id, kind, title, body, url, dedupe)
  select d, 'haul_cancel', left('Chuyến ' || t.goods || ' đã huỷ', 120), 'Chủ hàng không cần xe nữa.', '/xe-cho/' || t.id, 'hc:' || t.id
    from (select t.driver_id as d where t.driver_id is not null
          union select driver_id from public.haul_bids where trip_id = t.id and status = 'pending') s
   where d is not null
  on conflict (user_id, dedupe) do nothing;
  update public.haul_bids set status = 'declined' where trip_id = t.id and status = 'pending';
  return 'ok';
end $$;

-- 7. Giá tham khảo: giá đã chốt của chuyến xong quanh đó (30 km, 90 ngày). Chỉ tham khảo, không phải giá app đặt.
create or replace function public.haul_price_hint(p_lat float8, p_lng float8) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('n', count(*), 'min', min(agreed_price), 'max', max(agreed_price),
                            'median', percentile_cont(0.5) within group (order by agreed_price))
    from public.haul_trips
   where status = 'done' and agreed_price is not null and done_at > now() - interval '90 days'
     and p_lat is not null and lat is not null and public.km_between(p_lat, p_lng, lat, lng) <= 30;
$$;

-- 8. Sắp thu hoạch quanh đây (gom theo xã + loại cây) cho người có xe / thương lái: biết trước để xếp lịch xe.
-- Chỉ thửa chủ ruộng đã bật "Cho thương lái thấy ngày thu". Không trả tên người, không trả toạ độ.
create or replace function public.harvest_soon_near(p_lat float8, p_lng float8, p_km int default 20, p_days int default 10)
returns jsonb language sql stable security definer set search_path = public as $$
  with me as (
    select 1 from public.profiles where id = auth.uid() and not is_banned and (haul_on or role = 'buyer' or is_admin)
  ),
  today as (select (now() at time zone 'Asia/Ho_Chi_Minh')::date as d),
  rows as (
    select coalesce(nullif(trim(p.commune), ''), 'Không rõ xã') as commune,
           case when t.crop = 'khac' then coalesce(t.crop_name, 'Khác') else t.crop end as crop,
           t.crop = 'khac' as custom, t.expected_kg, t.harvest_date
      from public.plots t join public.profiles p on p.id = t.owner_id, today
     where exists (select 1 from me) and t.share_harvest and t.status = 'growing' and not p.is_banned
       and t.harvest_date between today.d and today.d + greatest(1, least(coalesce(p_days, 10), 30))
       and p_lat is not null and coalesce(t.lat, p.lat) is not null
       and public.km_between(p_lat, p_lng, coalesce(t.lat, p.lat), coalesce(t.lng, p.lng)) <= greatest(1, least(coalesce(p_km, 20), 100))
  ),
  g as (
    select commune, crop, bool_or(custom) as custom, count(*) as plots, sum(expected_kg) as kg, min(harvest_date) as first_day
      from rows group by commune, crop order by min(harvest_date) limit 20
  )
  select coalesce(jsonb_agg(jsonb_build_object('commune', commune, 'crop', crop, 'custom', custom, 'plots', plots,
                                               'kg', kg, 'first_day', first_day) order by first_day), '[]'::jsonb)
    from g;
$$;

revoke all on function public.post_haul_trip(uuid, text, numeric, text, text, date, text, boolean, boolean, bigint, text) from public, anon;
revoke all on function public.bid_haul_trip(uuid, bigint, text) from public, anon;
revoke all on function public.withdraw_haul_bid(uuid) from public, anon;
revoke all on function public.choose_haul_bid(uuid) from public, anon;
revoke all on function public.finish_haul_trip(uuid) from public, anon;
revoke all on function public.cancel_haul_trip(uuid) from public, anon;
revoke all on function public.haul_price_hint(float8, float8) from public, anon;
revoke all on function public.harvest_soon_near(float8, float8, int, int) from public, anon;
grant execute on function public.post_haul_trip(uuid, text, numeric, text, text, date, text, boolean, boolean, bigint, text) to authenticated;
grant execute on function public.bid_haul_trip(uuid, bigint, text) to authenticated;
grant execute on function public.withdraw_haul_bid(uuid) to authenticated;
grant execute on function public.choose_haul_bid(uuid) to authenticated;
grant execute on function public.finish_haul_trip(uuid) to authenticated;
grant execute on function public.cancel_haul_trip(uuid) to authenticated;
grant execute on function public.haul_price_hint(float8, float8) to authenticated;
grant execute on function public.harvest_soon_near(float8, float8, int, int) to authenticated;

-- 9. Chấm sao sau chuyến xong (chủ hàng ↔ người chở), dùng chung bảng ratings.
alter table public.ratings
  add column trip_id uuid references public.haul_trips (id) on delete cascade,
  drop constraint ratings_target,
  add constraint ratings_target check (job_id is not null or offer_id is not null or trip_id is not null);
create unique index ratings_trip_once on public.ratings (trip_id, from_id, to_id);
create policy "ratings: chấm người đã chở hàng cùng"
  on public.ratings for insert to authenticated
  with check (
    from_id = auth.uid() and to_id <> auth.uid() and public.is_active_user()
    and trip_id is not null and job_id is null and offer_id is null
    and exists (
      select 1 from public.haul_trips t
       where t.id = ratings.trip_id and t.status = 'done'
         and ((t.owner_id = auth.uid() and t.driver_id = ratings.to_id)
           or (t.driver_id = auth.uid() and t.owner_id = ratings.to_id))
    )
  );
