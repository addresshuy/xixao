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
grant insert (owner_id, kind, code, name, pack, price, uses, crops, photo, in_stock) on public.supply_products to authenticated;
grant update (kind, code, name, pack, price, uses, crops, photo, in_stock) on public.supply_products to authenticated;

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

-- Sổ thu chi của đại lý: bán món nào thì ref = món đó, qty = bán mấy cái / bao
alter table public.money_entries add column qty numeric(10, 2) check (qty is null or qty > 0);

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
