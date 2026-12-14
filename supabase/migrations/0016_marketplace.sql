-- Phase 3: Chợ nông sản.
-- Chủ ruộng đăng bán nông sản (gắn thửa nếu muốn); thương lái đăng "cần mua" (có yêu cầu chất lượng, mua một lần hoặc lâu dài).
-- Hai bên gửi đề nghị giá (offer); bên kia đồng ý / từ chối; giao xong thì chấm sao nhau.
-- App KHÔNG giữ tiền, không thanh toán: hai bên tự trả tiền mặt hoặc chuyển khoản như thường.

-- 1. Hồ sơ thương lái / nhà thu mua
alter table public.profiles
  add column buy_crops text[] not null default '{}' check (cardinality(buy_crops) <= 20),
  add column vehicles text[] not null default '{}' check (cardinality(vehicles) <= 6),
  add column pay_terms text[] not null default '{}' check (cardinality(pay_terms) <= 6),
  add column buy_radius_km int not null default 30 check (buy_radius_km between 1 and 300),
  add column license_no text check (license_no is null or char_length(license_no) <= 40),
  add column notify_market boolean not null default true;
grant update (buy_crops, vehicles, pay_terms, buy_radius_km, license_no, notify_market) on public.profiles to authenticated;

-- 2. Tin bán nông sản
create table public.produce_listings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  plot_id uuid references public.plots (id) on delete set null,
  crop text not null check (char_length(crop) <= 40),             -- khoá trong src/lib/crops.ts hoặc 'khac'
  crop_label text not null check (char_length(crop_label) <= 60), -- tên hiện ra, ví dụ "Lúa" / "Mít Thái"
  variety text check (variety is null or char_length(variety) <= 60),
  quantity_kg numeric(12,1) not null check (quantity_kg > 0 and quantity_kg <= 10000000),
  min_order_kg numeric(12,1) check (min_order_kg is null or min_order_kg > 0),
  price_per_kg int check (price_per_kg is null or (price_per_kg >= 100 and price_per_kg <= 10000000)), -- null = thương lượng
  ready_from date not null,
  ready_to date,
  quality text[] not null default '{}' check (cardinality(quality) <= 10), -- khoá trong src/lib/market.ts
  note text check (note is null or char_length(note) <= 1000),
  photos text[] not null default '{}' check (cardinality(photos) <= 3),  -- đường dẫn trong bucket 'produce'
  district text,
  commune text not null,
  lat double precision,
  lng double precision,
  -- open: đang bán · sold: đã bán hết · expired: quá ngày · hidden: quản trị ẩn
  status text not null default 'open' check (status in ('open', 'sold', 'expired', 'hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ready_to is null or ready_to >= ready_from)
);
create index produce_listings_open_idx on public.produce_listings (status, ready_from);
create index produce_listings_owner_idx on public.produce_listings (owner_id, created_at desc);

alter table public.produce_listings enable row level security;
create policy "listings: xem tin chưa bị ẩn"
  on public.produce_listings for select to authenticated
  using (status <> 'hidden' or owner_id = auth.uid() or public.is_admin());
create policy "listings: chủ ruộng tự đăng"
  on public.produce_listings for insert to authenticated
  with check (
    owner_id = auth.uid() and status = 'open' and public.is_active_user()
    and exists (select 1 from public.profiles where id = auth.uid() and role = 'farmer')
  );
create policy "listings: tự sửa tin (trừ tin bị ẩn)"
  on public.produce_listings for update to authenticated
  using (owner_id = auth.uid() and status <> 'hidden')
  with check (owner_id = auth.uid() and status in ('open', 'sold', 'expired'));
create policy "listings: tự xoá tin"
  on public.produce_listings for delete to authenticated using (owner_id = auth.uid());

-- 3. Tin cần mua của thương lái
create table public.buy_requests (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid not null references public.profiles (id) on delete cascade,
  crop text not null check (char_length(crop) <= 40),
  crop_label text not null check (char_length(crop_label) <= 60),
  variety text check (variety is null or char_length(variety) <= 60),
  quantity_kg numeric(12,1) not null check (quantity_kg > 0 and quantity_kg <= 10000000),
  price_min int check (price_min is null or (price_min >= 100 and price_min <= 10000000)),
  price_max int check (price_max is null or (price_max >= 100 and price_max <= 10000000)),
  need_from date not null,
  need_to date,
  -- mot_lan: mua 1 lần · hang_tuan / hang_thang: lấy đều · ca_vu: bao tiêu cả vụ
  frequency text not null default 'mot_lan' check (frequency in ('mot_lan', 'hang_tuan', 'hang_thang', 'ca_vu')),
  quality_req text[] not null default '{}' check (cardinality(quality_req) <= 10),
  quality_note text check (quality_note is null or char_length(quality_note) <= 500), -- độ ẩm, kích cỡ, độ chín...
  note text check (note is null or char_length(note) <= 1000),
  radius_km int not null default 30 check (radius_km between 1 and 300),
  district text,
  commune text not null,
  lat double precision,
  lng double precision,
  status text not null default 'open' check (status in ('open', 'closed', 'expired', 'hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (need_to is null or need_to >= need_from),
  check (price_min is null or price_max is null or price_max >= price_min)
);
create index buy_requests_open_idx on public.buy_requests (status, need_from);
create index buy_requests_buyer_idx on public.buy_requests (buyer_id, created_at desc);

alter table public.buy_requests enable row level security;
create policy "requests: xem tin chưa bị ẩn"
  on public.buy_requests for select to authenticated
  using (status <> 'hidden' or buyer_id = auth.uid() or public.is_admin());
create policy "requests: thương lái tự đăng"
  on public.buy_requests for insert to authenticated
  with check (
    buyer_id = auth.uid() and status = 'open' and public.is_active_user()
    and exists (select 1 from public.profiles where id = auth.uid() and role = 'buyer')
  );
create policy "requests: tự sửa tin (trừ tin bị ẩn)"
  on public.buy_requests for update to authenticated
  using (buyer_id = auth.uid() and status <> 'hidden')
  with check (buyer_id = auth.uid() and status in ('open', 'closed', 'expired'));
create policy "requests: tự xoá tin"
  on public.buy_requests for delete to authenticated using (buyer_id = auth.uid());

-- 4. Đề nghị mua / bán. Chỉ ghi qua các hàm bên dưới.
create table public.produce_offers (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid references public.produce_listings (id) on delete cascade,
  request_id uuid references public.buy_requests (id) on delete cascade,
  from_id uuid not null references public.profiles (id) on delete cascade, -- người gửi đề nghị
  to_id uuid not null references public.profiles (id) on delete cascade,   -- người trả lời
  buyer_id uuid not null references public.profiles (id) on delete cascade,
  farmer_id uuid not null references public.profiles (id) on delete cascade,
  price_per_kg int not null check (price_per_kg >= 100 and price_per_kg <= 10000000),
  quantity_kg numeric(12,1) not null check (quantity_kg > 0 and quantity_kg <= 10000000),
  pickup_date date not null,             -- ngày tới lấy hàng / ngày có hàng
  terms text check (terms is null or char_length(terms) <= 500), -- ràng buộc chất lượng khi giao, cách trả tiền
  -- pending: chờ trả lời · accepted: đã chốt · declined: từ chối · withdrawn: người gửi rút
  -- cancelled: đã chốt rồi huỷ · done: đã giao xong · expired: quá 7 ngày không ai trả lời
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'declined', 'withdrawn', 'cancelled', 'done', 'expired')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  decided_at timestamptz,
  done_at timestamptz,
  check ((listing_id is not null) <> (request_id is not null)),
  check (from_id <> to_id)
);
create index produce_offers_listing_idx on public.produce_offers (listing_id);
create index produce_offers_request_idx on public.produce_offers (request_id);
create index produce_offers_buyer_idx on public.produce_offers (buyer_id, status);
create index produce_offers_farmer_idx on public.produce_offers (farmer_id, status);
-- Mỗi người chỉ có 1 đề nghị đang chờ cho mỗi tin
create unique index produce_offers_one_pending on public.produce_offers
  (from_id, coalesce(listing_id, request_id)) where status = 'pending';

alter table public.produce_offers enable row level security;
create policy "offers: hai bên xem"
  on public.produce_offers for select to authenticated
  using (buyer_id = auth.uid() or farmer_id = auth.uid() or public.is_admin());

-- 5. Chấm sao sau khi giao hàng xong (dùng chung bảng ratings, cộng vào sao trung bình của hồ sơ)
alter table public.ratings
  alter column job_id drop not null,
  add column offer_id uuid references public.produce_offers (id) on delete cascade,
  add constraint ratings_target check (job_id is not null or offer_id is not null);
create unique index ratings_offer_once on public.ratings (offer_id, from_id, to_id);
create policy "ratings: chấm người đã mua bán cùng"
  on public.ratings for insert to authenticated
  with check (
    from_id = auth.uid() and to_id <> auth.uid() and public.is_active_user()
    and offer_id is not null and job_id is null
    and exists (
      select 1 from public.produce_offers o
       where o.id = ratings.offer_id and o.status = 'done'
         and ((o.buyer_id = auth.uid() and o.farmer_id = ratings.to_id)
           or (o.farmer_id = auth.uid() and o.buyer_id = ratings.to_id))
    )
  );

-- 6. Báo cáo tin bán / tin cần mua
alter table public.reports
  add column listing_id uuid references public.produce_listings (id) on delete cascade,
  add column request_id uuid references public.buy_requests (id) on delete cascade,
  drop constraint reports_target,
  add constraint reports_target check (job_id is not null or profile_id is not null or listing_id is not null or request_id is not null);
drop index public.reports_once;
create unique index reports_once on public.reports (
  reporter_id,
  coalesce(job_id, '00000000-0000-0000-0000-000000000000'::uuid),
  coalesce(profile_id, '00000000-0000-0000-0000-000000000000'::uuid),
  coalesce(listing_id, '00000000-0000-0000-0000-000000000000'::uuid),
  coalesce(request_id, '00000000-0000-0000-0000-000000000000'::uuid)
);
alter table public.reports drop constraint if exists reports_reason_code_check;
alter table public.reports add constraint reports_reason_code_check check (reason_code in
  ('lua_dao', 'tin_rac', 'sai_thong_tin', 'khong_tra_cong', 'bung_viec', 'thai_do', 'ep_gia', 'hang_kem', 'khac'));

-- 7. Ảnh nông sản: bucket công khai, mỗi người chỉ ghi vào thư mục của mình, ảnh tối đa 1 MB
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('produce', 'produce', true, 1048576, array['image/jpeg', 'image/webp', 'image/png'])
on conflict (id) do nothing;
create policy "produce: tự tải ảnh vào thư mục của mình"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'produce' and (storage.foldername(name))[1] = auth.uid()::text and public.is_active_user());
create policy "produce: tự xoá ảnh của mình"
  on storage.objects for delete to authenticated
  using (bucket_id = 'produce' and (storage.foldername(name))[1] = auth.uid()::text);

-- 8. Tiện ích
create or replace function public.listing_brief(l public.produce_listings) returns text
language sql stable set search_path = public as $$
  select l.crop_label || coalesce(' ' || l.variety, '') || ' · '
      || case when l.quantity_kg >= 1000 then replace(round(l.quantity_kg / 1000, 1)::text, '.', ',') || ' tấn'
              else round(l.quantity_kg)::text || ' kg' end
      || ' ở ' || l.commune;
$$;
create or replace function public.request_brief(r public.buy_requests) returns text
language sql stable set search_path = public as $$
  select 'Cần mua ' || r.crop_label || coalesce(' ' || r.variety, '') || ' · '
      || case when r.quantity_kg >= 1000 then replace(round(r.quantity_kg / 1000, 1)::text, '.', ',') || ' tấn'
              else round(r.quantity_kg)::text || ' kg' end;
$$;
create or replace function public.vnd(n int) returns text
language sql immutable set search_path = public as $$
  select replace(to_char(n, 'FM999,999,999'), ',', '.') || 'đ';
$$;

-- 9. Gửi đề nghị. Trả về: ok | not_buyer | not_farmer | not_open | own | bad | limit
-- Thương lái hỏi mua một tin bán
create or replace function public.make_offer(p_listing uuid, p_price int, p_qty numeric, p_pickup date, p_terms text)
returns text language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); l public.produce_listings; pending int;
begin
  if me is null or not exists (select 1 from public.profiles where id = me and role = 'buyer' and not is_banned) then
    return 'not_buyer';
  end if;
  select * into l from public.produce_listings where id = p_listing;
  if not found or l.status <> 'open' then return 'not_open'; end if;
  if l.owner_id = me then return 'own'; end if;
  if p_price is null or p_price < 100 or p_price > 10000000 or p_qty is null or p_qty <= 0 or p_qty > l.quantity_kg
     or p_pickup is null or p_pickup < (now() at time zone 'Asia/Ho_Chi_Minh')::date then
    return 'bad';
  end if;
  select count(*) into pending from public.produce_offers where from_id = me and status = 'pending' and coalesce(listing_id, request_id) <> p_listing;
  if pending >= 20 then return 'limit'; end if;
  update public.produce_offers
     set price_per_kg = p_price, quantity_kg = p_qty, pickup_date = p_pickup, terms = left(nullif(trim(p_terms), ''), 500), updated_at = now()
   where from_id = me and listing_id = p_listing and status = 'pending';
  if not found then
    insert into public.produce_offers (listing_id, from_id, to_id, buyer_id, farmer_id, price_per_kg, quantity_kg, pickup_date, terms)
    values (p_listing, me, l.owner_id, me, l.owner_id, p_price, p_qty, p_pickup, left(nullif(trim(p_terms), ''), 500));
  end if;
  return 'ok';
