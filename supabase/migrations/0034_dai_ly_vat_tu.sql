-- Đại lý vật tư: bán phân bón, thuốc, dụng cụ, đồ bảo hộ. Mỗi món có hình, giá, công dụng, dùng cho cây nào.
-- App chỉ hiện món và nối cuộc gọi: không đặt hàng, không giữ tiền.
-- Thuốc bảo vệ thực vật chỉ hiện cho bà con khi quản trị viên đã coi giấy đủ điều kiện buôn bán và giấy còn hạn.

-- 0. Vai trò mới. Chỉ thêm giá trị; trong file này so sánh bằng role::text (quy tắc của Postgres).
alter type public.user_role add value if not exists 'dealer';

-- 1. Cửa hàng: phần bà con xem được
create table public.shops (
  owner_id uuid primary key references public.profiles (id) on delete cascade,
  address text check (address is null or char_length(address) <= 160),
  hours text check (hours is null or char_length(hours) <= 60),
  delivers boolean not null default false,
  credit boolean not null default false,        -- cho mua thiếu, trả sau khi gặt
  licensed_until date,                          -- quản trị viên ghi sau khi coi giấy; trống = chưa có giấy
  updated_at timestamptz not null default now()
);
alter table public.shops enable row level security;
create policy "shops: ai đăng nhập cũng xem" on public.shops for select to authenticated using (true);
create policy "shops: tự tạo" on public.shops for insert to authenticated
  with check (owner_id = auth.uid() and public.is_active_user()
              and exists (select 1 from public.profiles where id = auth.uid() and role::text = 'dealer'));
create policy "shops: tự sửa" on public.shops for update to authenticated
  using (owner_id = auth.uid() and public.is_active_user()) with check (owner_id = auth.uid());
revoke all on public.shops from anon, authenticated;
grant select on public.shops to authenticated;
grant insert (owner_id, address, hours, delivers, credit, updated_at) on public.shops to authenticated;
grant update (address, hours, delivers, credit, updated_at) on public.shops to authenticated;

-- 2. Giấy phép và link bảng hàng: chỉ đại lý và quản trị viên xem
create table public.shop_papers (
  owner_id uuid primary key references public.profiles (id) on delete cascade,
  license_no text check (license_no is null or char_length(license_no) <= 60),
  license_photo text,
  license_until date,                           -- hạn đại lý tự ghi, quản trị viên coi lại
  state text not null default 'chua' check (state in ('chua', 'cho', 'duoc', 'khong')),
  reason text check (reason is null or char_length(reason) <= 200),
  submitted_at timestamptz,
  checked_at timestamptz,
  sheet_id text check (sheet_id is null or sheet_id ~ '^[A-Za-z0-9_-]{20,100}$')
);
alter table public.shop_papers enable row level security;
create policy "shop_papers: chủ và quản trị xem" on public.shop_papers for select to authenticated
  using (owner_id = auth.uid() or public.is_admin());
revoke all on public.shop_papers from anon, authenticated;
grant select on public.shop_papers to authenticated;

-- 3. Món hàng
create table public.supply_products (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('phan', 'giong', 'thuoc', 'nong_cu', 'bao_ho', 'khac')),
  grp text check (grp is null or grp ~ '^[a-z_]{1,20}$'),               -- nhóm: đạm, lân, kali, trừ sâu... khoá trong src/lib/supply-groups.ts
  code text check (code is null or char_length(code) between 1 and 40),  -- mã hàng của đại lý, để cập nhật bằng file
  name text not null check (char_length(name) between 2 and 100),
  pack text check (pack is null or char_length(pack) <= 40),             -- "bao 50 ký", "chai 100 ml"
  price bigint check (price is null or price between 500 and 2000000000), -- trống = gọi hỏi giá
  uses text check (uses is null or char_length(uses) <= 600),            -- công dụng
  crops text[] not null default '{}' check (cardinality(crops) <= 30),   -- khoá trong src/lib/prices.ts; '*' = cây nào cũng dùng, trống = chưa ghi
  photo text,
  in_stock boolean not null default true,
  hidden boolean not null default false,                                 -- quản trị viên ẩn
  price_at timestamptz not null default now(),                           -- lần cuối đại lý xác nhận giá
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (photo is null or photo like owner_id::text || '/%')
);
create index supply_products_owner_idx on public.supply_products (owner_id, kind, name);
create unique index supply_products_code on public.supply_products (owner_id, lower(code)) where code is not null;

-- Đại lý này có được bày loại hàng này không (đang hoạt động; thuốc thì phải có giấy còn hạn)
create or replace function public.shop_sells(p_owner uuid, p_kind text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles p left join public.shops s on s.owner_id = p.id
     where p.id = p_owner and p.role::text = 'dealer' and not p.is_banned
       and (p_kind <> 'thuoc' or s.licensed_until >= (now() at time zone 'Asia/Ho_Chi_Minh')::date)
  );
$$;
revoke all on function public.shop_sells(uuid, text) from public, anon;
grant execute on function public.shop_sells(uuid, text) to authenticated;

alter table public.supply_products enable row level security;
create policy "supply: xem món đang bày" on public.supply_products for select to authenticated
  using (owner_id = auth.uid() or public.is_admin() or (not hidden and public.shop_sells(owner_id, kind)));
