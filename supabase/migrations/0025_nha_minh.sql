-- Con em đi làm xa: "Nhà mình" nối ba mẹ (chủ ruộng) với con cháu ở xa.
-- Con xem ruộng, việc, chi phí của nhà; ba mẹ bật "cho con sửa" thì con tick việc, ghi chi giùm.
-- "Đặt hàng nhà mình": con mở trang bán hàng quê (link công khai), người mua đặt không cần tài khoản. App không thu tiền.

create table public.family_links (
  parent_id uuid not null references public.profiles (id) on delete cascade,
  child_id uuid not null references public.profiles (id) on delete cascade,
  can_edit boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (parent_id, child_id),
  check (parent_id <> child_id)
);
create index family_links_child_idx on public.family_links (child_id);
alter table public.family_links enable row level security;
create policy "family: hai bên xem" on public.family_links for select to authenticated
  using (parent_id = (select auth.uid()) or child_id = (select auth.uid()));
create policy "family: hai bên gỡ" on public.family_links for delete to authenticated
  using (parent_id = (select auth.uid()) or child_id = (select auth.uid()));

create table public.family_invites (
  code text primary key check (code ~ '^[a-z0-9]{10}$'),
  parent_id uuid not null references public.profiles (id) on delete cascade,
  expires_at timestamptz not null default now() + interval '7 days',
  created_at timestamptz not null default now()
);
alter table public.family_invites enable row level security;
create policy "family invites: của mình" on public.family_invites for select to authenticated
  using (parent_id = (select auth.uid()));

-- Con xem ruộng và chi phí của ba mẹ
create or replace function public.is_family_of(p_parent uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.family_links where parent_id = p_parent and child_id = auth.uid());
$$;
create or replace function public.family_can_edit(p_parent uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.family_links where parent_id = p_parent and child_id = auth.uid() and can_edit);
$$;
create policy "plots: con trong Nhà mình xem" on public.plots for select to authenticated
  using ((select public.is_family_of(owner_id)));
create policy "costs: con trong Nhà mình xem" on public.plot_costs for select to authenticated
  using ((select public.is_family_of(owner_id)));

create or replace function public.rand_code(n int) returns text
language sql volatile as $$
  select string_agg(substr('abcdefghjkmnpqrstuvwxyz23456789', 1 + floor(random() * 31)::int, 1), '') from generate_series(1, n);
$$;

-- Ba mẹ tạo link mời (dùng lại link còn hạn).
create or replace function public.create_family_invite() returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); c text;
begin
  if not exists (select 1 from public.profiles where id = me and not is_banned and full_name is not null) then return null; end if;
  select code into c from public.family_invites where parent_id = me and expires_at > now() + interval '1 day' order by created_at desc limit 1;
  if c is not null then return c; end if;
  c := substr(public.rand_code(12), 1, 10);
  insert into public.family_invites (code, parent_id) values (c, me);
  return c;
end $$;

-- Con bấm link: vào Nhà mình. Trả về ok | own | full | gone | already | not_allowed.
create or replace function public.accept_family_invite(p_code text) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); inv public.family_invites; nm text;
begin
  if not exists (select 1 from public.profiles where id = me and not is_banned and full_name is not null) then return 'not_allowed'; end if;
  select * into inv from public.family_invites where code = lower(trim(p_code)) and expires_at > now();
  if not found then return 'gone'; end if;
  if inv.parent_id = me then return 'own'; end if;
  if exists (select 1 from public.family_links where parent_id = inv.parent_id and child_id = me) then return 'already'; end if;
  if (select count(*) from public.family_links where parent_id = inv.parent_id) >= 6 then return 'full'; end if;
  insert into public.family_links (parent_id, child_id) values (inv.parent_id, me);
  select full_name into nm from public.profiles where id = me;
  perform public.notify(inv.parent_id, 'family', '🏠 ' || coalesce(nm, 'Người nhà') || ' đã vào Nhà mình',
    'Giờ ' || coalesce(nm, 'người nhà') || ' xem được ruộng nhà. Bật “Cho con sửa” nếu muốn nhờ ghi giùm.', '/nha-minh', null);
  return 'ok';
end $$;

-- Ba mẹ bật / tắt "cho con sửa"
create or replace function public.family_set_edit(p_child uuid, p_on boolean) returns void
language sql security definer set search_path = public as $$
  update public.family_links set can_edit = coalesce(p_on, false) where parent_id = auth.uid() and child_id = p_child;
$$;

