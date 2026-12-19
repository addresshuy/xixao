-- Thuốc & phân: bà con báo giá thuốc, phân đã mua (ở đại lý nào), và ghi lần phun thuốc / bón phân vào thửa.
-- Lần phun hiện trên tin bán ở chợ (nếu chủ ruộng cho) để người mua biết thuốc đã dùng và đã qua ngày cách ly chưa.

-- 1. Giá thuốc, phân bà con báo
create table public.input_price_reports (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles (id) on delete cascade,
  item text not null check (char_length(item) between 1 and 40),     -- khoá trong src/lib/thuoc.ts (DRUGS / FERTS)
  price int not null check (price between 500 and 50000000),          -- đồng / 1 gói, chai, bao
  shop text check (shop is null or char_length(shop) <= 80),
  report_date date not null default (now() at time zone 'Asia/Ho_Chi_Minh')::date,
  district text,
  commune text,
  lat double precision,
  lng double precision,
  status text not null default 'ok' check (status in ('ok', 'hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (author_id, item, report_date)
);
create index input_price_reports_item_idx on public.input_price_reports (item, updated_at desc) where status = 'ok';

alter table public.input_price_reports enable row level security;
create policy "input_price_reports: xem của mình"
  on public.input_price_reports for select to authenticated
  using (author_id = auth.uid() or public.is_admin());
create policy "input_price_reports: xoá của mình"
  on public.input_price_reports for delete to authenticated
  using (author_id = auth.uid());

create or replace function public.report_input_price(p_item text, p_price int, p_shop text default null) returns text
language plpgsql security definer set search_path = public as $$
declare p public.profiles; n int;
begin
  select * into p from public.profiles where id = auth.uid();
  if not found then return 'not_logged_in'; end if;
  if p.is_banned then return 'banned'; end if;
  if p.role not in ('farmer', 'buyer', 'service') then return 'not_allowed'; end if;
  if p_item is null or p_item !~ '^[a-z0-9-]{2,40}$' then return 'bad_item'; end if;
  if p_price is null or p_price < 500 or p_price > 50000000 then return 'bad_price'; end if;
  select count(*) into n from public.input_price_reports
   where author_id = p.id and created_at > now() - interval '1 day' and item <> p_item;
  if n >= 15 then return 'too_many'; end if;
  insert into public.input_price_reports (author_id, item, price, shop, district, commune, lat, lng)
  values (p.id, p_item, p_price, left(nullif(trim(p_shop), ''), 80), p.district, p.commune, p.lat, p.lng)
  on conflict (author_id, item, report_date) do update
    set price = excluded.price, shop = excluded.shop, status = 'ok', updated_at = now(),
        district = excluded.district, commune = excluded.commune, lat = excluded.lat, lng = excluded.lng;
  return 'ok';
end $$;
revoke all on function public.report_input_price(text, int, text) from public, anon;
grant execute on function public.report_input_price(text, int, text) to authenticated;

-- Giá quanh đây theo món: trung vị 30 ngày, giá thấp nhất, số người báo, trung vị 30 ngày trước đó
create or replace function public.input_prices(p_lat float8 default null, p_lng float8 default null, p_km int default 15, p_district text default null)
returns jsonb language sql stable security definer set search_path = public as $$
  with pts as (
    select r.item, r.price, r.author_id, r.updated_at, r.updated_at >= now() - interval '30 days' as cur
      from public.input_price_reports r join public.profiles pr on pr.id = r.author_id
     where r.status = 'ok' and not pr.is_banned and r.updated_at >= now() - interval '60 days'
       and public.price_near(p_lat, p_lng, p_km, p_district, r.lat, r.lng, r.district)
  ),
  cur as (
    select item, round(percentile_cont(0.5) within group (order by price))::int as median, min(price) as low,
           count(distinct author_id)::int as reporters, max(updated_at) as last_at
      from pts where cur group by item
  ),
  prev as (select item, round(percentile_cont(0.5) within group (order by price))::int as median from pts where not cur group by item)
  select coalesce(jsonb_agg(jsonb_build_object('item', c.item, 'median', c.median, 'low', c.low, 'reporters', c.reporters,
                                               'prev_median', pv.median, 'last_at', c.last_at)), '[]'::jsonb)
    from cur c left join prev pv on pv.item = c.item;
$$;
revoke all on function public.input_prices(float8, float8, int, text) from public, anon;
grant execute on function public.input_prices(float8, float8, int, text) to authenticated;

-- Đại lý bà con đã mua 1 món (30 ngày, quanh đây): giá thấp nhất, lần báo gần nhất, số người báo. Không kèm tên người báo.
create or replace function public.input_shops(p_item text, p_lat float8 default null, p_lng float8 default null, p_km int default 15, p_district text default null)
returns jsonb language sql stable security definer set search_path = public as $$
  with pts as (
    select coalesce(nullif(trim(r.shop), ''), 'Không ghi đại lý') as shop, lower(trim(coalesce(r.shop, ''))) as k,
           r.price, r.author_id, r.updated_at, r.commune
      from public.input_price_reports r join public.profiles pr on pr.id = r.author_id
     where r.item = p_item and r.status = 'ok' and not pr.is_banned and r.updated_at >= now() - interval '30 days'
       and public.price_near(p_lat, p_lng, p_km, p_district, r.lat, r.lng, r.district)
  ),
  g as (
    select k, (array_agg(shop order by updated_at desc))[1] as shop, min(price) as price, max(updated_at) as last_at,
           count(distinct author_id)::int as reporters, (array_agg(commune order by updated_at desc))[1] as commune
      from pts group by k
  )
  select coalesce(jsonb_agg(jsonb_build_object('shop', shop, 'price', price, 'last_at', last_at, 'reporters', reporters, 'commune', commune)
                            order by price, last_at desc), '[]'::jsonb)
    from (select * from g order by price, last_at desc limit 20) x;
$$;
revoke all on function public.input_shops(text, float8, float8, int, text) from public, anon;
grant execute on function public.input_shops(text, float8, float8, int, text) to authenticated;

create or replace function public.admin_hide_input_price(p_id uuid, p_hide boolean default true) returns text
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then return 'not_admin'; end if;
  update public.input_price_reports set status = case when p_hide then 'hidden' else 'ok' end where id = p_id;
  return 'ok';
end $$;
revoke all on function public.admin_hide_input_price(uuid, boolean) from public, anon;
grant execute on function public.admin_hide_input_price(uuid, boolean) to authenticated;

-- 2. Nhật ký thuốc, phân của thửa
create table public.plot_inputs (
  id uuid primary key default gen_random_uuid(),
  plot_id uuid not null references public.plots (id) on delete cascade,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('thuoc', 'phan')),
  item text not null check (char_length(item) between 1 and 40),
  item_label text not null check (char_length(item_label) between 1 and 80),
  pest_key text check (pest_key is null or char_length(pest_key) <= 40),
  qty numeric(10,1) not null check (qty > 0 and qty <= 100000),
  unit text not null check (char_length(unit) between 1 and 10),
  cost bigint not null default 0 check (cost >= 0 and cost <= 10000000000),
  phi_days int not null default 0 check (phi_days between 0 and 120),
  used_on date not null,
  public boolean not null default true,
  cost_id uuid references public.plot_costs (id) on delete set null,
  created_at timestamptz not null default now()
);
create index plot_inputs_plot_idx on public.plot_inputs (plot_id, used_on desc);

alter table public.plot_inputs enable row level security;
create policy "plot_inputs: chủ xem" on public.plot_inputs for select to authenticated using (owner_id = auth.uid());
create policy "plot_inputs: chủ thêm" on public.plot_inputs for insert to authenticated
  with check (owner_id = auth.uid() and exists (select 1 from public.plots p where p.id = plot_id and p.owner_id = auth.uid()));
create policy "plot_inputs: chủ sửa" on public.plot_inputs for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "plot_inputs: chủ xoá" on public.plot_inputs for delete to authenticated using (owner_id = auth.uid());

-- Người xem tin bán thấy nhật ký công khai của thửa gắn với tin (tin chưa bị ẩn), kèm ngày xuống giống
create or replace function public.listing_inputs(p_listing uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when l.id is null or l.plot_id is null then null else jsonb_build_object(
    'start_date', pl.start_date,
    'harvest_date', pl.harvest_date,
    'logs', coalesce((select jsonb_agg(jsonb_build_object('kind', i.kind, 'item', i.item, 'item_label', i.item_label, 'pest_key', i.pest_key,
                                                         'qty', i.qty, 'unit', i.unit, 'phi_days', i.phi_days, 'used_on', i.used_on)
                                       order by i.used_on, i.created_at)
                        from public.plot_inputs i
                       where i.plot_id = l.plot_id and i.public and i.used_on >= pl.start_date - 10), '[]'::jsonb)
  ) end
  from public.produce_listings l left join public.plots pl on pl.id = l.plot_id
  where l.id = p_listing and (l.status <> 'hidden' or l.owner_id = auth.uid() or public.is_admin());
$$;
revoke all on function public.listing_inputs(uuid) from public, anon;
grant execute on function public.listing_inputs(uuid) to authenticated;