create policy "supply: đại lý tự thêm" on public.supply_products for insert to authenticated
  with check (owner_id = auth.uid() and public.is_active_user()
              and exists (select 1 from public.profiles where id = auth.uid() and role::text = 'dealer'));
create policy "supply: đại lý tự sửa" on public.supply_products for update to authenticated
  using (owner_id = auth.uid() and public.is_active_user()) with check (owner_id = auth.uid());
create policy "supply: đại lý tự xoá" on public.supply_products for delete to authenticated using (owner_id = auth.uid());
revoke all on public.supply_products from anon, authenticated;
grant select, delete on public.supply_products to authenticated;
grant insert (owner_id, kind, grp, code, name, pack, price, uses, crops, photo, in_stock) on public.supply_products to authenticated;
grant update (kind, grp, code, name, pack, price, uses, crops, photo, in_stock) on public.supply_products to authenticated;

create or replace function public.supply_before() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if (select count(*) from public.supply_products where owner_id = new.owner_id) >= 1000 then
      raise exception 'supply_limit';
    end if;
  else
    new.updated_at := now();
    if new.price is distinct from old.price then new.price_at := now(); end if;
  end if;
  return new;
end $$;
revoke all on function public.supply_before() from public, anon, authenticated;
create trigger supply_before before insert or update on public.supply_products
  for each row execute function public.supply_before();

-- "Giá vẫn như cũ": xác nhận lại giá hôm nay. p_ids trống = tất cả món của mình.
create or replace function public.confirm_supply_prices(p_ids uuid[] default null) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not public.is_active_user() then return 0; end if;
  update public.supply_products set price_at = now()
   where owner_id = auth.uid() and (p_ids is null or id = any (p_ids));
  get diagnostics n = row_count;
  return n;
end $$;

-- 4. Giấy đủ điều kiện buôn bán thuốc: đại lý gửi, quản trị viên coi
create or replace function public.submit_shop_license(p_no text, p_photo text, p_until date) returns text
language plpgsql security definer set search_path = public as $$
declare me public.profiles;
begin
  select * into me from public.profiles where id = auth.uid();
  if not found or me.is_banned or me.role::text <> 'dealer' then return 'not_dealer'; end if;
  if p_photo is null or p_photo not like me.id::text || '/%' then return 'no_photo'; end if;
  if nullif(trim(p_no), '') is null then return 'no_number'; end if;
  if p_until is null or p_until < (now() at time zone 'Asia/Ho_Chi_Minh')::date then return 'expired'; end if;
  insert into public.shop_papers (owner_id, license_no, license_photo, license_until, state, submitted_at)
  values (me.id, left(trim(p_no), 60), p_photo, p_until, 'cho', now())
  on conflict (owner_id) do update set license_no = excluded.license_no, license_photo = excluded.license_photo,
    license_until = excluded.license_until, state = 'cho', reason = null, submitted_at = now(), checked_at = null;
  perform public.notify(a.id, 'shop_license', left('Giấy bán thuốc: ' || coalesce(me.full_name, 'Đại lý'), 120), 'Có đại lý gửi giấy, chờ bạn coi.', '/quan-tri#giay-dai-ly', null)
     from public.profiles a where a.is_admin;
  return 'ok';
end $$;

create or replace function public.admin_check_license(p_owner uuid, p_ok boolean, p_until date default null, p_reason text default null) returns text
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then return 'not_admin'; end if;
  if p_ok and (p_until is null or p_until < (now() at time zone 'Asia/Ho_Chi_Minh')::date) then return 'expired'; end if;
  update public.shop_papers set state = case when p_ok then 'duoc' else 'khong' end, checked_at = now(),
         license_until = case when p_ok then p_until else license_until end,
         reason = case when p_ok then null else left(nullif(trim(p_reason), ''), 200) end
   where owner_id = p_owner;
  if not found then return 'none'; end if;
  insert into public.shops (owner_id, licensed_until) values (p_owner, case when p_ok then p_until end)
  on conflict (owner_id) do update set licensed_until = excluded.licensed_until;
  if p_ok then
    perform public.notify(p_owner, 'shop_license', '✅ Giấy bán thuốc đã được duyệt', 'Bà con thấy được các món thuốc của bạn rồi.', '/cua-hang', null);
  else
    perform public.notify(p_owner, 'shop_license', '⚠ Giấy bán thuốc chưa được duyệt', left(coalesce(nullif(trim(p_reason), ''), 'Bạn chụp lại giấy cho rõ rồi gửi lại nhé.'), 200), '/cua-hang/thong-tin', null);
  end if;
  return 'ok';
end $$;

create or replace function public.admin_hide_supply(p_id uuid, p_hide boolean default true) returns text
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then return 'not_admin'; end if;
  update public.supply_products set hidden = p_hide where id = p_id;
  return 'ok';
end $$;

create or replace function public.set_shop_sheet(p_sheet text) returns text
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_active_user() or not exists (select 1 from public.profiles where id = auth.uid() and role::text = 'dealer') then return 'not_dealer'; end if;
  insert into public.shop_papers (owner_id, sheet_id) values (auth.uid(), p_sheet)
  on conflict (owner_id) do update set sheet_id = excluded.sheet_id;
  return 'ok';
