-- Thương lái là nơi bán lẻ (chợ đầu mối, siêu thị, bách hoá): chỗ nhận hàng, giờ nhận, cần đều mỗi ngày;
-- và giao hàng: người của mình đi lấy, thuê xe trên app, hoặc chủ ruộng chở tới.

-- 1. Hồ sơ nơi thu mua (tự khai)
alter table public.profiles
  add column buy_kind text check (buy_kind is null or buy_kind in ('thuong_lai', 'cho_dau_moi', 'sieu_thi', 'bach_hoa')),
  add column buy_market text check (buy_market is null or char_length(buy_market) <= 120), -- thương lái lớn: bán cho chợ đầu mối nào
  add column receive_place text check (receive_place is null or char_length(receive_place) <= 120),
  add column receive_hours text check (receive_hours is null or char_length(receive_hours) <= 60);
grant update (buy_kind, buy_market, receive_place, receive_hours) on public.profiles to authenticated;

-- 2. Tin cần mua: lấy hàng mỗi ngày, ai lo xe, nhận ở đâu, giờ nào
alter table public.buy_requests
  drop constraint buy_requests_frequency_check,
  add constraint buy_requests_frequency_check check (frequency in ('mot_lan', 'hang_ngay', 'hang_tuan', 'hang_thang', 'ca_vu')),
  add column truck text check (truck is null or truck in ('buyer', 'farmer')),
  add column receive_place text check (receive_place is null or char_length(receive_place) <= 120),
  add column receive_hours text check (receive_hours is null or char_length(receive_hours) <= 60);

-- 3. Chuyến đưa hàng về: một chuyến lấy được nhiều đơn.
--    nha: người của mình (hoặc xe quen), thue: đăng tìm xe trên app (trip_id).
create table public.deliveries (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('nha', 'thue')),
  driver_name text check (driver_name is null or char_length(driver_name) <= 60),
  driver_phone text check (driver_phone is null or driver_phone ~ '^0[0-9]{9}$'),
  driver_id uuid references public.profiles (id) on delete set null, -- số người chở có dùng app
  trip_id uuid unique references public.haul_trips (id) on delete set null,
  ship_date date not null,
  ship_time text check (ship_time is null or char_length(ship_time) <= 40),
  to_place text check (to_place is null or char_length(to_place) <= 120),
  -- cho: chưa đi lấy · dang: đang chở · toi: đã tới nơi · huy
  state text not null default 'cho' check (state in ('cho', 'dang', 'toi', 'huy')),
  arrived_at timestamptz,
  created_at timestamptz not null default now()
);
create index deliveries_buyer_idx on public.deliveries (buyer_id, created_at desc);
create index deliveries_driver_idx on public.deliveries (driver_id) where driver_id is not null;

alter table public.produce_offers
  add column delivery_id uuid references public.deliveries (id) on delete set null,
  add column picked_at timestamptz;
create index produce_offers_delivery_idx on public.produce_offers (delivery_id) where delivery_id is not null;

-- Người chở của chuyến: người được giao, hoặc xe đã chốt trên app
create or replace function public.is_delivery_driver(p_delivery uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.deliveries d left join public.haul_trips t on t.id = d.trip_id
                  where d.id = p_delivery and d.state <> 'huy'
                    and (d.arrived_at is null or d.arrived_at > now() - interval '7 days') -- xong 7 ngày thì thôi thấy số của chủ ruộng
                    and (d.driver_id = auth.uid() or (t.driver_id = auth.uid() and t.status in ('booked', 'done'))));
$$;
create or replace function public.in_delivery(p_delivery uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.produce_offers where delivery_id = p_delivery and farmer_id = auth.uid() and status in ('accepted', 'done'));
$$;
revoke all on function public.is_delivery_driver(uuid), public.in_delivery(uuid) from public, anon;
grant execute on function public.is_delivery_driver(uuid), public.in_delivery(uuid) to authenticated;