end $$;

-- Chủ ruộng báo "Tôi có hàng" cho một tin cần mua
create or replace function public.offer_to_request(p_request uuid, p_price int, p_qty numeric, p_ready date, p_terms text)
returns text language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); r public.buy_requests; pending int;
begin
  if me is null or not exists (select 1 from public.profiles where id = me and role = 'farmer' and not is_banned) then
    return 'not_farmer';
  end if;
  select * into r from public.buy_requests where id = p_request;
  if not found or r.status <> 'open' then return 'not_open'; end if;
  if r.buyer_id = me then return 'own'; end if;
  if p_price is null or p_price < 100 or p_price > 10000000 or p_qty is null or p_qty <= 0 or p_qty > 10000000
     or p_ready is null or p_ready < (now() at time zone 'Asia/Ho_Chi_Minh')::date then
    return 'bad';
  end if;
  select count(*) into pending from public.produce_offers where from_id = me and status = 'pending' and coalesce(listing_id, request_id) <> p_request;
  if pending >= 20 then return 'limit'; end if;
  update public.produce_offers
     set price_per_kg = p_price, quantity_kg = p_qty, pickup_date = p_ready, terms = left(nullif(trim(p_terms), ''), 500), updated_at = now()
   where from_id = me and request_id = p_request and status = 'pending';
  if not found then
    insert into public.produce_offers (request_id, from_id, to_id, buyer_id, farmer_id, price_per_kg, quantity_kg, pickup_date, terms)
    values (p_request, me, r.buyer_id, r.buyer_id, me, p_price, p_qty, p_ready, left(nullif(trim(p_terms), ''), 500));
  end if;
  return 'ok';