end $$;

-- 5. Bấm Gọi / Zalo cho đại lý: đại lý nhận tên, số của người gọi và món đang hỏi
alter table public.contacts add column product_id uuid references public.supply_products (id) on delete set null;

create or replace function public.call_shop(p_shop uuid, p_product uuid, p_channel text) returns text
language plpgsql security definer set search_path = public as $$
declare me public.profiles; nm text; phone0 text;
begin
  select * into me from public.profiles where id = auth.uid();
  if not found or me.is_banned or p_channel not in ('call', 'zalo') or p_shop is null or p_shop = me.id then return 'bad'; end if;
  if not public.shop_sells(p_shop, 'phan') then return 'bad'; end if;
  if (select count(*) from public.contacts where from_id = me.id and created_at > now() - interval '1 hour') >= 40 then return 'bad'; end if;
  if p_product is not null then
    select name into nm from public.supply_products where id = p_product and owner_id = p_shop and not hidden and public.shop_sells(owner_id, kind);
    if nm is null then return 'bad'; end if;
  end if;
  insert into public.contacts (from_id, to_id, channel, product_id, outcome, outcome_at) values (me.id, p_shop, p_channel, p_product, 'bo', now());
  phone0 := regexp_replace(coalesce(me.phone, ''), '^\+?84', '0');
  insert into public.notifications (user_id, kind, title, body, url, dedupe)
  values (p_shop, 'call', left('📞 ' || coalesce(me.full_name, 'Bà con') || case when p_channel = 'zalo' then ' nhắn Zalo cho bạn' else ' gọi bạn' end, 120),
          left(phone0 || coalesce(' · Hỏi ' || nm, ''), 200), '/khach-hoi', 'goi:' || coalesce(p_product, p_shop) || ':' || me.id)
  on conflict (user_id, dedupe) do update set title = excluded.title, body = excluded.body, read_at = null, pushed_at = null, created_at = now()
    where notifications.created_at < now() - interval '1 hour';
  return 'ok';
end $$;

-- 6. Bà con đã mua khen / chưa ưng. Chỉ người đã gọi đại lý đó trên app mới ghi được. Bà con chỉ thấy số gộp.
create table public.shop_reviews (
  shop_id uuid not null references public.profiles (id) on delete cascade,
  buyer_id uuid not null references public.profiles (id) on delete cascade,
  good boolean not null,
  invoice boolean not null default false,        -- đại lý có đưa hoá đơn
  created_at timestamptz not null default now(),
  primary key (shop_id, buyer_id),
  check (shop_id <> buyer_id)
);
alter table public.shop_reviews enable row level security;
create policy "shop_reviews: xem của mình" on public.shop_reviews for select to authenticated using (buyer_id = auth.uid() or public.is_admin());
create policy "shop_reviews: xoá của mình" on public.shop_reviews for delete to authenticated using (buyer_id = auth.uid());
revoke all on public.shop_reviews from anon, authenticated;
grant select, delete on public.shop_reviews to authenticated;

create or replace function public.review_shop(p_shop uuid, p_good boolean, p_invoice boolean) returns text
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_active_user() or p_good is null then return 'bad'; end if;
  if not exists (select 1 from public.profiles where id = p_shop and role::text = 'dealer') then return 'bad'; end if;
  if not exists (select 1 from public.contacts where from_id = auth.uid() and to_id = p_shop) then return 'not_called'; end if;
  insert into public.shop_reviews (shop_id, buyer_id, good, invoice) values (p_shop, auth.uid(), p_good, coalesce(p_invoice, false))
  on conflict (shop_id, buyer_id) do update set good = excluded.good, invoice = excluded.invoice, created_at = now();
  return 'ok';
end $$;

create or replace function public.shop_stats(p_shops uuid[]) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(shop_id, jsonb_build_object('bought', n, 'good', g, 'invoice', i)), '{}'::jsonb)
    from (select r.shop_id, count(*) as n, count(*) filter (where r.good) as g, count(*) filter (where r.invoice) as i
            from public.shop_reviews r join public.profiles b on b.id = r.buyer_id and not b.is_banned
           where r.shop_id = any (p_shops[1:200]) group by r.shop_id) x;
$$;

-- 7. Quanh đây đang trồng gì, được mấy ngày: để đại lý biết sắp cần phân. Chỉ trả số thửa, cây nào dưới 3 thửa thì bỏ qua.
create or replace function public.supply_demand() returns jsonb
language sql stable security definer set search_path = public as $$
  with me as (select lat, lng from public.profiles where id = auth.uid() and role::text = 'dealer' and not is_banned and lat is not null),
  rows as (
    select t.crop, (now() at time zone 'Asia/Ho_Chi_Minh')::date - t.start_date as age
      from me, public.plots t join public.profiles p on p.id = t.owner_id
     where t.status = 'growing' and t.crop <> 'khac' and not p.is_banned and coalesce(t.lat, p.lat) is not null
       and public.km_between(me.lat, me.lng, coalesce(t.lat, p.lat), coalesce(t.lng, p.lng)) <= 15
  ),
  big as (select crop from rows group by crop having count(*) >= 3),
  g as (select crop, age, count(*) as n from rows where crop in (select crop from big) group by crop, age)
  select coalesce(jsonb_agg(jsonb_build_object('crop', crop, 'age', age, 'n', n)), '[]'::jsonb) from g;