alter table public.deliveries enable row level security;
revoke insert, update, delete on public.deliveries from anon, authenticated;
create policy "deliveries: người trong chuyến xem" on public.deliveries for select to authenticated
  using (buyer_id = auth.uid() or public.is_delivery_driver(id) or public.in_delivery(id));

-- 4. Các chỗ lấy hàng của chuyến. Chỉ nơi mua và người chở xem; người chở không thấy giá mua.
create or replace function public.delivery_stops(p_delivery uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'offer', o.id, 'label', public.deal_label(o) || coalesce(' ' || l.variety, ''), 'kg', coalesce(o.weighed_kg - coalesce(o.deduct_kg, 0), o.quantity_kg),
           'date', o.pickup_date, 'name', coalesce(f.full_name, o.off_name, 'Chủ ruộng'),
           'phone', coalesce(l.for_phone, regexp_replace(f.phone, '^\+?84', '0'), o.off_phone),
           'place', coalesce(l.commune, f.commune), 'lat', coalesce(l.lat, f.lat), 'lng', coalesce(l.lng, f.lng),
           'picked', o.picked_at is not null, 'weighed', o.weigh_state is not null or o.status = 'done'
         ) order by o.picked_at is not null, coalesce(l.commune, f.commune), o.created_at), '[]'::jsonb)
    from public.deliveries d
    join public.produce_offers o on o.delivery_id = d.id and o.status in ('accepted', 'done')
    left join public.produce_listings l on l.id = o.listing_id
    left join public.profiles f on f.id = o.farmer_id
   where d.id = p_delivery and (d.buyer_id = auth.uid() or public.is_delivery_driver(d.id));
$$;

-- 5. Xếp người chở cho một hoặc nhiều đơn. p_replace: đổi người, đổi ngày của chuyến cũ (chuyến cũ bỏ).
create or replace function public.plan_delivery(p_offers uuid[], p_name text, p_phone text, p_date date, p_time text, p_to text,
                                                p_trip uuid default null, p_replace uuid default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); nm text; d public.deliveries; old public.deliveries; t public.haul_trips; o public.produce_offers; n int; drv uuid;
        ids uuid[]; first public.produce_listings; today date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