-- Con (được sửa) tick việc ruộng giùm
create or replace function public.family_tick_task(p_plot uuid, p_key text, p_done boolean) returns text
language plpgsql security definer set search_path = public as $$
declare pl public.plots;
begin
  select * into pl from public.plots where id = p_plot;
  if not found or not public.family_can_edit(pl.owner_id) then return 'not_allowed'; end if;
  if p_key !~ '^[a-z0-9_:-]{1,60}$' then return 'bad'; end if;
  update public.plots
     set done_tasks = case when p_done then array(select distinct unnest(done_tasks || array[p_key])) else array_remove(done_tasks, p_key) end
   where id = p_plot;
  return 'ok';
end $$;

-- Con (được sửa) ghi khoản chi giùm cho thửa
create or replace function public.family_add_cost(p_plot uuid, p_kind text, p_amount bigint, p_note text) returns text
language plpgsql security definer set search_path = public as $$
declare pl public.plots; nm text;
begin
  select * into pl from public.plots where id = p_plot;
  if not found or not public.family_can_edit(pl.owner_id) then return 'not_allowed'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > 100000000000 then return 'bad'; end if;
  select full_name into nm from public.profiles where id = auth.uid();
  insert into public.plot_costs (plot_id, owner_id, kind, amount, note)
  values (p_plot, pl.owner_id, p_kind, p_amount, left(coalesce(nullif(trim(p_note), ''), '') || ' (' || coalesce(nm, 'người nhà') || ' ghi)', 120));
  return 'ok';
end $$;

-- Con góp tiền (chuyển khoản bên ngoài): ghi vào sổ thu chi của ba mẹ và của con, báo ba mẹ.
create or replace function public.family_contribute(p_parent uuid, p_amount bigint, p_note text) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); nm text; nt text := left(coalesce(nullif(trim(coalesce(p_note, '')), ''), 'việc ruộng'), 80);
begin
  if not public.is_family_of(p_parent) then return 'not_allowed'; end if;
  if p_amount is null or p_amount < 1000 or p_amount > 1000000000 then return 'bad'; end if;
  select full_name into nm from public.profiles where id = me;
  insert into public.money_entries (owner_id, dir, kind, amount, note) values
    (p_parent, 'thu', 'gop_nha', p_amount, left(coalesce(nm, 'Người nhà') || ' góp: ' || nt, 120)),
    (me, 'chi', 'gop_nha', p_amount, left('Góp cho nhà: ' || nt, 120));
  perform public.notify(p_parent, 'family', '💚 ' || coalesce(nm, 'Người nhà') || ' góp ' || to_char(p_amount, 'FM999G999G999') || 'đ',
    'Cho ' || nt || '. Đã ghi vào Sổ thu chi.', '/nha-minh', null);
  return 'ok';
end $$;