end $$;

-- Người nhận đề nghị: đồng ý / từ chối. Đồng ý đủ số lượng của tin bán thì tin tự chuyển "Đã bán".
create or replace function public.respond_offer(p_offer uuid, p_accept boolean)
returns text language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); o public.produce_offers; agreed numeric;
begin
  if not public.is_active_user() then return 'banned'; end if;
  select * into o from public.produce_offers where id = p_offer for update;
  if not found or o.to_id <> me then return 'not_yours'; end if;
  if o.status <> 'pending' then return 'not_pending'; end if;
  update public.produce_offers
     set status = case when p_accept then 'accepted' else 'declined' end, decided_at = now(), updated_at = now()
   where id = p_offer;
  if p_accept and o.listing_id is not null then
    select coalesce(sum(quantity_kg), 0) into agreed from public.produce_offers
     where listing_id = o.listing_id and status in ('accepted', 'done');
    update public.produce_listings set status = 'sold', updated_at = now()
     where id = o.listing_id and status = 'open' and agreed >= quantity_kg;
  end if;
  return 'ok';
end $$;

-- Người gửi rút đề nghị đang chờ; hoặc một trong hai bên huỷ đề nghị đã chốt
create or replace function public.cancel_offer(p_offer uuid)
returns text language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); o public.produce_offers;
begin
  select * into o from public.produce_offers where id = p_offer for update;
  if not found or me not in (o.buyer_id, o.farmer_id) then return 'not_yours'; end if;
  if o.status = 'pending' and o.from_id = me then
    update public.produce_offers set status = 'withdrawn', updated_at = now() where id = p_offer;
  elsif o.status = 'accepted' then
    update public.produce_offers set status = 'cancelled', updated_at = now() where id = p_offer;
    -- Tin bán đã tự chuyển "Đã bán" thì mở lại
    update public.produce_listings l set status = 'open', updated_at = now()
     where l.id = o.listing_id and l.status = 'sold'
       and (select coalesce(sum(quantity_kg), 0) from public.produce_offers where listing_id = l.id and status in ('accepted', 'done')) < l.quantity_kg;
  else
    return 'not_allowed';
  end if;
  return 'ok';