$$;

revoke all on function public.confirm_supply_prices(uuid[]), public.submit_shop_license(text, text, date), public.admin_check_license(uuid, boolean, date, text),
  public.admin_hide_supply(uuid, boolean), public.set_shop_sheet(text), public.call_shop(uuid, uuid, text), public.review_shop(uuid, boolean, boolean),
  public.shop_stats(uuid[]), public.supply_demand() from public, anon;
grant execute on function public.confirm_supply_prices(uuid[]), public.submit_shop_license(text, text, date), public.admin_check_license(uuid, boolean, date, text),
  public.admin_hide_supply(uuid, boolean), public.set_shop_sheet(text), public.call_shop(uuid, uuid, text), public.review_shop(uuid, boolean, boolean),
  public.shop_stats(uuid[]), public.supply_demand() to authenticated;

-- 8. Ảnh: hình món hàng công khai; ảnh giấy phép chỉ đại lý và quản trị viên mở được
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('supplies', 'supplies', true, 1048576, array['image/jpeg', 'image/webp', 'image/png']),
  ('licenses', 'licenses', false, 2097152, array['image/jpeg', 'image/webp', 'image/png'])
on conflict (id) do nothing;
create policy "supplies, licenses: tự tải lên thư mục của mình" on storage.objects for insert to authenticated
  with check (bucket_id in ('supplies', 'licenses') and (storage.foldername(name))[1] = auth.uid()::text and public.is_active_user());
create policy "supplies, licenses: tự xoá ảnh của mình" on storage.objects for delete to authenticated
  using (bucket_id in ('supplies', 'licenses') and (storage.foldername(name))[1] = auth.uid()::text);
create policy "supplies, licenses: xem trong thư mục của mình" on storage.objects for select to authenticated
  using ((bucket_id in ('supplies', 'licenses') and (storage.foldername(name))[1] = auth.uid()::text) or (bucket_id = 'licenses' and public.is_admin()));

-- 9. Kho hàng: mỗi lần nhập, bán, đếm lại là một dòng; tồn kho = tổng các dòng. Chỉ đại lý thấy, bà con chỉ thấy còn hay hết.
-- Món chưa nhập, chưa đếm lần nào thì coi như không theo dõi kho (không có dòng trong supply_stock).
create table public.stock_batches (
  id uuid primary key,                           -- máy của đại lý tạo, để gửi lại không bị nhập hai lần
  owner_id uuid not null references public.profiles (id) on delete cascade,
  on_date date not null,
  note text check (note is null or char_length(note) <= 120),
  lines int not null default 0,
  spend bigint not null default 0,               -- tiền nhập đã ghi vào sổ chi
  created_at timestamptz not null default now()
);
create index stock_batches_owner_idx on public.stock_batches (owner_id, created_at desc);

create table public.shop_sales (
  id uuid primary key,                           -- máy của đại lý tạo, như trên
  owner_id uuid not null references public.profiles (id) on delete cascade,
  buyer_name text check (buyer_name is null or char_length(buyer_name) <= 60),
  buyer_phone text check (buyer_phone is null or buyer_phone ~ '^84[0-9]{9}$'),
  sold_on date not null,
  goods bigint not null check (goods >= 0),      -- tiền hàng
  paid bigint not null default 0 check (paid >= 0),
  note text check (note is null or char_length(note) <= 200),
  -- Giao hàng: khách tự lấy / cửa hàng chở / tìm người chở. Giá chở hai bên tự thỏa.
  ship text not null default 'lay' check (ship in ('lay', 'tu_cho', 'thue')),
  ship_state text not null default 'cho' check (ship_state in ('cho', 'dang', 'xong')),
  ship_to text check (ship_to is null or char_length(ship_to) <= 120),
  ship_on date,
  ship_fee bigint check (ship_fee is null or ship_fee between 1000 and 1000000000),
  ship_payer text not null default 'khach' check (ship_payer in ('khach', 'shop')),
  carrier_name text check (carrier_name is null or char_length(carrier_name) <= 60),
  carrier_phone text check (carrier_phone is null or carrier_phone ~ '^84[0-9]{9}$'),
  trip_id uuid references public.haul_trips (id) on delete set null,
  shipped_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  -- khách trả: tiền hàng, cộng tiền chở khi cửa hàng tự chở và khách chịu tiền chở
  total bigint generated always as (goods + case when ship = 'tu_cho' and ship_payer = 'khach' then coalesce(ship_fee, 0) else 0 end) stored,
  owed bigint generated always as (goods + case when ship = 'tu_cho' and ship_payer = 'khach' then coalesce(ship_fee, 0) else 0 end - paid) stored
);
create index shop_sales_owner_idx on public.shop_sales (owner_id, sold_on desc, created_at desc);
create index shop_sales_trip_idx on public.shop_sales (trip_id) where trip_id is not null;