begin
  if not public.is_active_user() then return jsonb_build_object('error', 'banned'); end if;
  select array_agg(distinct x) into ids from unnest(p_offers) x;
  if ids is null or cardinality(ids) > 20 or p_date is null or p_date < today or p_date > today + 60 then return jsonb_build_object('error', 'bad'); end if;
  if p_trip is null and (char_length(trim(coalesce(p_name, ''))) < 2 or (p_phone is not null and p_phone !~ '^0[0-9]{9}$')) then return jsonb_build_object('error', 'bad_driver'); end if;
  if (select count(*) from public.deliveries where buyer_id = me and created_at > now() - interval '24 hours') >= 60 then return jsonb_build_object('error', 'limit'); end if;
  if p_trip is not null then
    select * into t from public.haul_trips where id = p_trip and owner_id = me and status = 'open' for update;
    if not found or exists (select 1 from public.deliveries where trip_id = p_trip) then return jsonb_build_object('error', 'bad'); end if;
  end if;
  if p_replace is not null then
    select * into old from public.deliveries where id = p_replace and buyer_id = me and state = 'cho' for update;
    if not found then return jsonb_build_object('error', 'moved'); end if;
    if exists (select 1 from public.haul_trips where id = old.trip_id and status in ('open', 'booked')) then return jsonb_build_object('error', 'by_trip'); end if;
  end if;
  perform 1 from public.produce_offers where id = any (ids) for update;
  select count(*) into n from public.produce_offers x
   where x.id = any (ids) and x.buyer_id = me and x.status = 'accepted' and coalesce(x.truck, 'buyer') = 'buyer'
     and (x.delivery_id is null or x.delivery_id = p_replace);
  if n <> cardinality(ids) then return jsonb_build_object('error', 'moved'); end if;

  if old.id is not null then
    update public.produce_offers set delivery_id = null, picked_at = null where delivery_id = old.id;
    update public.deliveries set state = 'huy' where id = old.id;
  end if;
  if p_trip is null and p_phone is not null then
    select id into drv from public.profiles where regexp_replace(phone, '^\+?84', '0') = p_phone and id <> me and not is_banned limit 1;
  end if;
  select coalesce(full_name, 'Người mua') into nm from public.profiles where id = me;
  insert into public.deliveries (buyer_id, kind, driver_name, driver_phone, driver_id, trip_id, ship_date, ship_time, to_place)
  values (me, case when p_trip is null then 'nha' else 'thue' end, case when p_trip is null then left(trim(p_name), 60) end, case when p_trip is null then p_phone end, drv, p_trip,
          p_date, left(nullif(trim(coalesce(p_time, '')), ''), 40), left(nullif(trim(coalesce(p_to, '')), ''), 120))
  returning * into d;
  update public.produce_offers set delivery_id = d.id, picked_at = null, truck = 'buyer', updated_at = now() where id = any (ids);

  if old.driver_id is not null and old.driver_id is distinct from drv then
    perform public.notify(old.driver_id, 'giao', left(nm || ' đã giao chuyến hàng cho người khác', 120), 'Bạn khỏi đi lấy chuyến này nữa.', '/giao-hang', null);
  end if;
  if drv is not null then
    perform public.notify(drv, 'giao', left('🚚 ' || nm || ' nhờ bạn đi lấy hàng', 120),
      left(cardinality(ids) || ' chỗ lấy · ' || to_char(p_date, 'DD/MM') || coalesce(' · ' || d.ship_time, '') || '. Chạm để xem chỗ lấy.', 200), '/giao-hang/' || d.id, null);
  end if;
  if p_trip is null then
    for o in select * from public.produce_offers where id = any (ids) and farmer_id is not null loop
      perform public.deal_push(o.farmer_id, '🚚 ' || nm || ' cho người tới lấy hàng',
        d.driver_name || coalesce(', ' || d.driver_phone, '') || ' · ' || to_char(p_date, 'DD/MM') || coalesce(' · ' || d.ship_time, '') || ' · ' || public.deal_label(o), o.id);
    end loop;
  else
    -- Chuyến thuê xe bắt đầu ở ruộng, không phải ở chỗ nơi mua: dời vị trí và báo thêm người có xe quanh ruộng
    select l.* into first from public.produce_offers x join public.produce_listings l on l.id = x.listing_id where x.id = any (ids) and l.lat is not null order by x.created_at limit 1;
    if first.id is not null then
      update public.haul_trips set lat = first.lat, lng = first.lng, commune = first.commune, district = first.district where id = t.id;
      insert into public.notifications (user_id, kind, title, body, url, dedupe)
      select x.id, 'haul_trip', left('🚚 Cần xe chở: ' || t.goods, 120), left(t.from_place || ' → ' || t.to_place || ' · ' || to_char(t.trip_date, 'DD/MM'), 200), '/xe-cho/' || t.id, 'ht:' || t.id
        from public.profiles x
       where x.haul_on and not x.is_banned and x.id <> me and x.lat is not null and public.km_between(first.lat, first.lng, x.lat, x.lng) <= x.haul_radius_km
       limit 300
      on conflict (user_id, dedupe) do nothing;
    end if;
  end if;
  return jsonb_build_object('id', d.id);
end $$;