end $$;

-- Một trong hai bên báo đã giao nhận xong
create or replace function public.complete_offer(p_offer uuid)
returns text language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); o public.produce_offers;
begin
  select * into o from public.produce_offers where id = p_offer for update;
  if not found or me not in (o.buyer_id, o.farmer_id) then return 'not_yours'; end if;
  if o.status <> 'accepted' then return 'not_accepted'; end if;
  update public.produce_offers set status = 'done', done_at = now(), updated_at = now() where id = p_offer;
  return 'ok';
end $$;

revoke all on function public.make_offer(uuid, int, numeric, date, text), public.offer_to_request(uuid, int, numeric, date, text),
  public.respond_offer(uuid, boolean), public.cancel_offer(uuid), public.complete_offer(uuid) from public, anon;
grant execute on function public.make_offer(uuid, int, numeric, date, text), public.offer_to_request(uuid, int, numeric, date, text),
  public.respond_offer(uuid, boolean), public.cancel_offer(uuid), public.complete_offer(uuid) to authenticated;

-- 10. Thông báo
-- Tin bán mới: báo thương lái mua loại này (hoặc chưa chọn loại), ở trong bán kính thu mua của họ
create or replace function public.listings_notify_new() returns trigger
language plpgsql security definer set search_path = public as $$
declare owner_name text;
begin
  if new.status <> 'open' then return null; end if;
  select coalesce(full_name, 'Chủ ruộng') into owner_name from public.profiles where id = new.owner_id;
  insert into public.notifications (user_id, kind, title, body, url)
  select p.id, 'new_listing', '🧺 Hàng mới: ' || public.listing_brief(new),
         owner_name || coalesce(' · ' || public.vnd(new.price_per_kg) || '/kg', ' · Giá thương lượng') || ' · Chạm để xem',
         '/cho/' || new.id
    from public.profiles p
   where p.role = 'buyer' and not p.is_banned and p.notify_market and p.id <> new.owner_id
     and (cardinality(p.buy_crops) = 0 or new.crop = any (p.buy_crops))
     and (
       (p.lat is not null and new.lat is not null and public.km_between(p.lat, p.lng, new.lat, new.lng) <= p.buy_radius_km)
       or ((p.lat is null or new.lat is null) and lower(trim(coalesce(p.district, p.commune))) = lower(trim(coalesce(new.district, new.commune))))
     )
   limit 300;
  return null;
