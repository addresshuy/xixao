-- Giá nông sản tham khảo: bà con (nông dân, thương lái) báo giá thương lái mua tại ruộng hôm nay,
-- gộp với giá đã chốt và giá chào bán trên chợ. Người khác chỉ xem số tổng hợp + tin báo không tên.

create table public.price_reports (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles (id) on delete cascade,
  crop text not null check (char_length(crop) between 1 and 40),                 -- khoá trong src/lib/crops.ts
  variety text check (variety is null or char_length(variety) <= 60),
  price_per_kg int not null check (price_per_kg between 100 and 10000000),
  report_date date not null default (now() at time zone 'Asia/Ho_Chi_Minh')::date,
  district text,
  commune text,
  lat double precision,
  lng double precision,
  status text not null default 'ok' check (status in ('ok', 'hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (author_id, crop, report_date)                                          -- mỗi người 1 giá / loại / ngày
);
create index price_reports_crop_idx on public.price_reports (crop, created_at desc) where status = 'ok';

alter table public.price_reports enable row level security;
-- Chỉ thấy tin của mình; số tổng hợp lấy qua price_board / price_detail
create policy "price_reports: xem của mình"
  on public.price_reports for select to authenticated
  using (author_id = auth.uid() or public.is_admin());
create policy "price_reports: xoá của mình"
  on public.price_reports for delete to authenticated
  using (author_id = auth.uid());

-- Báo giá: lấy vị trí từ hồ sơ, cùng ngày cùng loại thì sửa giá cũ
create or replace function public.report_price(p_crop text, p_price int, p_variety text default null) returns text
language plpgsql security definer set search_path = public as $$
declare p public.profiles; n int;
begin
  select * into p from public.profiles where id = auth.uid();
  if not found then return 'not_logged_in'; end if;
  if p.is_banned then return 'banned'; end if;
  if p.role not in ('farmer', 'buyer') then return 'not_allowed'; end if;
  if p_crop is null or char_length(p_crop) not between 1 and 40 or p_crop = 'khac' then return 'bad_crop'; end if;
  if p_price is null or p_price < 100 or p_price > 10000000 then return 'bad_price'; end if;
  select count(*) into n from public.price_reports
   where author_id = p.id and created_at > now() - interval '1 day' and crop <> p_crop;
  if n >= 10 then return 'too_many'; end if;
  insert into public.price_reports (author_id, crop, variety, price_per_kg, district, commune, lat, lng)
  values (p.id, p_crop, left(nullif(trim(p_variety), ''), 60), p_price, p.district, p.commune, p.lat, p.lng)
  on conflict (author_id, crop, report_date) do update
    set price_per_kg = excluded.price_per_kg, variety = excluded.variety, status = 'ok', updated_at = now(),
        district = excluded.district, commune = excluded.commune, lat = excluded.lat, lng = excluded.lng;
  return 'ok';
end $$;
revoke all on function public.report_price(text, int, text) from public, anon;
grant execute on function public.report_price(text, int, text) to authenticated;

-- Gần chỗ người xem: có toạ độ thì trong p_km, không thì cùng huyện; không có vị trí người xem thì lấy hết
create or replace function public.price_near(p_lat float8, p_lng float8, p_km int, p_district text, lat float8, lng float8, district text)
returns boolean language sql immutable set search_path = public as $$
  select p_km is null
      or (p_lat is not null and lat is not null and public.km_between(p_lat, p_lng, lat, lng) <= p_km)
      or ((p_lat is null or lat is null) and (p_district is null or lower(trim(p_district)) = lower(trim(coalesce(district, '')))));
$$;
revoke all on function public.price_near(float8, float8, int, text, float8, float8, text) from public, anon;

-- Tất cả giá trong cửa sổ (tin báo + đơn đã chốt + tin chào bán), không kèm người đăng
create or replace function public.price_points(p_lat float8, p_lng float8, p_km int, p_district text, p_since timestamptz)
returns table (crop text, src text, price int, at timestamptz, author uuid, variety text, commune text)
language sql stable security definer set search_path = public as $$
  select r.crop, 'bao', r.price_per_kg, r.updated_at, r.author_id, r.variety, r.commune
    from public.price_reports r join public.profiles pr on pr.id = r.author_id
   where r.status = 'ok' and not pr.is_banned and r.updated_at >= p_since
     and public.price_near(p_lat, p_lng, p_km, p_district, r.lat, r.lng, r.district)
  union all
  select coalesce(l.crop, q.crop), 'chot', o.price_per_kg, coalesce(o.decided_at, o.created_at), o.buyer_id,
         coalesce(l.variety, q.variety), coalesce(l.commune, q.commune)
    from public.produce_offers o
    left join public.produce_listings l on l.id = o.listing_id
    left join public.buy_requests q on q.id = o.request_id
   where o.status in ('accepted', 'done') and coalesce(o.decided_at, o.created_at) >= p_since
     and public.price_near(p_lat, p_lng, p_km, p_district, coalesce(l.lat, q.lat), coalesce(l.lng, q.lng), coalesce(l.district, q.district))
  union all
  select l.crop, 'chao', l.price_per_kg, l.created_at, l.owner_id, l.variety, l.commune
    from public.produce_listings l
   where l.price_per_kg is not null and l.status in ('open', 'sold', 'expired') and l.created_at >= p_since
     and public.price_near(p_lat, p_lng, p_km, p_district, l.lat, l.lng, l.district);
$$;
revoke all on function public.price_points(float8, float8, int, text, timestamptz) from public, anon, authenticated;

-- Bảng giá: mỗi loại 1 dòng. Giá tham khảo = trung vị của tin báo + giá chốt (không có thì giá chào bán).
-- Khoảng giá = 10%..90% để bớt tin báo lệch. Xu hướng so với p_days ngày trước đó.
create or replace function public.price_board(p_lat float8 default null, p_lng float8 default null, p_km int default 30,
                                              p_district text default null, p_days int default 7)
returns jsonb language sql stable security definer set search_path = public as $$
  with d as (select greatest(1, least(coalesce(p_days, 7), 60)) as n),
  pts as (
    select x.*, x.at >= now() - make_interval(days => d.n) as cur
      from d, public.price_points(p_lat, p_lng, p_km, p_district, now() - make_interval(days => 2 * d.n)) x
  ),
  ref as (select * from pts where src in ('bao', 'chot')),
  cur as (
    select crop,
           round(percentile_cont(0.5) within group (order by price))::int as median,
           round(percentile_cont(0.1) within group (order by price))::int as low,
           round(percentile_cont(0.9) within group (order by price))::int as high,
           count(distinct author) filter (where src = 'bao')::int as reporters,
           count(*) filter (where src = 'chot')::int as deals,
           max(at) as last_at
      from ref where cur group by crop
  ),
  prev as (select crop, round(percentile_cont(0.5) within group (order by price))::int as median from ref where not cur group by crop),
  ask as (select crop, round(percentile_cont(0.5) within group (order by price))::int as median, count(*)::int as n from pts where cur and src = 'chao' group by crop)
  select coalesce(jsonb_agg(jsonb_build_object(
           'crop', k.crop, 'median', c.median, 'low', c.low, 'high', c.high,
           'reporters', coalesce(c.reporters, 0), 'deals', coalesce(c.deals, 0), 'last_at', c.last_at,
           'prev_median', pv.median, 'ask_median', a.median, 'ask_n', coalesce(a.n, 0)
         ) order by coalesce(c.reporters, 0) + coalesce(c.deals, 0) desc, coalesce(a.n, 0) desc), '[]'::jsonb)
    from (select crop from cur union select crop from ask) k
    left join cur c on c.crop = k.crop
    left join prev pv on pv.crop = k.crop
    left join ask a on a.crop = k.crop;
$$;
revoke all on function public.price_board(float8, float8, int, text, int) from public, anon;
grant execute on function public.price_board(float8, float8, int, text, int) to authenticated;

-- Chi tiết 1 loại: giá theo ngày (30 ngày) + 20 tin gần nhất (không tên, chỉ xã)
create or replace function public.price_detail(p_crop text, p_lat float8 default null, p_lng float8 default null,
                                               p_km int default 30, p_district text default null)
returns jsonb language sql stable security definer set search_path = public as $$
  with pts as (
    select * from public.price_points(p_lat, p_lng, p_km, p_district, now() - interval '30 days') where crop = p_crop
  ),
  days as (
    select (at at time zone 'Asia/Ho_Chi_Minh')::date as day,
           round(percentile_cont(0.5) within group (order by price))::int as median, count(*)::int as n
      from pts where src in ('bao', 'chot') group by 1
  ),
  recent as (select src, price, at, variety, commune from pts order by at desc limit 20)
  select jsonb_build_object(
    'days', coalesce((select jsonb_agg(jsonb_build_object('day', day, 'median', median, 'n', n) order by day) from days), '[]'::jsonb),
    'recent', coalesce((select jsonb_agg(jsonb_build_object('src', src, 'price', price, 'at', at, 'variety', variety, 'commune', commune) order by at desc) from recent), '[]'::jsonb)
  );
$$;
revoke all on function public.price_detail(text, float8, float8, int, text) from public, anon;
grant execute on function public.price_detail(text, float8, float8, int, text) to authenticated;

-- Quản trị: ẩn tin báo giá sai (theo người + loại + ngày gần nhất), khoá tài khoản thì giá của họ tự không tính (price_points lọc is_banned)
create or replace function public.admin_hide_price(p_id uuid, p_hide boolean default true) returns text
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then return 'not_admin'; end if;
  update public.price_reports set status = case when p_hide then 'hidden' else 'ok' end, updated_at = updated_at where id = p_id;
  return 'ok';
end $$;
revoke all on function public.admin_hide_price(uuid, boolean) from public, anon;
grant execute on function public.admin_hide_price(uuid, boolean) to authenticated;