create table public.shop_sale_items (
  id bigint generated always as identity primary key,
  sale_id uuid not null references public.shop_sales (id) on delete cascade,
  product_id uuid references public.supply_products (id) on delete set null,
  name text not null,                            -- chép lại lúc bán, sau này đổi tên hay xoá món vẫn đúng
  pack text,
  qty numeric(10, 2) not null check (qty > 0),
  price bigint not null check (price >= 0),
  amount bigint generated always as (round(qty * price)) stored
);
create index shop_sale_items_sale_idx on public.shop_sale_items (sale_id);

create table public.stock_moves (
  id bigint generated always as identity primary key,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  product_id uuid not null references public.supply_products (id) on delete cascade,
  kind text not null check (kind in ('nhap', 'ban', 'kiem')),
  qty numeric(12, 2) not null,                   -- nhập là số dương, bán là số âm, đếm lại là phần chênh
  cost bigint check (cost is null or cost >= 0), -- giá nhập một bao / chai
  batch_id uuid references public.stock_batches (id) on delete cascade,
  sale_id uuid references public.shop_sales (id) on delete cascade,
  on_date date not null,
  created_at timestamptz not null default now()
);
create index stock_moves_product_idx on public.stock_moves (product_id, id);
create index stock_moves_owner_idx on public.stock_moves (owner_id, on_date);
create index stock_moves_sale_idx on public.stock_moves (sale_id) where sale_id is not null;
create index stock_moves_batch_idx on public.stock_moves (batch_id) where batch_id is not null;

create table public.supply_stock (
  product_id uuid primary key references public.supply_products (id) on delete cascade,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  qty numeric(12, 2) not null,
  cost bigint,                                   -- giá nhập gần nhất
  last_qty numeric(12, 2),                       -- lần nhập gần nhất, để nhận ra bảng gửi lại
  last_on date
);
create index supply_stock_owner_idx on public.supply_stock (owner_id);

alter table public.stock_batches enable row level security;
alter table public.shop_sales enable row level security;
alter table public.shop_sale_items enable row level security;
alter table public.stock_moves enable row level security;
alter table public.supply_stock enable row level security;
create policy "stock_batches: chỉ mình xem" on public.stock_batches for select to authenticated using (owner_id = (select auth.uid()));
create policy "shop_sales: chỉ mình xem" on public.shop_sales for select to authenticated using (owner_id = (select auth.uid()));
create policy "shop_sale_items: chỉ mình xem" on public.shop_sale_items for select to authenticated
  using (exists (select 1 from public.shop_sales s where s.id = sale_id and s.owner_id = (select auth.uid())));
create policy "stock_moves: chỉ mình xem" on public.stock_moves for select to authenticated using (owner_id = (select auth.uid()));
create policy "supply_stock: chỉ mình xem" on public.supply_stock for select to authenticated using (owner_id = (select auth.uid()));
revoke all on public.stock_batches, public.shop_sales, public.shop_sale_items, public.stock_moves, public.supply_stock from anon, authenticated;
grant select on public.stock_batches, public.shop_sales, public.shop_sale_items, public.stock_moves, public.supply_stock to authenticated;

-- Tính lại tồn kho của một món. Kho về 0 thì tự báo Hết hàng, có hàng lại thì tự báo Còn hàng.
create or replace function public.stock_changed() returns trigger
language plpgsql security definer set search_path = public as $$
declare pid uuid := coalesce(new.product_id, old.product_id); own uuid; q numeric; was numeric; l record;
begin
  select owner_id into own from public.supply_products where id = pid for update;
  if not found then return null; end if; -- món vừa bị xoá
  select qty into was from public.supply_stock where product_id = pid;
  select sum(qty) into q from public.stock_moves where product_id = pid;
  if q is null then
    delete from public.supply_stock where product_id = pid;
    return null;
  end if;
  select qty, cost, on_date into l from public.stock_moves where product_id = pid and kind = 'nhap' order by id desc limit 1;
  insert into public.supply_stock (product_id, owner_id, qty, cost, last_qty, last_on)
  values (pid, own, q, (select cost from public.stock_moves where product_id = pid and kind = 'nhap' and cost is not null order by id desc limit 1), l.qty, l.on_date)
  on conflict (product_id) do update set qty = excluded.qty, cost = excluded.cost, last_qty = excluded.last_qty, last_on = excluded.last_on;
  if q <= 0 then
    update public.supply_products set in_stock = false where id = pid and in_stock;
  elsif coalesce(was, 0) <= 0 then
    update public.supply_products set in_stock = true where id = pid and not in_stock;
  end if;
  return null;
end $$;
revoke all on function public.stock_changed() from public, anon, authenticated;
create trigger stock_changed after insert or delete on public.stock_moves for each row execute function public.stock_changed();

create or replace function public.is_dealer() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role::text = 'dealer' and not is_banned);
$$;