end $$;
create trigger listings_notify_new after insert on public.produce_listings
  for each row execute function public.listings_notify_new();

-- Tin cần mua mới: báo chủ ruộng đang trồng loại này (thửa chưa thu hoạch) trong bán kính tin
create or replace function public.requests_notify_new() returns trigger
language plpgsql security definer set search_path = public as $$
declare buyer_name text;
begin
  if new.status <> 'open' then return null; end if;
  select coalesce(full_name, 'Thương lái') into buyer_name from public.profiles where id = new.buyer_id;
  insert into public.notifications (user_id, kind, title, body, url)
  select p.id, 'new_request', '🛻 ' || public.request_brief(new),
         buyer_name
           || case when new.price_min is not null then ' · từ ' || public.vnd(new.price_min) || '/kg' else '' end
           || ' · Chạm để báo bạn có hàng',
         '/cho/can-mua/' || new.id
    from public.profiles p
   where p.role = 'farmer' and not p.is_banned and p.notify_market and p.id <> new.buyer_id
     and exists (
       select 1 from public.plots t
        where t.owner_id = p.id and t.status = 'growing' and t.crop = new.crop
          -- "Cây khác" (0017): so tên cây chủ ruộng tự gõ với tên hàng thương lái cần
          and (new.crop <> 'khac' or lower(trim(t.crop_name)) = lower(trim(new.crop_label)))
          and (
            (coalesce(t.lat, p.lat) is not null and new.lat is not null
              and public.km_between(coalesce(t.lat, p.lat), coalesce(t.lng, p.lng), new.lat, new.lng) <= new.radius_km)
            or ((coalesce(t.lat, p.lat) is null or new.lat is null)
              and lower(trim(coalesce(p.district, p.commune))) = lower(trim(coalesce(new.district, new.commune))))
          )
     )
   limit 300;
  return null;