-- 6. Đi lấy, tới nơi. Nơi mua hoặc người chở bấm. Chuyến thuê trên app thì "tới nơi" bấm ở trang chuyến xe (có tính tiền chở).
create or replace function public.delivery_step(p_delivery uuid, p_step text, p_offer uuid default null) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); d public.deliveries; nm text; o public.produce_offers;
begin
  if not public.is_active_user() then return 'banned'; end if;
  select * into d from public.deliveries where id = p_delivery for update;
  if not found or not (d.buyer_id = me or public.is_delivery_driver(d.id)) then return 'not_yours'; end if;
  if d.state not in ('cho', 'dang') then return 'moved'; end if;
  select coalesce(full_name, 'Người chở') into nm from public.profiles where id = me;
  if p_step in ('lay', 'chua') then
    select * into o from public.produce_offers where id = p_offer and delivery_id = d.id for update;
    if not found or (p_step = 'lay') = (o.picked_at is not null) then return 'moved'; end if;
    update public.produce_offers set picked_at = case when p_step = 'lay' then now() end where id = o.id;
    update public.deliveries set state = case when exists (select 1 from public.produce_offers where delivery_id = d.id and picked_at is not null) then 'dang' else 'cho' end where id = d.id;
    if p_step = 'lay' and me <> d.buyer_id then
      perform public.notify(d.buyer_id, 'giao', left('📦 ' || nm || ' đã lấy hàng', 120), left(public.deal_label(o) || ' · ' || public.deal_kg(o.quantity_kg), 200), '/giao-hang/' || d.id, null);
    end if;
  elsif p_step = 'toi' then
    if d.trip_id is not null and exists (select 1 from public.haul_trips where id = d.trip_id and status in ('open', 'booked')) then return 'by_trip'; end if;
    if not exists (select 1 from public.produce_offers where delivery_id = d.id and picked_at is not null) then return 'none_picked'; end if;
    update public.deliveries set state = 'toi', arrived_at = now() where id = d.id;
    -- Chỗ nào chưa lấy thì trả về danh sách chưa có người chở
    update public.produce_offers set delivery_id = null where delivery_id = d.id and picked_at is null;
    if me <> d.buyer_id then perform public.notify(d.buyer_id, 'giao', left('🏠 ' || nm || ' chở hàng tới nơi', 120), 'Chạm để cân, nhận hàng.', '/giao-hang/' || d.id, null); end if;
  else return 'bad';
  end if;
  return 'ok';
end $$;

-- Nơi mua bỏ chuyến, hoặc người được giao báo không chở được
create or replace function public.cancel_delivery(p_delivery uuid) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); d public.deliveries; nm text; o public.produce_offers;
begin
  select * into d from public.deliveries where id = p_delivery for update;
  if not found or (d.buyer_id <> me and d.driver_id is distinct from me) then return 'not_yours'; end if;
  if d.state <> 'cho' then return 'moved'; end if;
  if exists (select 1 from public.haul_trips where id = d.trip_id and status in ('open', 'booked')) then return 'by_trip'; end if;
  select coalesce(full_name, d.driver_name, 'Bà con') into nm from public.profiles where id = me;
  for o in select * from public.produce_offers where delivery_id = d.id and farmer_id is not null loop
    perform public.deal_push(o.farmer_id, '⚠️ Người tới lấy hàng có thay đổi', public.deal_label(o) || ' · Có người chở mới thì app báo bạn.', o.id);
  end loop;
  update public.produce_offers set delivery_id = null, picked_at = null where delivery_id = d.id;
  update public.deliveries set state = 'huy' where id = d.id;
  if me = d.buyer_id then
    perform public.notify(d.driver_id, 'giao', left(nm || ' bỏ chuyến lấy hàng ' || to_char(d.ship_date, 'DD/MM'), 120), 'Bạn khỏi đi lấy chuyến này nữa.', '/giao-hang', null);
  else
    perform public.notify(d.buyer_id, 'giao', left('⚠️ ' || nm || ' không chở được', 120), 'Chuyến ' || to_char(d.ship_date, 'DD/MM') || '. Chạm để xếp người khác.', '/giao-hang', null);
  end if;
  return 'ok';
end $$;

revoke all on function public.delivery_stops(uuid), public.plan_delivery(uuid[], text, text, date, text, text, uuid, uuid), public.delivery_step(uuid, text, uuid), public.cancel_delivery(uuid) from public, anon;
grant execute on function public.delivery_stops(uuid), public.plan_delivery(uuid[], text, text, date, text, text, uuid, uuid), public.delivery_step(uuid, text, uuid), public.cancel_delivery(uuid) to authenticated;