-- Nhập kho / đếm lại nhiều món một lượt. p_rows: [{id, add, cost, count}]. count = đếm được bao nhiêu (đặt lại trước khi cộng phần nhập).
create or replace function public.receive_stock(p_key uuid, p_rows jsonb, p_on date, p_note text, p_spend boolean) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); r record; n int := 0; money bigint := 0; today date := (now() at time zone 'Asia/Ho_Chi_Minh')::date; d date;
begin
  if not public.is_dealer() then return 'not_dealer'; end if;
  if p_key is null or jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) not between 1 and 1000 then return 'bad'; end if;
  d := least(coalesce(p_on, today), today);
  insert into public.stock_batches (id, owner_id, on_date, note) values (p_key, me, d, left(nullif(trim(p_note), ''), 120)) on conflict (id) do nothing;
  if not found then return 'done'; end if;
  for r in
    select p.id, round(x.add, 2) as add, x.cost, round(x.count, 2) as count
      from jsonb_to_recordset(p_rows) as x(id uuid, add numeric, cost bigint, count numeric)
      join public.supply_products p on p.id = x.id and p.owner_id = me
     order by p.id for update of p
  loop
    if r.add < 0 or r.add > 1000000 or r.count < 0 or r.count > 1000000 or r.cost < 0 or r.cost > 2000000000 then raise exception 'bad_row'; end if;
    if r.count is not null then
      insert into public.stock_moves (owner_id, product_id, kind, qty, batch_id, on_date)
      values (me, r.id, 'kiem', r.count - coalesce((select qty from public.supply_stock where product_id = r.id), 0), p_key, d);
    end if;
    if r.add > 0 then
      insert into public.stock_moves (owner_id, product_id, kind, qty, cost, batch_id, on_date) values (me, r.id, 'nhap', r.add, r.cost, p_key, d);
      money := money + round(r.add * coalesce(r.cost, 0));
    end if;
    n := n + 1;
  end loop;
  if n = 0 then
    delete from public.stock_batches where id = p_key;
    return 'bad';
  end if;
  if coalesce(p_spend, false) and money > 0 then
    if money > 100000000000 then raise exception 'bad_row'; end if;
    insert into public.money_entries (owner_id, dir, kind, amount, note, spent_on, ref)
    values (me, 'chi', 'nhap_hang', money, left(coalesce(nullif(trim(p_note), ''), 'Nhập ' || n || ' món'), 120), d, p_key);
  else money := 0; end if;
  update public.stock_batches set lines = n, spend = money where id = p_key;
  return 'ok';
end $$;

-- Ghi nhầm một lần nhập: bỏ cả lần đó, trả kho và sổ chi về như trước
create or replace function public.undo_receive(p_batch uuid) returns text
language plpgsql security definer set search_path = public as $$
begin
  delete from public.stock_batches where id = p_batch and owner_id = auth.uid();
  if not found then return 'none'; end if;
  delete from public.money_entries where owner_id = auth.uid() and ref = p_batch and dir = 'chi' and kind = 'nhap_hang';
  return 'ok';
end $$;

-- Nhập, bán của từng món trong một khoảng ngày
create or replace function public.stock_report(p_from date, p_to date) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(product_id, jsonb_build_object('nhap', n, 'ban', b, 'kiem', k)), '{}'::jsonb)
    from (select product_id, coalesce(sum(qty) filter (where kind = 'nhap'), 0) as n, coalesce(-sum(qty) filter (where kind = 'ban'), 0) as b,
                 coalesce(sum(qty) filter (where kind = 'kiem'), 0) as k
            from public.stock_moves where owner_id = auth.uid() and on_date between p_from and p_to group by product_id) x;
$$;