end $$;
create trigger requests_notify_new after insert on public.buy_requests
  for each row execute function public.requests_notify_new();

-- Đề nghị: báo bên kia
create or replace function public.offers_notify() returns trigger
language plpgsql security definer set search_path = public as $$
declare fname text; tname text; what text; link_to text; link_from text;
begin
  select coalesce(full_name, 'Bà con') into fname from public.profiles where id = new.from_id;
  select coalesce(full_name, 'Bà con') into tname from public.profiles where id = new.to_id;
  if new.listing_id is not null then
    select public.listing_brief(l) into what from public.produce_listings l where l.id = new.listing_id;
    link_to := '/cho/' || new.listing_id;          -- chủ tin xem các đề nghị ở trang tin
  else
    select public.request_brief(r) into what from public.buy_requests r where r.id = new.request_id;
    link_to := '/cho/can-mua/' || new.request_id;
  end if;
  link_from := '/cho/cua-toi';
  what := what || ' · ' || public.vnd(new.price_per_kg) || '/kg';

  if new.status = 'pending' and (tg_op = 'INSERT' or old.status <> 'pending') then
    perform public.notify(new.to_id, 'offer_new',
      case when new.from_id = new.buyer_id then '💰 ' || fname || ' muốn mua hàng của bạn' else '🧺 ' || fname || ' có hàng cho bạn' end,
      what || ' · Chạm để đồng ý hoặc từ chối', link_to, null);
  elsif tg_op = 'UPDATE' and new.status = 'pending' and old.status = 'pending'
        and (new.price_per_kg, new.quantity_kg, new.pickup_date) is distinct from (old.price_per_kg, old.quantity_kg, old.pickup_date) then
    perform public.notify(new.to_id, 'offer_new', '✏️ ' || fname || ' đổi đề nghị', what, link_to, null);
  elsif tg_op = 'UPDATE' and new.status = 'accepted' and old.status = 'pending' then
    perform public.notify(new.from_id, 'offer_accepted', '🤝 ' || tname || ' đã đồng ý!',
      what || ' · Gọi hẹn ngày giao hàng nhé', link_from, null);
  elsif tg_op = 'UPDATE' and new.status = 'declined' and old.status = 'pending' then
    perform public.notify(new.from_id, 'offer_declined', tname || ' chưa đồng ý', what || ' · Bạn thử giá khác hoặc tìm tin khác nhé', link_from, null);
  elsif tg_op = 'UPDATE' and new.status = 'cancelled' and old.status = 'accepted' then
    perform public.notify(case when auth.uid() = new.buyer_id then new.farmer_id else new.buyer_id end,
      'offer_cancelled', '⚠️ Đơn đã chốt bị huỷ', what, link_from, null);
  elsif tg_op = 'UPDATE' and new.status = 'done' and old.status = 'accepted' then
    perform public.notify(case when auth.uid() = new.buyer_id then new.farmer_id else new.buyer_id end,
      'offer_done', '⭐ Giao nhận xong, chấm sao giúp bà con', what, link_from, null);
  end if;
  return null;