-- 7. Chuyến thuê trên app đổi trạng thái thì chuyến đưa hàng về đổi theo
create or replace function public.trip_sync_delivery() returns trigger
language plpgsql security definer set search_path = public as $$
declare d public.deliveries; o public.produce_offers; dn text; dp text; nm text;
begin
  select * into d from public.deliveries where trip_id = new.id and state in ('cho', 'dang');
  if not found then return null; end if;
  if new.status = 'booked' then
    update public.deliveries set ship_date = new.trip_date, ship_time = coalesce(new.trip_time, ship_time) where id = d.id;
    select coalesce(full_name, 'Người có xe'), regexp_replace(phone, '^\+?84', '0') into dn, dp from public.profiles where id = new.driver_id;
    select coalesce(full_name, 'Người mua') into nm from public.profiles where id = d.buyer_id;
    for o in select * from public.produce_offers where delivery_id = d.id and farmer_id is not null loop
      perform public.deal_push(o.farmer_id, '🚚 ' || nm || ' cho xe tới lấy hàng',
        dn || coalesce(', ' || dp, '') || ' · ' || to_char(new.trip_date, 'DD/MM') || coalesce(' · ' || new.trip_time, '') || ' · ' || public.deal_label(o), o.id);
    end loop;
  elsif new.status = 'done' and new.driver_id is not null then
    update public.produce_offers set picked_at = coalesce(picked_at, now()) where delivery_id = d.id;
    update public.deliveries set state = 'toi', arrived_at = now() where id = d.id;
  elsif new.status = 'done' then
    -- Có xe ngoài app: giữ chuyến, nơi mua ghi tên người chở sau
    update public.deliveries set kind = 'nha', trip_id = null where id = d.id;
  else
    update public.produce_offers set delivery_id = null, picked_at = null where delivery_id = d.id;
    update public.deliveries set state = 'huy' where id = d.id;
  end if;
  return null;
end $$;
create trigger trip_sync_delivery after update of status on public.haul_trips
  for each row when (new.status is distinct from old.status) execute function public.trip_sync_delivery();

-- 8. Đơn bị huỷ hoặc đổi qua chủ ruộng chở: rời khỏi chuyến. Chuyến hết hàng thì bỏ luôn, báo người chở.
create or replace function public.offer_leaves_delivery() returns trigger
language plpgsql security definer set search_path = public as $$
declare d public.deliveries; t public.haul_trips;
begin
  update public.produce_offers set delivery_id = null, picked_at = null where id = new.id;
  select * into d from public.deliveries where id = old.delivery_id and state in ('cho', 'dang') for update;
  if not found or exists (select 1 from public.produce_offers where delivery_id = d.id) then return null; end if;
  update public.deliveries set state = 'huy' where id = d.id;
  perform public.notify(d.driver_id, 'giao', 'Chuyến lấy hàng ' || to_char(d.ship_date, 'DD/MM') || ' đã huỷ', 'Đơn hàng không còn nữa, bạn khỏi đi lấy.', '/giao-hang', null);
  update public.haul_trips set status = 'cancelled' where id = d.trip_id and status in ('open', 'booked') returning * into t;
  if t.id is not null then
    insert into public.notifications (user_id, kind, title, body, url, dedupe)
    select x, 'haul_cancel', left('Chuyến ' || t.goods || ' đã huỷ', 120), 'Chủ hàng không cần xe nữa.', '/xe-cho/' || t.id, 'hc:' || t.id
      from (select t.driver_id as x where t.driver_id is not null union select driver_id from public.haul_bids where trip_id = t.id and status = 'pending') s
    on conflict (user_id, dedupe) do nothing;
    update public.haul_bids set status = 'declined' where trip_id = t.id and status = 'pending';
  end if;
  return null;
end $$;
create trigger offer_leaves_delivery after update on public.produce_offers
  for each row when (new.delivery_id is not null and new.status in ('accepted', 'cancelled') and (new.status = 'cancelled' or new.truck = 'farmer'))
  execute function public.offer_leaves_delivery();

revoke all on function public.trip_sync_delivery(), public.offer_leaves_delivery() from public, anon, authenticated;