-- 10. Sổ bán hàng: ghi ai mua gì, trừ kho, khách trả bao nhiêu, còn thiếu bao nhiêu
create or replace function public.sale_ship(p_sale uuid, p jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare s public.shop_sales; v text := coalesce(p ->> 'ship', 'lay');
begin
  select * into s from public.shop_sales where id = p_sale and owner_id = auth.uid() for update;
  if not found or s.cancelled_at is not null then return 'none'; end if;
  if v not in ('lay', 'tu_cho', 'thue') then return 'bad'; end if;
  if s.trip_id is not null and v <> 'thue' and exists (select 1 from public.haul_trips where id = s.trip_id and status in ('open', 'booked')) then return 'has_trip'; end if;
  if v <> 'lay' and (nullif(trim(p ->> 'to'), '') is null or coalesce(nullif(p ->> 'phone', ''), s.buyer_phone) is null) then return 'no_contact'; end if;
  begin
    update public.shop_sales set ship = v,
           ship_to = case when v = 'lay' then null else left(trim(p ->> 'to'), 120) end,
           ship_on = case when v = 'lay' then null else nullif(p ->> 'on', '')::date end,
           ship_fee = case when v = 'lay' then null else nullif(p ->> 'fee', '')::bigint end,
           ship_payer = case when p ->> 'payer' = 'shop' then 'shop' else 'khach' end,
           carrier_name = case when v = 'lay' then null else left(nullif(trim(p ->> 'carrier_name'), ''), 60) end,
           carrier_phone = case when v = 'lay' then null else nullif(p ->> 'carrier_phone', '') end,
           buyer_phone = coalesce(nullif(p ->> 'phone', ''), buyer_phone),
           trip_id = case when v = 'thue' then trip_id end,
           ship_state = case when v = 'lay' then 'cho' else ship_state end
     where id = p_sale returning * into s;
  exception when check_violation or invalid_text_representation or datetime_field_overflow or invalid_datetime_format or numeric_value_out_of_range then return 'bad';
  end;
  if s.paid > s.total then raise exception 'paid_more'; end if;
  return 'ok';
end $$;

create or replace function public.pay_sale(p_sale uuid, p_amount bigint, p_on date default null) returns text
language plpgsql security definer set search_path = public as $$
declare s public.shop_sales; today date := (now() at time zone 'Asia/Ho_Chi_Minh')::date; what text;
begin
  select * into s from public.shop_sales where id = p_sale and owner_id = auth.uid() for update;
  if not found or s.cancelled_at is not null then return 'none'; end if;
  if p_amount is null or p_amount <= 0 then return 'bad'; end if;
  if p_amount > s.total - s.paid then return 'too_much'; end if;
  select string_agg(name, ', ' order by id) into what from public.shop_sale_items where sale_id = p_sale;
  insert into public.money_entries (owner_id, dir, kind, amount, note, spent_on, ref)
  values (s.owner_id, 'thu', 'ban_hang', p_amount, left(coalesce(s.buyer_name || ', ', '') || what, 120), least(coalesce(p_on, today), today), p_sale);
  update public.shop_sales set paid = paid + p_amount where id = p_sale;
  return 'ok';
end $$;

-- Xoá khoản thu trong sổ thu chi thì đơn đó tính lại là còn thiếu
create or replace function public.sale_money_gone() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.shop_sales set paid = greatest(0, paid - old.amount) where id = old.ref and owner_id = old.owner_id;
  return null;
end $$;
revoke all on function public.sale_money_gone() from public, anon, authenticated;
create trigger sale_money_gone after delete on public.money_entries for each row
  when (old.kind = 'ban_hang' and old.dir = 'thu' and old.ref is not null) execute function public.sale_money_gone();

-- p: {id, name, phone, on, note, paid, items: [{id, qty, price}], ship: {...như sale_ship}}
create or replace function public.add_sale(p jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); sid uuid := (p ->> 'id')::uuid; r record; n int := 0; sum0 bigint := 0; res text; d date;
        today date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
begin
  if not public.is_dealer() then return 'not_dealer'; end if;
  if sid is null or jsonb_typeof(p -> 'items') is distinct from 'array' or jsonb_array_length(p -> 'items') not between 1 and 40 then return 'bad'; end if;
  if exists (select 1 from public.shop_sales where id = sid) then return 'done'; end if;
  if (select count(*) from public.shop_sales where owner_id = me and created_at > now() - interval '24 hours') >= 500 then return 'too_many'; end if;
  d := least(coalesce(nullif(p ->> 'on', '')::date, today), today);
  insert into public.shop_sales (id, owner_id, buyer_name, buyer_phone, sold_on, goods, note)
  values (sid, me, left(nullif(trim(p ->> 'name'), ''), 60), nullif(p ->> 'phone', ''), d, 0, left(nullif(trim(p ->> 'note'), ''), 200));
  for r in
    select s.id, s.name, s.pack, round(x.qty, 2) as qty, x.price
      from jsonb_to_recordset(p -> 'items') as x(id uuid, qty numeric, price bigint)
      join public.supply_products s on s.id = x.id and s.owner_id = me
     order by s.id for update of s
  loop
    if r.qty is null or r.qty <= 0 or r.qty > 100000 or r.price is null or r.price < 0 or r.price > 2000000000 then raise exception 'bad_row'; end if;
    insert into public.shop_sale_items (sale_id, product_id, name, pack, qty, price) values (sid, r.id, r.name, r.pack, r.qty, r.price);
    sum0 := sum0 + round(r.qty * r.price);
    -- Món chưa theo dõi kho thì chỉ ghi sổ, không trừ
    if exists (select 1 from public.supply_stock where product_id = r.id) then
      insert into public.stock_moves (owner_id, product_id, kind, qty, sale_id, on_date) values (me, r.id, 'ban', -r.qty, sid, d);
    end if;
    n := n + 1;
  end loop;
  if n <> jsonb_array_length(p -> 'items') then raise exception 'gone'; end if;
  if sum0 > 100000000000 then raise exception 'bad_row'; end if;
  update public.shop_sales set goods = sum0 where id = sid;
  if coalesce(p -> 'ship' ->> 'ship', 'lay') <> 'lay' then
    res := public.sale_ship(sid, p -> 'ship');
    if res <> 'ok' then raise exception '%', res; end if;
  end if;
  if coalesce((p ->> 'paid')::bigint, 0) > 0 then
    res := public.pay_sale(sid, (p ->> 'paid')::bigint, d);
    if res <> 'ok' then raise exception '%', res; end if;
  end if;
  return 'ok';
end $$;

-- Đang giao / đã giao. Giao xong mà cửa hàng chịu tiền thuê xe ngoài app thì tự ghi vào sổ chi.
create or replace function public.ship_state(p_sale uuid, p_state text) returns text
language plpgsql security definer set search_path = public as $$
declare s public.shop_sales;
begin
  select * into s from public.shop_sales where id = p_sale and owner_id = auth.uid() for update;
  if not found or s.cancelled_at is not null or s.ship = 'lay' then return 'none'; end if;
  if p_state not in ('cho', 'dang', 'xong') then return 'bad'; end if;
  if s.ship_state = p_state then return 'ok'; end if;
  update public.shop_sales set ship_state = p_state, shipped_at = case when p_state = 'xong' then now() end where id = p_sale;
  if s.ship = 'thue' and s.ship_payer = 'shop' and s.ship_fee is not null and s.trip_id is null then
    if p_state = 'xong' then
      insert into public.money_entries (owner_id, dir, kind, amount, note, spent_on, ref)
      values (s.owner_id, 'chi', 'xe_cho', s.ship_fee, left('Chở hàng cho ' || coalesce(s.buyer_name, 'khách'), 120), (now() at time zone 'Asia/Ho_Chi_Minh')::date, p_sale);
    elsif s.ship_state = 'xong' then
      delete from public.money_entries where owner_id = s.owner_id and ref = p_sale and dir = 'chi' and kind = 'xe_cho';
    end if;
  end if;
  return 'ok';
end $$;

-- Ghi nhầm, hoặc khách trả lại hàng: hàng về kho, bỏ khoản thu
create or replace function public.cancel_sale(p_sale uuid) returns text
language plpgsql security definer set search_path = public as $$
declare s public.shop_sales;
begin
  select * into s from public.shop_sales where id = p_sale and owner_id = auth.uid() for update;
  if not found or s.cancelled_at is not null then return 'none'; end if;
  if exists (select 1 from public.haul_trips where id = s.trip_id and status = 'open') then perform public.cancel_haul_trip(s.trip_id); end if;
  delete from public.stock_moves where sale_id = p_sale;
  delete from public.money_entries where owner_id = s.owner_id and ref = p_sale and dir = 'thu' and kind = 'ban_hang';
  update public.shop_sales set cancelled_at = now(), paid = 0 where id = p_sale;
  return 'ok';
end $$;

-- Nối đơn với chuyến đã đăng ở Xe chở
create or replace function public.link_sale_trip(p_sale uuid, p_trip uuid) returns text
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.haul_trips where id = p_trip and owner_id = auth.uid()) then return 'none'; end if;
  update public.shop_sales set trip_id = p_trip, ship = 'thue', ship_state = 'cho', carrier_name = null, carrier_phone = null
   where id = p_sale and owner_id = auth.uid() and cancelled_at is null and ship <> 'lay' and ship_state <> 'xong';
  return case when found then 'ok' else 'none' end;