end $$;
create trigger offers_notify after insert or update on public.produce_offers
  for each row execute function public.offers_notify();

-- 11. Giá chợ: giá chào bán và giá đã chốt theo từng loại, trong p_km quanh người xem (hoặc toàn app nếu không có vị trí)
create or replace function public.market_prices(p_lat float8 default null, p_lng float8 default null, p_km int default 50, p_days int default 30)
returns jsonb language sql stable security definer set search_path = public as $$
  with since as (select now() - make_interval(days => greatest(1, least(coalesce(p_days, 30), 365))) as t),
  ask as (
    select l.crop, max(l.crop_label) as label,
           round(percentile_cont(0.5) within group (order by l.price_per_kg))::int as ask_median,
           count(*)::int as ask_n
      from public.produce_listings l, since
     where l.price_per_kg is not null and l.status in ('open', 'sold', 'expired') and l.created_at >= since.t
       and (p_lat is null or l.lat is null or public.km_between(p_lat, p_lng, l.lat, l.lng) <= p_km)
     group by l.crop
  ),
  deal as (
    select coalesce(l.crop, r.crop) as crop, max(coalesce(l.crop_label, r.crop_label)) as label,
           round(percentile_cont(0.5) within group (order by o.price_per_kg))::int as deal_median,
           min(o.price_per_kg) as deal_min, max(o.price_per_kg) as deal_max,
           count(*)::int as deal_n
      from public.produce_offers o
      left join public.produce_listings l on l.id = o.listing_id
      left join public.buy_requests r on r.id = o.request_id, since
     where o.status in ('accepted', 'done') and coalesce(o.decided_at, o.created_at) >= since.t
       and (p_lat is null or coalesce(l.lat, r.lat) is null
            or public.km_between(p_lat, p_lng, coalesce(l.lat, r.lat), coalesce(l.lng, r.lng)) <= p_km)
     group by 1
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'crop', coalesce(a.crop, d.crop), 'label', coalesce(d.label, a.label),
           'ask_median', a.ask_median, 'ask_n', coalesce(a.ask_n, 0),
           'deal_median', d.deal_median, 'deal_min', d.deal_min, 'deal_max', d.deal_max, 'deal_n', coalesce(d.deal_n, 0)
         ) order by coalesce(d.deal_n, 0) + coalesce(a.ask_n, 0) desc), '[]'::jsonb)
    from ask a full join deal d on d.crop = a.crop;
$$;
revoke all on function public.market_prices(float8, float8, int, int) from public, anon;
grant execute on function public.market_prices(float8, float8, int, int) to authenticated;