-- ===== Đặt hàng nhà mình =====
create table public.family_shops (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,      -- con mở trang
  parent_id uuid references public.profiles (id) on delete set null,            -- nhà gửi hàng
  code text not null unique check (code ~ '^[a-z0-9]{8}$'),
  title text not null check (char_length(title) between 1 and 80),
  ship_date date not null,
  pickup text check (pickup is null or char_length(pickup) <= 80),
  status text not null default 'open' check (status in ('open', 'closed', 'sent')),
  created_at timestamptz not null default now()
);
create index family_shops_owner_idx on public.family_shops (owner_id, created_at desc);
create table public.family_shop_items (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.family_shops (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  unit text not null check (char_length(unit) between 1 and 20),
  price int not null check (price between 1000 and 100000000),
  plot_id uuid references public.plots (id) on delete set null,                 -- để hiện hành trình ruộng
  seller text check (seller is null or char_length(seller) <= 60),              -- VD: Cô Sáu (hàng xóm)
  sort int not null default 0
);
create index family_shop_items_shop_idx on public.family_shop_items (shop_id, sort);
create table public.family_orders (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.family_shops (id) on delete cascade,
  buyer_name text not null check (char_length(buyer_name) between 1 and 60),
  buyer_phone text not null check (buyer_phone ~ '^0[0-9]{9}$'),
  lines jsonb not null,                                                         -- [{item, qty}]
  total bigint not null,
  paid boolean not null default false,
  created_at timestamptz not null default now()
);
create index family_orders_shop_idx on public.family_orders (shop_id, created_at);

alter table public.family_shops enable row level security;
alter table public.family_shop_items enable row level security;
alter table public.family_orders enable row level security;
create policy "shops: chủ trang + nhà xem" on public.family_shops for select to authenticated
  using (owner_id = (select auth.uid()) or parent_id = (select auth.uid()));
create policy "shops: chủ trang sửa" on public.family_shops for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "shop items: chủ trang + nhà xem" on public.family_shop_items for select to authenticated
  using (exists (select 1 from public.family_shops s where s.id = shop_id and (s.owner_id = (select auth.uid()) or s.parent_id = (select auth.uid()))));
create policy "orders: chủ trang + nhà xem" on public.family_orders for select to authenticated
  using (exists (select 1 from public.family_shops s where s.id = shop_id and (s.owner_id = (select auth.uid()) or s.parent_id = (select auth.uid()))));

-- Con mở trang: p_items = [{name, unit, price, plot_id?, seller?}] (tối đa 8). Mỗi người 1 trang đang mở.
create or replace function public.open_family_shop(p_parent uuid, p_title text, p_ship date, p_pickup text, p_items jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); sid uuid; c text; it jsonb; i int := 0; pl uuid;
begin
  if not exists (select 1 from public.profiles where id = me and not is_banned and full_name is not null) then
    return jsonb_build_object('error', 'not_allowed');
  end if;
  if p_parent is not null and p_parent <> me and not public.is_family_of(p_parent) then return jsonb_build_object('error', 'not_allowed'); end if;
  if p_ship is null or p_ship < (now() at time zone 'Asia/Ho_Chi_Minh')::date or p_ship > (now() at time zone 'Asia/Ho_Chi_Minh')::date + 60 then
    return jsonb_build_object('error', 'bad_date');
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 8 then
    return jsonb_build_object('error', 'items');
  end if;
  update public.family_shops set status = 'closed' where owner_id = me and status = 'open';
  c := substr(public.rand_code(10), 1, 8);
  insert into public.family_shops (owner_id, parent_id, code, title, ship_date, pickup)
  values (me, coalesce(p_parent, me), c, left(coalesce(nullif(trim(p_title), ''), 'Hàng quê nhà mình'), 80), p_ship, left(nullif(trim(coalesce(p_pickup, '')), ''), 80))
  returning id into sid;
  for it in select * from jsonb_array_elements(p_items) loop
    pl := null;
    if (it ->> 'plot_id') ~ '^[0-9a-f-]{36}$' then
      select id into pl from public.plots where id = (it ->> 'plot_id')::uuid and owner_id = coalesce(p_parent, me);
    end if;
    insert into public.family_shop_items (shop_id, name, unit, price, plot_id, seller, sort)
    values (sid, left(trim(it ->> 'name'), 60), left(coalesce(nullif(trim(it ->> 'unit'), ''), 'ký'), 20), (it ->> 'price')::int, pl,
            left(nullif(trim(coalesce(it ->> 'seller', '')), ''), 60), i);
    i := i + 1;
  end loop;
  return jsonb_build_object('id', sid, 'code', c);
exception when others then
  return jsonb_build_object('error', 'items');
end $$;

-- Trang công khai: thông tin trang, món, hành trình thửa (cho người mua không cần tài khoản).
create or replace function public.family_shop_public(p_code text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', s.id, 'title', s.title, 'ship_date', s.ship_date, 'pickup', s.pickup, 'status', s.status,
    'seller', (select full_name from public.profiles where id = s.owner_id),
    'farmer', (select full_name from public.profiles where id = s.parent_id),
    'place', (select concat_ws(', ', commune, district) from public.profiles where id = s.parent_id),
    'orders', (select count(*) from public.family_orders o where o.shop_id = s.id),
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'name', i.name, 'unit', i.unit, 'price', i.price, 'seller', i.seller,
        'plot', (select jsonb_build_object('crop', p.crop, 'crop_name', p.crop_name, 'crop_icon', p.crop_icon, 'custom_tasks', p.custom_tasks,
                   'start_date', p.start_date, 'harvest_date', p.harvest_date, 'done_tasks', p.done_tasks, 'variety', p.variety,
                   'id', p.id, 'name', '', 'area', p.area, 'area_unit', p.area_unit, 'status', p.status)
                 from public.plots p where p.id = i.plot_id)) order by i.sort)
      from public.family_shop_items i where i.shop_id = s.id), '[]'::jsonb))
  from public.family_shops s where s.code = lower(trim(p_code));
$$;