end $$;

-- Chuyến xe xong: như 0031, thêm đại lý (trừ khi khách chịu tiền chở) và báo đơn hàng đã giao
create or replace function public.finish_haul_trip(p_trip uuid) returns text
language plpgsql security definer set search_path = public as $$
declare t public.haul_trips; me uuid := auth.uid(); r text; ck text;
begin
  select * into t from public.haul_trips where id = p_trip and me in (owner_id, driver_id) for update;
  if not found then return 'not_yours'; end if;
  if t.status <> 'booked' then return 'not_booked'; end if;
  update public.haul_trips set status = 'done', done_at = now() where id = t.id;
  update public.shop_sales set ship_state = 'xong', shipped_at = now() where trip_id = t.id and cancelled_at is null;
  update public.profiles set haul_trip_count = haul_trip_count + 1 where id = t.driver_id;
  select role::text into r from public.profiles where id = t.owner_id;
  if t.agreed_price is not null and r in ('farmer', 'buyer', 'dealer') and not exists (select 1 from public.shop_sales where trip_id = t.id and ship_payer = 'khach') then
    if r = 'farmer' then select case when crop = 'khac' then left('x:' || crop_label, 60) else crop end into ck from public.produce_listings where id = t.listing_id; end if;
    insert into public.money_entries (owner_id, dir, kind, amount, note, spent_on, crop)
    values (t.owner_id, 'chi', 'xe_cho', t.agreed_price, left('Chở ' || t.goods, 120), (now() at time zone 'Asia/Ho_Chi_Minh')::date, ck);
  end if;
  perform public.notify(case when me = t.owner_id then t.driver_id else t.owner_id end, 'haul_done', left('✅ Chuyến ' || t.goods || ' đã xong', 120),
                        case when me = t.owner_id then 'Chạm để ghi tiền và chấm sao cho chủ hàng' else 'Chạm để chấm sao cho người chở' end, '/xe-cho/' || t.id, null);
  return 'ok';
end $$;

revoke all on function public.is_dealer(), public.receive_stock(uuid, jsonb, date, text, boolean), public.undo_receive(uuid), public.stock_report(date, date),
  public.sale_ship(uuid, jsonb), public.pay_sale(uuid, bigint, date), public.add_sale(jsonb), public.ship_state(uuid, text), public.cancel_sale(uuid),
  public.link_sale_trip(uuid, uuid) from public, anon;
grant execute on function public.is_dealer(), public.receive_stock(uuid, jsonb, date, text, boolean), public.undo_receive(uuid), public.stock_report(date, date),
  public.sale_ship(uuid, jsonb), public.pay_sale(uuid, bigint, date), public.add_sale(jsonb), public.ship_state(uuid, text), public.cancel_sale(uuid),
  public.link_sale_trip(uuid, uuid) to authenticated;