-- 12. Việc chạy mỗi sáng của chợ (gọi từ /api/cron/hang-ngay bằng khoá server)
create or replace function public.market_daily()
returns jsonb language plpgsql security definer set search_path = public as $$
declare today date := (now() at time zone 'Asia/Ho_Chi_Minh')::date; n_l int; n_r int; n_o int;
begin
  update public.produce_listings set status = 'expired', updated_at = now()
   where status = 'open' and coalesce(ready_to, ready_from + 30) < today;
  get diagnostics n_l = row_count;
  update public.buy_requests set status = 'expired', updated_at = now()
   where status = 'open' and coalesce(need_to, need_from + case when frequency = 'mot_lan' then 30 else 120 end) < today;
  get diagnostics n_r = row_count;
  update public.produce_offers set status = 'expired', updated_at = now()
   where status = 'pending' and created_at < now() - interval '7 days';
  get diagnostics n_o = row_count;
  return jsonb_build_object('listings_expired', n_l, 'requests_expired', n_r, 'offers_expired', n_o);
end $$;
revoke all on function public.market_daily() from public, anon, authenticated;

-- 13. Quản trị
create or replace function public.admin_hide_listing(p_id uuid, p_hide boolean default true) returns text
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then return 'not_admin'; end if;
  update public.produce_listings set status = case when p_hide then 'hidden' else 'open' end, updated_at = now() where id = p_id;
  update public.buy_requests set status = case when p_hide then 'hidden' else 'open' end, updated_at = now() where id = p_id;
  if p_hide then
    update public.produce_offers set status = 'withdrawn', updated_at = now()
     where (listing_id = p_id or request_id = p_id) and status = 'pending';
    update public.reports set resolved = true, resolved_at = now(), resolution = 'hidden'
     where (listing_id = p_id or request_id = p_id) and not resolved;
  end if;
  return 'ok';
end $$;

-- Khoá tài khoản: như 0008, thêm ẩn tin bán / tin cần mua và rút đề nghị đang chờ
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
    update public.produce_listings set status = 'hidden', updated_at = now() where owner_id = p_profile and status = 'open';
    update public.buy_requests set status = 'hidden', updated_at = now() where buyer_id = p_profile and status = 'open';
    update public.produce_offers set status = 'withdrawn', updated_at = now()
     where status = 'pending' and (from_id = p_profile or to_id = p_profile);
    update public.reports set resolved = true, resolved_at = now(), resolution = 'banned'
     where not resolved and (profile_id = p_profile
       or job_id in (select id from public.jobs where owner_id = p_profile)
       or listing_id in (select id from public.produce_listings where owner_id = p_profile)
       or request_id in (select id from public.buy_requests where buyer_id = p_profile));
  end if;
  return 'ok';
end $$;

-- Số liệu chợ cho trang quản trị
create or replace function public.admin_market_stats(p_days int default 30) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare since timestamptz := now() - make_interval(days => greatest(1, least(p_days, 365)));
begin
  if not public.is_admin() then return null; end if;
  return jsonb_build_object(
    'listings', (select count(*) from public.produce_listings where created_at >= since and status <> 'hidden'),
    'listings_sold', (select count(*) from public.produce_listings where created_at >= since and status = 'sold'),
    'requests', (select count(*) from public.buy_requests where created_at >= since and status <> 'hidden'),
    'offers', (select count(*) from public.produce_offers where created_at >= since),
    'deals', (select count(*) from public.produce_offers where created_at >= since and status in ('accepted', 'done')),
    'deals_done', (select count(*) from public.produce_offers where created_at >= since and status = 'done'),
    'deal_kg', (select coalesce(sum(quantity_kg), 0) from public.produce_offers where created_at >= since and status in ('accepted', 'done')),
    'deal_value', (select coalesce(sum(quantity_kg * price_per_kg), 0)::bigint from public.produce_offers where created_at >= since and status in ('accepted', 'done'))
  );
end $$;

revoke all on function public.admin_hide_listing(uuid, boolean), public.admin_market_stats(int) from public, anon;
grant execute on function public.admin_hide_listing(uuid, boolean), public.admin_market_stats(int) to authenticated;

-- Hàm trigger và hàm nội bộ không gọi qua API (như 0014)
revoke execute on function public.listings_notify_new(), public.requests_notify_new(), public.offers_notify()
  from public, anon, authenticated;