-- Người mua đặt hàng (không cần tài khoản). p_lines = [{item, qty}]. Trả về ok | gone | closed | bad | too_many.
create or replace function public.place_family_order(p_code text, p_name text, p_phone text, p_lines jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare s public.family_shops; ph text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'); ln jsonb; it public.family_shop_items;
        q numeric; tot bigint := 0; clean jsonb := '[]'::jsonb;
begin
  select * into s from public.family_shops where code = lower(trim(p_code));
  if not found then return 'gone'; end if;
  if s.status <> 'open' or s.ship_date <= (now() at time zone 'Asia/Ho_Chi_Minh')::date then return 'closed'; end if;
  if ph like '84%' then ph := '0' || substr(ph, 3); end if;
  if ph !~ '^0[0-9]{9}$' or nullif(trim(coalesce(p_name, '')), '') is null then return 'bad'; end if;
  if jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) > 8 then return 'bad'; end if;
  if (select count(*) from public.family_orders where shop_id = s.id) >= 300
     or (select count(*) from public.family_orders where shop_id = s.id and buyer_phone = ph) >= 3 then return 'too_many'; end if;
  for ln in select * from jsonb_array_elements(p_lines) loop
    if (ln ->> 'item') !~ '^[0-9a-f-]{36}$' then continue; end if;
    select * into it from public.family_shop_items where id = (ln ->> 'item')::uuid and shop_id = s.id;
    if not found then continue; end if;
    q := floor(coalesce((ln ->> 'qty')::numeric, 0));
    if q <= 0 then continue; end if;
    if q > 100 then return 'bad'; end if;
    tot := tot + (q * it.price)::bigint;
    clean := clean || jsonb_build_object('item', it.id, 'name', it.name, 'unit', it.unit, 'qty', q, 'price', it.price);
  end loop;
  if jsonb_array_length(clean) = 0 then return 'bad'; end if;
  insert into public.family_orders (shop_id, buyer_name, buyer_phone, lines, total)
  values (s.id, left(trim(p_name), 60), ph, clean, tot);
  insert into public.notifications (user_id, kind, title, body, url, dedupe)
  values (s.owner_id, 'family', '🛒 ' || left(trim(p_name), 40) || ' đặt hàng',
          (select string_agg((x ->> 'qty') || ' ' || (x ->> 'unit') || ' ' || (x ->> 'name'), ', ') from jsonb_array_elements(clean) x),
          '/nha-minh/don', 'order:' || s.id || ':' || (select count(*) from public.family_orders where shop_id = s.id))
  on conflict (user_id, dedupe) do nothing;
  return 'ok';
exception when invalid_text_representation then
  return 'bad';
end $$;

-- Chủ trang đánh dấu đã trả tiền
create or replace function public.family_order_paid(p_id uuid, p_paid boolean) returns void
language sql security definer set search_path = public as $$
  update public.family_orders o set paid = coalesce(p_paid, false)
   where o.id = p_id and exists (select 1 from public.family_shops s where s.id = o.shop_id and s.owner_id = auth.uid());
$$;

-- Chủ trang hoặc ba mẹ: đóng đơn / đã gửi xe
create or replace function public.family_shop_status(p_id uuid, p_status text) returns text
language plpgsql security definer set search_path = public as $$
declare s public.family_shops; nm text;
begin
  if p_status not in ('closed', 'sent', 'open') then return 'bad'; end if;
  select * into s from public.family_shops where id = p_id and (owner_id = auth.uid() or parent_id = auth.uid());
  if not found then return 'not_allowed'; end if;
  update public.family_shops set status = p_status where id = p_id;
  if p_status = 'sent' and s.parent_id = auth.uid() and s.owner_id <> s.parent_id then
    select full_name into nm from public.profiles where id = auth.uid();
    perform public.notify(s.owner_id, 'family', '🚌 ' || coalesce(nm, 'Ba mẹ') || ' đã gửi xe hàng', s.title, '/nha-minh/don', null);
  end if;
  return 'ok';
end $$;

revoke all on function public.is_family_of(uuid), public.family_can_edit(uuid), public.rand_code(int) from public, anon;
grant execute on function public.is_family_of(uuid), public.family_can_edit(uuid) to authenticated;
revoke all on function public.create_family_invite(), public.accept_family_invite(text), public.family_set_edit(uuid, boolean),
  public.family_tick_task(uuid, text, boolean), public.family_add_cost(uuid, text, bigint, text), public.family_contribute(uuid, bigint, text),
  public.open_family_shop(uuid, text, date, text, jsonb), public.family_order_paid(uuid, boolean), public.family_shop_status(uuid, text) from public, anon;
grant execute on function public.create_family_invite(), public.accept_family_invite(text), public.family_set_edit(uuid, boolean),
  public.family_tick_task(uuid, text, boolean), public.family_add_cost(uuid, text, bigint, text), public.family_contribute(uuid, bigint, text),
  public.open_family_shop(uuid, text, date, text, jsonb), public.family_order_paid(uuid, boolean), public.family_shop_status(uuid, text) to authenticated;
revoke all on function public.family_shop_public(text), public.place_family_order(text, text, text, jsonb) from public;
grant execute on function public.family_shop_public(text), public.place_family_order(text, text, text, jsonb) to anon, authenticated;
