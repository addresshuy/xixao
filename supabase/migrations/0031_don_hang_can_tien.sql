-- Mua bán theo lối gọi điện: gọi xong ghi lại giá đã chốt, cân từng bao, trả tiền có ảnh, hai bên cùng xác nhận.
-- Người có xe: gọi chủ hàng, ghi giá chở, lịch chở, thu chi từng chuyến.

-- 0. Vai trò mới: người chuyên chở thuê. Chỉ thêm giá trị, chưa dùng trong migration này (quy tắc của Postgres).
alter type public.user_role add value if not exists 'hauler';

create or replace function public.vnd(n bigint) returns text
language sql immutable set search_path = public as $$
  select replace(to_char(n, 'FM999,999,999,999,999'), ',', '.') || 'đ';
$$;

-- Thương lái khai một lần: có xe tới ruộng lấy hay không, xe chở được bao nhiêu. Trống = chưa khai.
alter table public.profiles
  add column buy_truck boolean,
  add column buy_truck_kg int check (buy_truck_kg is null or buy_truck_kg between 50 and 40000);

grant update (buy_truck, buy_truck_kg) on public.profiles to authenticated;

-- 1. Lượt gọi: gọi về tin nào, gọi xong chốt hay chưa.
alter table public.contacts
  add column listing_id uuid references public.produce_listings (id) on delete set null,
  add column request_id uuid references public.buy_requests (id) on delete set null,
  add column trip_id uuid references public.haul_trips (id) on delete set null,
  add column outcome text check (outcome is null or outcome in ('chot', 'chua', 'khong', 'bo')), -- bo: không cần hỏi
  add column outcome_at timestamptz;
create index contacts_from_idx on public.contacts (from_id, created_at desc);
create index contacts_to_idx on public.contacts (to_id, created_at desc);

-- 2. Đơn mua bán (produce_offers) đi tiếp sau khi chốt: ai lo xe, cân, trả tiền.
--    via: app = gửi giá trên app, goi = ghi lại sau khi gọi, ngoai = thương lái tự ghi lô mua ngoài app (không có bên kia).
--    confirm_by: người còn phải bấm "Đúng rồi" cho giá, số lượng, ngày. Trống = hai bên đã thống nhất.
alter table public.produce_offers
  alter column farmer_id drop not null,
  alter column to_id drop not null,
  add column via text not null default 'app' check (via in ('app', 'goi', 'ngoai')),
  add column confirm_by uuid references public.profiles (id) on delete set null,
  add column truck text check (truck is null or truck in ('buyer', 'farmer')),
  add column crop text check (crop is null or char_length(crop) <= 40),
  add column crop_label text check (crop_label is null or char_length(crop_label) <= 60),
  add column off_name text check (off_name is null or char_length(off_name) <= 60),
  add column off_phone text check (off_phone is null or off_phone ~ '^0[0-9]{9}$'),
  add column track_pay boolean not null default false, -- có theo dõi trả tiền (đơn cũ thì không)
  add column pay_due date,
  add column weigh_mode text check (weigh_mode is null or weigh_mode in ('bao', 'nhieu', 'xe')),
  add column tare_per int check (tare_per is null or tare_per between 1 and 1000), -- bao nhiêu bao thì trừ 1 ký; trống = không trừ
  add column weigh_state text check (weigh_state is null or weigh_state in ('dang', 'cho', 'xong', 'xin_sua')),
  add column weigh_confirm_by uuid references public.profiles (id) on delete set null,
  add column weigh_note text, -- bên kia báo bao nào chưa đúng
  add column weighed_kg numeric(12, 1),
  add column deduct_kg numeric(12, 1),
  add column final_amount bigint;

do $$
declare c text;
begin
  select conname into c from pg_constraint
   where conrelid = 'public.produce_offers'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%listing_id IS NOT NULL%';
  execute format('alter table public.produce_offers drop constraint %I', c);
end $$;
alter table public.produce_offers add constraint produce_offers_source check (
  case when via = 'ngoai' then farmer_id is null and listing_id is null and request_id is null and crop_label is not null and off_name is not null
       else farmer_id is not null and to_id is not null and ((listing_id is not null) <> (request_id is not null)) end
);

create or replace function public.is_deal_party(p_offer uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.produce_offers where id = p_offer and auth.uid() in (buyer_id, farmer_id));
$$;
revoke all on function public.is_deal_party(uuid) from public, anon;
grant execute on function public.is_deal_party(uuid) to authenticated;

-- Người ở bên kia của đơn
create or replace function public.deal_other(o public.produce_offers, p_me uuid) returns uuid
language sql immutable set search_path = public as $$ select case when p_me = o.buyer_id then o.farmer_id else o.buyer_id end; $$;

-- 3. Từng lần cân. id do máy của người cân đặt, gửi lại không bị ghi trùng (mất sóng vẫn cân được).
create table public.deal_weighs (
  id uuid primary key,
  offer_id uuid not null references public.produce_offers (id) on delete cascade,
  pos double precision not null,
  kg numeric(9, 1) not null check (kg > 0 and kg <= 100000),
  bags int not null default 1 check (bags between 1 and 1000),
  gross_kg numeric(9, 1),
  tare_kg numeric(9, 1),
  removed boolean not null default false,
  by_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index deal_weighs_offer_idx on public.deal_weighs (offer_id, pos);

-- Lịch sử sửa: bao thứ mấy, từ số nào thành số nào, ai sửa, lúc nào. Không ai xoá được.
create table public.deal_weigh_log (
  id uuid primary key,
  offer_id uuid not null references public.produce_offers (id) on delete cascade,
  weigh_id uuid not null,
  label int,
  action text not null check (action in ('sua', 'bo', 'them')),
  old_kg numeric(9, 1),
  new_kg numeric(9, 1),
  by_id uuid references public.profiles (id) on delete set null,
  at timestamptz not null default now()
);
create index deal_weigh_log_offer_idx on public.deal_weigh_log (offer_id, at);

-- 4. Từng lần trả tiền. Người nhận bấm "Nhận đủ rồi" mới tính là đã trả.
create table public.deal_payments (
  id uuid primary key default gen_random_uuid(),
  offer_id uuid not null references public.produce_offers (id) on delete cascade,
  amount bigint not null check (amount > 0 and amount <= 100000000000),
  claimed_amount bigint, -- số bên trả ghi, khi người nhận sửa lại số khác
  method text not null check (method in ('tien_mat', 'chuyen_khoan')),
  deposit boolean not null default false,
  paid_on date not null,
  photos text[] not null default '{}' check (cardinality(photos) <= 4),
  by_id uuid references public.profiles (id) on delete set null,
  confirmed_at timestamptz,
  rejected_at timestamptz,
  created_at timestamptz not null default now()
);
create index deal_payments_offer_idx on public.deal_payments (offer_id, paid_on);

alter table public.deal_weighs enable row level security;
alter table public.deal_weigh_log enable row level security;
alter table public.deal_payments enable row level security;
create policy "deal weighs: hai bên xem" on public.deal_weighs for select to authenticated using (public.is_deal_party(offer_id));
create policy "deal weigh log: hai bên xem" on public.deal_weigh_log for select to authenticated using (public.is_deal_party(offer_id));
create policy "deal payments: hai bên xem" on public.deal_payments for select to authenticated using (public.is_deal_party(offer_id));

-- Ảnh chuyển khoản, tiền mặt, giấy ký nhận: kho riêng, chỉ hai bên trong đơn xem được. Đường dẫn: <id đơn>/<tên>.jpg
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
create policy "receipts: hai bên xem" on storage.objects for select to authenticated
  using (bucket_id = 'receipts' and case when (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$' then public.is_deal_party(((storage.foldername(name))[1])::uuid) else false end);
create policy "receipts: hai bên gửi" on storage.objects for insert to authenticated
  with check (bucket_id = 'receipts' and case when (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$' then public.is_deal_party(((storage.foldername(name))[1])::uuid) else false end);

-- 5. Tên hàng của đơn: theo tin bán, tin cần mua, hoặc tên tự ghi
create or replace function public.deal_label(o public.produce_offers) returns text
language sql stable security definer set search_path = public as $$
  select coalesce(o.crop_label, (select crop_label from public.produce_listings where id = o.listing_id), (select crop_label from public.buy_requests where id = o.request_id), 'Nông sản');
$$;
create or replace function public.deal_kg(p numeric) returns text language sql immutable set search_path = public as $$
  select replace(rtrim(rtrim(trim(to_char(p, 'FM999999990.0')), '0'), '.'), '.', ',') || ' ký';
$$;
create or replace function public.deal_push(p_user uuid, p_title text, p_body text, p_offer uuid) returns void
language sql security definer set search_path = public as $$
  select public.notify(p_user, 'deal', left(p_title, 120), left(p_body, 200), '/cho/don/' || p_offer, null) where p_user is not null;
$$;
revoke all on function public.deal_push(uuid, text, text, uuid), public.deal_label(public.produce_offers), public.deal_other(public.produce_offers, uuid), public.deal_kg(numeric) from public, anon, authenticated;

-- 6. Bấm Gọi / Zalo về một tin bán hoặc tin cần mua. Trả về id lượt gọi nếu nên hỏi "Chốt giá được chưa?", không thì null.
create or replace function public.call_market(p_to uuid, p_listing uuid, p_request uuid, p_channel text) returns bigint
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); p public.profiles; t public.profiles; lb text; cid bigint; buyer public.profiles; own uuid; phone0 text;
begin
  if p_channel not in ('call', 'zalo') or p_to is null or p_to = me then return null; end if;
  if (p_listing is null) = (p_request is null) then return null; end if;
  select * into p from public.profiles where id = me;
  if not found or p.is_banned then return null; end if;
  select * into t from public.profiles where id = p_to;
  if not found then return null; end if;
  if p_listing is not null then select owner_id, crop_label into own, lb from public.produce_listings where id = p_listing and status <> 'hidden';
  else select buyer_id, crop_label into own, lb from public.buy_requests where id = p_request and status <> 'hidden'; end if;
  if own is null or own not in (me, p_to) then return null; end if;
  if (select count(*) from public.contacts where from_id = me and created_at > now() - interval '1 hour') >= 40 then return null; end if;
  -- Gọi lại cùng một tin thì câu hỏi cũ thôi hiện, chỉ hỏi cho lượt mới nhất
  update public.contacts set outcome = 'chua', outcome_at = now()
   where from_id = me and to_id = p_to and outcome is null and listing_id is not distinct from p_listing and request_id is not distinct from p_request;
  insert into public.contacts (from_id, to_id, channel, listing_id, request_id) values (me, p_to, p_channel, p_listing, p_request) returning id into cid;
  phone0 := regexp_replace(coalesce(p.phone, ''), '^\+?84', '0');
  insert into public.notifications (user_id, kind, title, body, url, dedupe)
  values (p_to, 'call', left('📞 ' || coalesce(p.full_name, 'Bà con') || case when p_channel = 'zalo' then ' nhắn Zalo cho bạn' else ' gọi bạn' end, 120),
          left(phone0 || ' · Về ' || lb, 200), '/cuoc-goi', 'goi:' || coalesce(p_listing, p_request) || ':' || me)
  on conflict (user_id, dedupe) do update set title = excluded.title, body = excluded.body, read_at = null, pushed_at = null, created_at = now()
    where notifications.created_at < now() - interval '1 hour';
  -- Chỉ hỏi khi một bên là thương lái và bên kia không phải
  if own = me and p_listing is not null then buyer := t; elsif p_listing is not null then buyer := p; elsif own = me then buyer := p; else buyer := t; end if;
  if buyer.role::text <> 'buyer' then
    update public.contacts set outcome = 'bo', outcome_at = now() where id = cid;
    return null;
  end if;
  return cid;
end $$;

-- Trả lời câu hỏi sau khi gọi: chua (còn gọi lại) | khong (không mua, không bán, không chở)
create or replace function public.answer_call(p_contact bigint, p_outcome text) returns text
language plpgsql security definer set search_path = public as $$
begin
  if p_outcome not in ('chua', 'khong') then return 'bad'; end if;
  update public.contacts set outcome = p_outcome, outcome_at = now() where id = p_contact and from_id = auth.uid() and outcome is distinct from 'chot';
  return case when found then 'ok' else 'none' end;
end $$;

-- 7. Ghi giá đã chốt qua điện thoại. Bên nào ghi cũng được, bên kia bấm "Đúng rồi".
create or replace function public.record_deal(p_listing uuid, p_request uuid, p_other uuid, p_price int, p_qty numeric, p_date date, p_truck text,
                                              p_deposit bigint, p_method text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); own uuid; buyer uuid; farmer uuid; o public.produce_offers; lb text; st text; nm text; again boolean := false;
        today date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
begin
  if not public.is_active_user() then return jsonb_build_object('error', 'banned'); end if;
  if (p_listing is null) = (p_request is null) or p_other is null or p_other = me then return jsonb_build_object('error', 'bad'); end if;
  if p_price is null or p_price not between 100 and 10000000 or p_qty is null or p_qty <= 0 or p_qty > 10000000
     or p_date is null or p_date < today or p_date > today + 365 or p_truck not in ('buyer', 'farmer')
     or (p_deposit is not null and (p_deposit <= 0 or p_deposit > 100000000000 or coalesce(p_method, '') not in ('tien_mat', 'chuyen_khoan'))) then
    return jsonb_build_object('error', 'bad');
  end if;
  if p_listing is not null then
    select owner_id, crop_label, status into own, lb, st from public.produce_listings where id = p_listing;
    farmer := own; buyer := case when own = me then p_other else me end;
  else
    select buyer_id, crop_label, status into own, lb, st from public.buy_requests where id = p_request;
    buyer := own; farmer := case when own = me then p_other else me end;
  end if;
  if own is null or st = 'hidden' or own not in (me, p_other) then return jsonb_build_object('error', 'not_open'); end if;
  if not exists (select 1 from public.profiles where id = buyer and role::text = 'buyer') then return jsonb_build_object('error', 'not_buyer'); end if;
  -- Phải có gọi nhau về tin này thì mới ghi được đơn cho người ta
  if not exists (select 1 from public.contacts c where c.listing_id is not distinct from p_listing and c.request_id is not distinct from p_request
                   and ((c.from_id = me and c.to_id = p_other) or (c.from_id = p_other and c.to_id = me)))
     and not exists (select 1 from public.produce_offers x where x.listing_id is not distinct from p_listing and x.request_id is not distinct from p_request
                   and x.buyer_id = buyer and x.farmer_id = farmer) then
    return jsonb_build_object('error', 'no_call');
  end if;
  if (select count(*) from public.produce_offers where from_id = me and via = 'goi' and created_at > now() - interval '24 hours') >= 60 then
    return jsonb_build_object('error', 'limit');
  end if;

  -- Hai bên đang có đơn dở cho tin này (chưa cân) thì sửa đơn đó, không tạo thêm
  select * into o from public.produce_offers
   where listing_id is not distinct from p_listing and request_id is not distinct from p_request and buyer_id = buyer and farmer_id = farmer
     and status in ('pending', 'accepted') and weigh_state is null
   order by (status = 'accepted') desc, created_at desc limit 1 for update;
  if found then
    again := o.status = 'accepted';
    update public.produce_offers
       set price_per_kg = p_price, quantity_kg = round(p_qty, 1), pickup_date = p_date, truck = p_truck, via = 'goi', status = 'accepted', track_pay = true,
           confirm_by = p_other, decided_at = now(), updated_at = now()
     where id = o.id returning * into o;
  else
    insert into public.produce_offers (listing_id, request_id, from_id, to_id, buyer_id, farmer_id, price_per_kg, quantity_kg, pickup_date, status, via, confirm_by, truck, track_pay, decided_at)
    values (p_listing, p_request, me, p_other, buyer, farmer, p_price, round(p_qty, 1), p_date, 'accepted', 'goi', p_other, p_truck, true, now())
    returning * into o;
  end if;
  if p_deposit is not null then
    delete from public.deal_payments where offer_id = o.id and deposit and confirmed_at is null;
    insert into public.deal_payments (offer_id, amount, method, deposit, paid_on, by_id, confirmed_at)
    values (o.id, p_deposit, p_method, true, today, me, case when me = farmer then now() end);
  end if;
  update public.contacts set outcome = 'chot', outcome_at = now()
   where listing_id is not distinct from p_listing and request_id is not distinct from p_request and coalesce(outcome, '') <> 'chot'
     and ((from_id = me and to_id = p_other) or (from_id = p_other and to_id = me));
  select coalesce(full_name, 'Bà con') into nm from public.profiles where id = me;
  perform public.deal_push(p_other, '🤝 ' || nm || case when again then ' sửa lại giá đã chốt' else ' ghi là đã chốt với bạn' end,
    lb || ' · ' || public.vnd(p_price) || ' một ký · ' || public.deal_kg(p_qty) || '. Đúng thì bấm "Đúng rồi".', o.id);
  return jsonb_build_object('id', o.id);
end $$;

-- "Đúng rồi" / "Không có chuyện này". Đủ số lượng của tin bán thì tin tự chuyển "Đã bán".
create or replace function public.confirm_deal(p_offer uuid, p_ok boolean) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); o public.produce_offers; agreed numeric; nm text;
begin
  select * into o from public.produce_offers where id = p_offer for update;
  if not found or o.confirm_by is distinct from me then return 'not_yours'; end if;
  select coalesce(full_name, 'Bà con') into nm from public.profiles where id = me;
  if p_ok then
    update public.produce_offers set confirm_by = null, updated_at = now() where id = o.id;
    if me = o.farmer_id then update public.deal_payments set confirmed_at = now() where offer_id = o.id and deposit and confirmed_at is null and rejected_at is null; end if;
    if o.listing_id is not null then
      select coalesce(sum(quantity_kg), 0) into agreed from public.produce_offers where listing_id = o.listing_id and status in ('accepted', 'done') and confirm_by is null;
      update public.produce_listings set status = 'sold', updated_at = now() where id = o.listing_id and status = 'open' and agreed >= quantity_kg;
    end if;
    perform public.deal_push(public.deal_other(o, me), '✅ ' || nm || ' bấm đúng rồi', public.deal_label(o) || ' · ' || public.vnd(o.price_per_kg) || ' một ký', o.id);
  else
    if o.status <> 'accepted' or o.weigh_state is not null then return 'not_allowed'; end if;
    update public.produce_offers set status = 'cancelled', confirm_by = null, updated_at = now() where id = o.id;
  end if;
  return 'ok';
end $$;

-- Sửa giá, số lượng, ngày, ai lo xe khi chưa cân. Bên kia phải bấm lại "Đúng rồi".
create or replace function public.edit_deal(p_offer uuid, p_price int, p_qty numeric, p_date date, p_truck text) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); o public.produce_offers; nm text; other uuid;
begin
  if not public.is_active_user() then return 'banned'; end if;
  select * into o from public.produce_offers where id = p_offer for update;
  if not found or me not in (o.buyer_id, coalesce(o.farmer_id, o.buyer_id)) then return 'not_yours'; end if;
  if o.status <> 'accepted' or o.weigh_state is not null then return 'not_allowed'; end if;
  if p_price is null or p_price not between 100 and 10000000 or p_qty is null or p_qty <= 0 or p_qty > 10000000 or p_date is null
     or p_date < (now() at time zone 'Asia/Ho_Chi_Minh')::date - 60 or p_date > (now() at time zone 'Asia/Ho_Chi_Minh')::date + 365 or p_truck not in ('buyer', 'farmer') then return 'bad'; end if;
  other := public.deal_other(o, me);
  update public.produce_offers set price_per_kg = p_price, quantity_kg = round(p_qty, 1), pickup_date = p_date, truck = p_truck, track_pay = true, confirm_by = other, updated_at = now() where id = o.id;
  select coalesce(full_name, 'Bà con') into nm from public.profiles where id = me;
  perform public.deal_push(other, '✏️ ' || nm || ' sửa lại đơn ' || public.deal_label(o),
    public.vnd(p_price) || ' một ký · ' || public.deal_kg(p_qty) || ' · ngày ' || to_char(p_date, 'DD/MM') || '. Đúng thì bấm "Đúng rồi".', o.id);
  return 'ok';
end $$;

-- Thương lái ghi lô mua ngoài app: không có bên kia nên không cần xác nhận.
create or replace function public.record_off_deal(p_name text, p_phone text, p_crop text, p_label text, p_price int, p_qty numeric, p_date date, p_truck text,
                                                  p_deposit bigint, p_method text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); id0 uuid; today date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
begin
  if not public.is_active_user() then return jsonb_build_object('error', 'banned'); end if;
  if not exists (select 1 from public.profiles where id = me and role::text = 'buyer') then return jsonb_build_object('error', 'not_buyer'); end if;
  if char_length(trim(coalesce(p_name, ''))) < 2 or char_length(trim(coalesce(p_label, ''))) < 1 or (p_phone is not null and p_phone !~ '^0[0-9]{9}$')
     or p_price is null or p_price not between 100 and 10000000 or p_qty is null or p_qty <= 0 or p_qty > 10000000
     or p_date is null or p_date < today - 60 or p_date > today + 365 or p_truck not in ('buyer', 'farmer')
     or (p_deposit is not null and (p_deposit <= 0 or p_deposit > 100000000000 or coalesce(p_method, '') not in ('tien_mat', 'chuyen_khoan'))) then
    return jsonb_build_object('error', 'bad');
  end if;
  insert into public.produce_offers (from_id, buyer_id, price_per_kg, quantity_kg, pickup_date, status, via, truck, crop, crop_label, off_name, off_phone, track_pay, decided_at)
  values (me, me, p_price, round(p_qty, 1), p_date, 'accepted', 'ngoai', p_truck, left(p_crop, 40), left(trim(p_label), 60), left(trim(p_name), 60), p_phone, true, now())
  returning id into id0;
  if p_deposit is not null then
    insert into public.deal_payments (offer_id, amount, method, deposit, paid_on, by_id, confirmed_at) values (id0, p_deposit, p_method, true, today, me, now());
  end if;
  return jsonb_build_object('id', id0);
end $$;

-- 8. Cân. p_ops: [{op: add|them|sua|bo, op_id, id, pos, kg, bags, gross, tare, label}], làm lần lượt; gửi lại không ghi trùng.
create or replace function public.weigh_ops(p_offer uuid, p_mode text, p_ops jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); o public.produce_offers; x jsonb; w public.deal_weighs; v_kg numeric; g numeric; tr numeric; k text;
begin
  if not public.is_active_user() then return 'banned'; end if;
  if p_mode not in ('bao', 'nhieu', 'xe') or jsonb_typeof(p_ops) <> 'array' or jsonb_array_length(p_ops) > 500 then return 'bad'; end if;
  select * into o from public.produce_offers where id = p_offer for update;
  if not found or me not in (o.buyer_id, coalesce(o.farmer_id, o.buyer_id)) then return 'not_yours'; end if;
  if o.status <> 'accepted' or coalesce(o.weigh_state, 'dang') <> 'dang' then return 'locked'; end if;
  if (select count(*) from public.deal_weighs where offer_id = o.id) + jsonb_array_length(p_ops) > 5000 then return 'bad'; end if;
  for x in select * from jsonb_array_elements(p_ops) loop
    k := x ->> 'op';
    if k in ('add', 'them') then
      g := round((x ->> 'gross')::numeric, 1); tr := round((x ->> 'tare')::numeric, 1);
      v_kg := case when p_mode = 'xe' then g - tr else round((x ->> 'kg')::numeric, 1) end;
      if v_kg is null or v_kg <= 0 or v_kg > 100000 then return 'bad'; end if;
      insert into public.deal_weighs (id, offer_id, pos, kg, bags, gross_kg, tare_kg, by_id)
      values ((x ->> 'id')::uuid, o.id, (x ->> 'pos')::float8, v_kg, coalesce((x ->> 'bags')::int, 1), g, tr, me)
      on conflict (id) do nothing;
      if k = 'them' then
        insert into public.deal_weigh_log (id, offer_id, weigh_id, label, action, new_kg, by_id)
        values ((x ->> 'op_id')::uuid, o.id, (x ->> 'id')::uuid, (x ->> 'label')::int, 'them', v_kg, me) on conflict (id) do nothing;
      end if;
    elsif k in ('sua', 'bo') then
      if exists (select 1 from public.deal_weigh_log where id = (x ->> 'op_id')::uuid) then continue; end if;
      select * into w from public.deal_weighs where id = (x ->> 'id')::uuid and offer_id = o.id and not removed;
      if not found then continue; end if;
      if k = 'sua' then
        v_kg := round((x ->> 'kg')::numeric, 1);
        if v_kg is null or v_kg <= 0 or v_kg > 100000 then return 'bad'; end if;
        if v_kg = w.kg then continue; end if;
        update public.deal_weighs set kg = v_kg, gross_kg = case when gross_kg is not null then v_kg + tare_kg end where id = w.id;
      else
        update public.deal_weighs set removed = true where id = w.id;
        v_kg := null;
      end if;
      insert into public.deal_weigh_log (id, offer_id, weigh_id, label, action, old_kg, new_kg, by_id)
      values ((x ->> 'op_id')::uuid, o.id, w.id, (x ->> 'label')::int, k, w.kg, v_kg, me);
    else return 'bad';
    end if;
  end loop;
  update public.produce_offers set weigh_state = 'dang', weigh_mode = p_mode, track_pay = true, updated_at = now() where id = o.id;
  return 'ok';
end $$;

-- Cân xong: cộng lại trên máy chủ, tính tiền, gửi bên kia xác nhận.
create or replace function public.finish_weigh(p_offer uuid, p_tare_per int) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); o public.produce_offers; total numeric; bags0 int; d numeric; other uuid; nm text; amt bigint;
begin
  if not public.is_active_user() then return 'banned'; end if;
  if p_tare_per is not null and p_tare_per not between 1 and 1000 then return 'bad'; end if;
  select * into o from public.produce_offers where id = p_offer for update;
  if not found or me not in (o.buyer_id, coalesce(o.farmer_id, o.buyer_id)) then return 'not_yours'; end if;
  if o.status <> 'accepted' or o.weigh_state is distinct from 'dang' then return 'locked'; end if;
  select sum(kg), sum(bags) into total, bags0 from public.deal_weighs where offer_id = o.id and not removed;
  if total is null then return 'empty'; end if;
  d := case when p_tare_per is null or o.weigh_mode = 'xe' then 0 else round(bags0::numeric / p_tare_per, 1) end;
  if d >= total then return 'bad'; end if;
  amt := round((total - d) * o.price_per_kg);
  other := public.deal_other(o, me);
  update public.produce_offers
     set weighed_kg = total, deduct_kg = d, tare_per = case when o.weigh_mode = 'xe' then null else p_tare_per end, final_amount = amt,
         weigh_state = case when other is null then 'xong' else 'cho' end, weigh_confirm_by = other, weigh_note = null, updated_at = now(),
         status = case when other is null then 'done' else status end, done_at = case when other is null then now() else done_at end
   where id = o.id;
  select coalesce(full_name, 'Bà con') into nm from public.profiles where id = me;
  perform public.deal_push(other, '⚖ ' || nm || ' đã cân xong ' || public.deal_label(o),
    public.deal_kg(total - d) || ' · ' || public.vnd(amt) || '. Đúng thì bấm "Đúng rồi".', o.id);
  return 'ok';
end $$;

-- Xác nhận số ký (p_ok false: có lần cân chưa đúng, kèm lời nhắn). Khi bên kia xin sửa: p_ok = đồng ý cho sửa.
create or replace function public.confirm_weigh(p_offer uuid, p_ok boolean, p_note text default null) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); o public.produce_offers; nm text; other uuid; note text := left(nullif(trim(coalesce(p_note, '')), ''), 120);
begin
  select * into o from public.produce_offers where id = p_offer for update;
  if not found or o.weigh_confirm_by is distinct from me then return 'not_yours'; end if;
  other := public.deal_other(o, me);
  select coalesce(full_name, 'Bà con') into nm from public.profiles where id = me;
  if o.weigh_state = 'cho' then
    update public.produce_offers set weigh_state = case when p_ok then 'xong' else 'dang' end, weigh_confirm_by = null, weigh_note = case when p_ok then null else note end, confirm_by = case when p_ok then null else confirm_by end,
           status = case when p_ok then 'done' else status end, done_at = case when p_ok then coalesce(done_at, now()) else done_at end, updated_at = now() where id = o.id;
    perform public.deal_push(other, case when p_ok then '✅ ' || nm || ' xác nhận đúng số ký' else '⚠️ ' || nm || ' báo số ký chưa đúng' end,
      case when p_ok then public.deal_label(o) || ' · ' || public.deal_kg(o.weighed_kg - o.deduct_kg) else coalesce(note, 'Hai bên coi lại bảng cân nhé.') end, o.id);
  elsif o.weigh_state = 'xin_sua' then
    update public.produce_offers set weigh_state = case when p_ok then 'dang' else 'xong' end, status = case when p_ok then 'accepted' else status end, weigh_confirm_by = null, updated_at = now() where id = o.id;
    perform public.deal_push(other, case when p_ok then '✅ ' || nm || ' đồng ý cho sửa số cân' else nm || ' chưa đồng ý sửa số cân' end, public.deal_label(o), o.id);
  else return 'locked';
  end if;
  return 'ok';
end $$;

-- Mở lại bảng cân: đang chờ bên kia thì rút về sửa; hai bên đã xác nhận thì phải xin. Lô ngoài app tự mở.
create or replace function public.reopen_weigh(p_offer uuid) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); o public.produce_offers; nm text; other uuid;
begin
  select * into o from public.produce_offers where id = p_offer for update;
  if not found or me not in (o.buyer_id, coalesce(o.farmer_id, o.buyer_id)) then return 'not_yours'; end if;
  if o.status not in ('accepted', 'done') then return 'not_allowed'; end if;
  other := public.deal_other(o, me);
  if o.weigh_state = 'cho' and o.weigh_confirm_by is distinct from me or (o.weigh_state = 'xong' and other is null) then
    update public.produce_offers set weigh_state = 'dang', weigh_confirm_by = null, status = 'accepted', updated_at = now() where id = o.id;
  elsif o.weigh_state = 'xong' then
    update public.produce_offers set weigh_state = 'xin_sua', weigh_confirm_by = other, updated_at = now() where id = o.id;
    select coalesce(full_name, 'Bà con') into nm from public.profiles where id = me;
    perform public.deal_push(other, '✏️ ' || nm || ' xin sửa lại số cân', public.deal_label(o) || '. Bạn đồng ý thì mới sửa được.', o.id);
  else return 'not_allowed';
  end if;
  return 'ok';
end $$;

-- 9. Trả tiền. Bên bán tự ghi đã nhận thì xong ngay; bên mua ghi thì bên bán phải xác nhận.
create or replace function public.add_payment(p_offer uuid, p_amount bigint, p_method text, p_date date, p_photos text[]) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); o public.produce_offers; nm text; ok boolean;
begin
  if not public.is_active_user() then return 'banned'; end if;
  select * into o from public.produce_offers where id = p_offer for update;
  if not found or me not in (o.buyer_id, coalesce(o.farmer_id, o.buyer_id)) then return 'not_yours'; end if;
  if o.status not in ('accepted', 'done') then return 'not_allowed'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > 100000000000 or coalesce(p_method, '') not in ('tien_mat', 'chuyen_khoan')
     or p_date is null or p_date > (now() at time zone 'Asia/Ho_Chi_Minh')::date or cardinality(coalesce(p_photos, '{}')) > 4
     or exists (select 1 from unnest(coalesce(p_photos, '{}')) f where f not like o.id::text || '/%') then return 'bad'; end if;
  if (select count(*) from public.deal_payments where offer_id = o.id) >= 60 then return 'limit'; end if;
  ok := o.farmer_id is null or me = o.farmer_id;
  insert into public.deal_payments (offer_id, amount, method, paid_on, photos, by_id, confirmed_at)
  values (o.id, p_amount, p_method, p_date, coalesce(p_photos, '{}'), me, case when ok then now() end);
  update public.produce_offers set track_pay = true, updated_at = now() where id = o.id;
  select coalesce(full_name, 'Bà con') into nm from public.profiles where id = me;
  perform public.deal_push(public.deal_other(o, me), case when ok then '💵 ' || nm || ' ghi đã nhận tiền' else '💵 ' || nm || ' ghi là đã trả tiền' end,
    public.vnd(p_amount) || ' · ' || public.deal_label(o) || case when ok then '' else '. Nhận đủ thì bấm xác nhận.' end, o.id);
  return 'ok';
end $$;

-- Người nhận: đã nhận (p_amount khác thì ghi số thật) hoặc chưa nhận được.
create or replace function public.confirm_payment(p_payment uuid, p_ok boolean, p_amount bigint default null) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); d public.deal_payments; o public.produce_offers; nm text; got bigint;
begin
  select * into d from public.deal_payments where id = p_payment for update;
  if not found then return 'not_yours'; end if;
  select * into o from public.produce_offers where id = d.offer_id;
  if o.farmer_id is distinct from me then return 'not_yours'; end if;
  if d.confirmed_at is not null then return 'done'; end if;
  got := coalesce(p_amount, d.amount);
  if got <= 0 or got > 100000000000 then return 'bad'; end if;
  if p_ok then
    update public.deal_payments set confirmed_at = now(), rejected_at = null, amount = got, claimed_amount = case when got <> d.amount then d.amount end where id = d.id;
  else
    update public.deal_payments set rejected_at = now() where id = d.id;
  end if;
  select coalesce(full_name, 'Bà con') into nm from public.profiles where id = me;
  perform public.deal_push(o.buyer_id, case when p_ok then '✅ ' || nm || ' đã nhận ' || public.vnd(got) else '⚠️ ' || nm || ' báo chưa nhận được tiền' end,
    public.deal_label(o) || case when p_ok then '' else ' · ' || public.vnd(d.amount) || '. Hai bên gọi nhau coi lại nhé.' end, o.id);
  return 'ok';
end $$;

-- Ghi nhầm mà bên kia chưa xác nhận thì bỏ được
create or replace function public.cancel_payment(p_payment uuid) returns text
language plpgsql security definer set search_path = public as $$
begin
  delete from public.deal_payments d using public.produce_offers o
   where d.id = p_payment and o.id = d.offer_id and d.by_id = auth.uid() and (d.confirmed_at is null or o.farmer_id is null);
  return case when found then 'ok' else 'not_allowed' end;
end $$;

create or replace function public.set_pay_due(p_offer uuid, p_date date) returns text
language plpgsql security definer set search_path = public as $$
begin
  if p_date is not null and p_date > (now() at time zone 'Asia/Ho_Chi_Minh')::date + 730 then return 'bad'; end if;
  update public.produce_offers set pay_due = p_date, updated_at = now() where id = p_offer and auth.uid() in (buyer_id, farmer_id) and status in ('accepted', 'done');
  return case when found then 'ok' else 'not_yours' end;
end $$;

-- 10. Thông báo cũ của đơn: đơn ghi qua điện thoại và lô ngoài app có lời báo riêng ở trên.
create or replace function public.offers_notify() returns trigger
language plpgsql security definer set search_path = public as $$
declare fname text; tname text; what text; link_to text; link_from text := '/cho/don/' || new.id;
begin
  if new.farmer_id is null then return null; end if;
  select coalesce(full_name, 'Bà con') into fname from public.profiles where id = new.from_id;
  select coalesce(full_name, 'Bà con') into tname from public.profiles where id = new.to_id;
  if new.listing_id is not null then
    select public.listing_brief(l) into what from public.produce_listings l where l.id = new.listing_id;
    link_to := '/cho/' || new.listing_id;          -- chủ tin xem các đề nghị ở trang tin
  else
    select public.request_brief(r) into what from public.buy_requests r where r.id = new.request_id;
    link_to := '/cho/can-mua/' || new.request_id;
  end if;
  what := what || ' · ' || public.vnd(new.price_per_kg) || '/kg';

  if new.status = 'pending' and (tg_op = 'INSERT' or old.status <> 'pending') then
    perform public.notify(new.to_id, 'offer_new',
      case when new.from_id = new.buyer_id then '💰 ' || fname || ' muốn mua hàng của bạn' else '🧺 ' || fname || ' có hàng cho bạn' end,
      what || ' · Chạm để đồng ý hoặc từ chối', link_to, null);
  elsif tg_op = 'UPDATE' and new.status = 'pending' and old.status = 'pending'
        and (new.price_per_kg, new.quantity_kg, new.pickup_date) is distinct from (old.price_per_kg, old.quantity_kg, old.pickup_date) then
    perform public.notify(new.to_id, 'offer_new', '✏️ ' || fname || ' đổi đề nghị', what, link_to, null);
  elsif tg_op = 'UPDATE' and new.status = 'accepted' and old.status = 'pending' and new.via = 'app' then
    perform public.notify(new.from_id, 'offer_accepted', '🤝 ' || tname || ' đã đồng ý!',
      what || ' · Gọi hẹn ngày giao hàng nhé', link_from, null);
  elsif tg_op = 'UPDATE' and new.status = 'declined' and old.status = 'pending' then
    perform public.notify(new.from_id, 'offer_declined', tname || ' chưa đồng ý', what || ' · Bạn thử giá khác hoặc tìm tin khác nhé', '/cho/cua-toi', null);
  elsif tg_op = 'UPDATE' and new.status = 'cancelled' and old.status = 'accepted' then
    perform public.notify(case when auth.uid() = new.buyer_id then new.farmer_id else new.buyer_id end,
      'offer_cancelled', '⚠️ Đơn đã chốt bị huỷ', what, link_from, null);
  elsif tg_op = 'UPDATE' and new.status = 'done' and old.status = 'accepted' and new.weigh_state is null then
    perform public.notify(case when auth.uid() = new.buyer_id then new.farmer_id else new.buyer_id end,
      'offer_done', '⭐ Giao nhận xong, chấm sao giúp bà con', what, link_from, null);
  end if;
  return null;
end $$;

-- Đồng ý / không đồng ý giá gửi trên app: như cũ, chỉ không cộng đơn mà bên kia chưa xác nhận.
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
     where listing_id = o.listing_id and status in ('accepted', 'done') and confirm_by is null;
    update public.produce_listings set status = 'sold', updated_at = now()
     where id = o.listing_id and status = 'open' and agreed >= quantity_kg;
  end if;
  return 'ok';
end $$;

-- Huỷ đơn: đang cân hoặc đã cân, đã trả tiền thì không huỷ được nữa. Lô ngoài app thì thương lái tự bỏ.
create or replace function public.cancel_offer(p_offer uuid)
returns text language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); o public.produce_offers;
begin
  select * into o from public.produce_offers where id = p_offer for update;
  if not found or me not in (o.buyer_id, coalesce(o.farmer_id, o.buyer_id)) then return 'not_yours'; end if;
  if o.status = 'pending' and o.from_id = me then
    update public.produce_offers set status = 'withdrawn', updated_at = now() where id = p_offer;
  elsif o.status = 'accepted' then
    if o.farmer_id is not null and (o.weigh_state is not null or exists (select 1 from public.deal_payments where offer_id = o.id and confirmed_at is not null)) then return 'not_allowed'; end if;
    update public.produce_offers set status = 'cancelled', confirm_by = null, updated_at = now() where id = p_offer;
    -- Tin bán đã tự chuyển "Đã bán" thì mở lại
    update public.produce_listings l set status = 'open', updated_at = now()
     where l.id = o.listing_id and l.status = 'sold'
       and (select coalesce(sum(quantity_kg), 0) from public.produce_offers where listing_id = l.id and status in ('accepted', 'done') and confirm_by is null) < l.quantity_kg;
  else
    return 'not_allowed';
  end if;
  return 'ok';
end $$;

-- Giao nhận xong. Đã bắt đầu cân thì phải cân xong, bên kia xác nhận rồi mới đóng đơn.
create or replace function public.complete_offer(p_offer uuid)
returns text language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); o public.produce_offers;
begin
  select * into o from public.produce_offers where id = p_offer for update;
  if not found or me not in (o.buyer_id, coalesce(o.farmer_id, o.buyer_id)) then return 'not_yours'; end if;
  if o.status <> 'accepted' then return 'not_accepted'; end if;
  if o.confirm_by is not null then return 'not_confirmed'; end if;
  if o.weigh_state is not null then return 'not_weighed'; end if;
  update public.produce_offers set status = 'done', done_at = now(), track_pay = true, updated_at = now() where id = p_offer;
  return 'ok';
end $$;

-- Đơn chưa được bên kia xác nhận và lô tự ghi ngoài app không tính vào giá tham khảo của chợ.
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
     where o.status in ('accepted', 'done') and o.farmer_id is not null and o.confirm_by is null and coalesce(o.decided_at, o.created_at) >= since.t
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
   where o.status in ('accepted', 'done') and o.farmer_id is not null and o.confirm_by is null and coalesce(o.decided_at, o.created_at) >= p_since
     and public.price_near(p_lat, p_lng, p_km, p_district, coalesce(l.lat, q.lat), coalesce(l.lng, q.lng), coalesce(l.district, q.district))
  union all
  select l.crop, 'chao', l.price_per_kg, l.created_at, l.owner_id, l.variety, l.commune
    from public.produce_listings l
   where l.price_per_kg is not null and l.status in ('open', 'sold', 'expired') and l.created_at >= p_since
     and public.price_near(p_lat, p_lng, p_km, p_district, l.lat, l.lng, l.district);
$$;

-- 11. Người có xe. Bấm gọi thì chủ hàng nhận tên, số, loại xe; gọi xong ghi giá chở; chủ hàng bấm "Đúng rồi" là tin đóng.
alter table public.haul_trips add column pay_later boolean not null default false;
alter table public.haul_bids
  add column claimed_at timestamptz, -- người có xe ghi "Nhận rồi", chờ chủ hàng bấm đúng
  add column pay_later boolean not null default false, -- chủ hàng hẹn trả sau
  add column trip_date date,
  add column trip_time text check (trip_time is null or char_length(trip_time) <= 40);

create or replace function public.call_trip(p_trip uuid, p_channel text) returns bigint
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); p public.profiles; t public.haul_trips; cid bigint;
begin
  if p_channel not in ('call', 'zalo') then return null; end if;
  select * into p from public.profiles where id = me;
  if not found or p.is_banned then return null; end if;
  select * into t from public.haul_trips where id = p_trip and status <> 'hidden';
  if not found or t.owner_id = me then return null; end if;
  if (select count(*) from public.contacts where from_id = me and created_at > now() - interval '1 hour') >= 40 then return null; end if;
  update public.contacts set outcome = 'chua', outcome_at = now() where from_id = me and trip_id = t.id and outcome is null;
  insert into public.contacts (from_id, to_id, channel, trip_id) values (me, t.owner_id, p_channel, t.id) returning id into cid;
  if t.status <> 'open' or t.trip_date < (now() at time zone 'Asia/Ho_Chi_Minh')::date or not p.haul_on then
    update public.contacts set outcome = 'bo', outcome_at = now() where id = cid;
    return null;
  end if;
  insert into public.haul_bids (trip_id, driver_id) values (t.id, me)
  on conflict (trip_id, driver_id) do update set status = 'pending' where haul_bids.status in ('withdrawn', 'declined');
  insert into public.notifications (user_id, kind, title, body, url, dedupe)
  values (t.owner_id, 'haul_bid', left('📞 ' || coalesce(p.full_name, 'Người có xe') || case when p_channel = 'zalo' then ' nhắn Zalo cho bạn' else ' gọi bạn' end, 120),
          left(regexp_replace(coalesce(p.phone, ''), '^\+?84', '0') || ' · ' || public.haul_vehicle_label(p.haul_vehicle) || ' · Hỏi chở ' || t.goods, 200),
          '/xe-cho/' || t.id, 'hb:' || t.id || ':' || me)
  on conflict (user_id, dedupe) do update set title = excluded.title, body = excluded.body, read_at = null, pushed_at = null, created_at = now()
    where notifications.created_at < now() - interval '1 hour';
  return cid;
end $$;

create or replace function public.claim_trip(p_trip uuid, p_price bigint, p_date date, p_time text, p_later boolean) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); t public.haul_trips; nm text; today date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
begin
  if not public.is_active_user() then return 'banned'; end if;
  select * into t from public.haul_trips where id = p_trip for update;
  if not found or t.status <> 'open' then return 'not_open'; end if;
  if p_price is null or p_price not between 1000 and 1000000000 or p_date is null or p_date < today or p_date > today + 90 then return 'bad'; end if;
  update public.haul_bids set price = p_price, pay_later = coalesce(p_later, false), trip_date = p_date, trip_time = left(nullif(trim(coalesce(p_time, '')), ''), 40), claimed_at = now(), status = 'pending'
   where trip_id = t.id and driver_id = me and status in ('pending', 'withdrawn');
  if not found then return 'no_call'; end if;
  update public.contacts set outcome = 'chot', outcome_at = now() where from_id = me and trip_id = t.id and outcome is distinct from 'chot';
  select coalesce(full_name, 'Người có xe') into nm from public.profiles where id = me;
  insert into public.notifications (user_id, kind, title, body, url, dedupe)
  values (t.owner_id, 'haul_bid', left('🚚 ' || nm || ' ghi là đã nhận chở', 120),
          left(t.goods || ' · ' || public.vnd(p_price) || ' · ngày ' || to_char(p_date, 'DD/MM') || '. Đúng thì bấm "Đúng rồi".', 200), '/xe-cho/' || t.id, 'hk:' || t.id || ':' || me)
  on conflict (user_id, dedupe) do update set title = excluded.title, body = excluded.body, read_at = null, pushed_at = null, created_at = now();
  return 'ok';
end $$;

-- Chủ hàng báo chưa đúng: người có xe gọi lại rồi ghi lại.
create or replace function public.reject_trip_claim(p_bid uuid) returns text
language plpgsql security definer set search_path = public as $$
declare b public.haul_bids; t public.haul_trips;
begin
  select * into b from public.haul_bids where id = p_bid;
  if not found then return 'not_yours'; end if;
  select * into t from public.haul_trips where id = b.trip_id and owner_id = auth.uid() and status = 'open';
  if not found or b.claimed_at is null then return 'not_yours'; end if;
  update public.haul_bids set claimed_at = null where id = b.id;
  update public.contacts set outcome = 'chua', outcome_at = now() where from_id = b.driver_id and trip_id = t.id and outcome = 'chot';
  perform public.notify(b.driver_id, 'haul_bid', '⚠️ Chủ hàng báo giá chở chưa đúng', left(t.goods || ' · Bạn gọi lại rồi ghi lại nhé.', 200), '/xe-cho/' || t.id, null);
  return 'ok';
end $$;

-- Chọn xe / bấm "Đúng rồi": lấy luôn ngày giờ hai bên đã hẹn.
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
  update public.haul_trips set status = 'booked', pay_later = b.pay_later, driver_id = b.driver_id, agreed_price = coalesce(b.price, t.price_offer),
         trip_date = coalesce(b.trip_date, t.trip_date), trip_time = coalesce(b.trip_time, t.trip_time) where id = t.id;
  update public.haul_bids set status = case when id = b.id then 'chosen' else 'declined' end where trip_id = t.id and status = 'pending';
  select coalesce(full_name, 'Chủ hàng') into oname from public.profiles where id = t.owner_id;
  perform public.notify(b.driver_id, 'haul_chosen', case when b.claimed_at is not null then '✅ ' || oname || ' bấm đúng rồi' else '🎉 ' || oname || ' hẹn xe của bạn' end,
                        left(t.goods || ' · ' || to_char(coalesce(b.trip_date, t.trip_date), 'DD/MM') || ' · ' || t.from_place, 200), '/xe-cho/' || t.id, null);
  insert into public.notifications (user_id, kind, title, body, url, dedupe)
  select x.driver_id, 'haul_taken', left('Chuyến ' || t.goods || ' đã có xe', 120), 'Cảm ơn bạn đã nhận lời. Lần sau nhé!',
         '/xe-cho/' || t.id, 'hx:' || t.id
    from public.haul_bids x where x.trip_id = t.id and x.status = 'declined'
  on conflict (user_id, dedupe) do nothing;
  return 'ok';
end $$;

-- Giao xong: chủ hàng hoặc người có xe bấm. Tiền chở tự vào phần chi của chủ hàng.
create or replace function public.finish_haul_trip(p_trip uuid) returns text
language plpgsql security definer set search_path = public as $$
declare t public.haul_trips; me uuid := auth.uid(); r text; ck text;
begin
  select * into t from public.haul_trips where id = p_trip and me in (owner_id, driver_id) for update;
  if not found then return 'not_yours'; end if;
  if t.status <> 'booked' then return 'not_booked'; end if;
  update public.haul_trips set status = 'done', done_at = now() where id = t.id;
  update public.profiles set haul_trip_count = haul_trip_count + 1 where id = t.driver_id;
  select role::text into r from public.profiles where id = t.owner_id;
  if t.agreed_price is not null and r in ('farmer', 'buyer') then
    if r = 'farmer' then select case when crop = 'khac' then left('x:' || crop_label, 60) else crop end into ck from public.produce_listings where id = t.listing_id; end if;
    insert into public.money_entries (owner_id, dir, kind, amount, note, spent_on, crop)
    values (t.owner_id, 'chi', 'xe_cho', t.agreed_price, left('Chở ' || t.goods, 120), (now() at time zone 'Asia/Ho_Chi_Minh')::date, ck);
  end if;
  perform public.notify(case when me = t.owner_id then t.driver_id else t.owner_id end, 'haul_done', left('✅ Chuyến ' || t.goods || ' đã xong', 120),
                        case when me = t.owner_id then 'Chạm để ghi tiền và chấm sao cho chủ hàng' else 'Chạm để chấm sao cho người chở' end, '/xe-cho/' || t.id, null);
  return 'ok';
end $$;

-- Sổ riêng của người có xe cho từng chuyến trên app: tiền xăng, người phụ, đã nhận tiền chưa. Chủ hàng không thấy.
create table public.haul_books (
  trip_id uuid not null references public.haul_trips (id) on delete cascade,
  driver_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  fuel bigint not null default 0 check (fuel between 0 and 1000000000),
  helper bigint not null default 0 check (helper between 0 and 1000000000),
  paid_at timestamptz,
  primary key (trip_id, driver_id)
);
-- Chuyến nhận ngoài app, tự ghi
create table public.own_trips (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  trip_date date not null,
  trip_time text check (trip_time is null or char_length(trip_time) <= 40),
  goods text not null check (char_length(goods) between 2 and 80),
  who text check (who is null or char_length(who) <= 60),
  phone text check (phone is null or phone ~ '^0[0-9]{9}$'),
  from_place text check (from_place is null or char_length(from_place) <= 120),
  to_place text check (to_place is null or char_length(to_place) <= 120),
  amount bigint check (amount is null or (amount > 0 and amount <= 1000000000)),
  fuel bigint not null default 0 check (fuel between 0 and 1000000000),
  helper bigint not null default 0 check (helper between 0 and 1000000000),
  done_at timestamptz,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);
create index own_trips_owner_idx on public.own_trips (owner_id, trip_date);
create index own_trips_date_idx on public.own_trips (trip_date);
alter table public.haul_books enable row level security;
alter table public.own_trips enable row level security;
create policy "haul books: của mình" on public.haul_books for all to authenticated using (driver_id = (select auth.uid()))
  with check (driver_id = (select auth.uid()) and exists (select 1 from public.haul_trips t where t.id = trip_id and t.driver_id = (select auth.uid())));
create policy "own trips: của mình" on public.own_trips for all to authenticated using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()) and public.is_active_user());

revoke all on function public.call_market(uuid, uuid, uuid, text), public.answer_call(bigint, text), public.record_deal(uuid, uuid, uuid, int, numeric, date, text, bigint, text),
  public.confirm_deal(uuid, boolean), public.edit_deal(uuid, int, numeric, date, text), public.record_off_deal(text, text, text, text, int, numeric, date, text, bigint, text),
  public.weigh_ops(uuid, text, jsonb), public.finish_weigh(uuid, int), public.confirm_weigh(uuid, boolean, text), public.reopen_weigh(uuid),
  public.add_payment(uuid, bigint, text, date, text[]), public.confirm_payment(uuid, boolean, bigint), public.cancel_payment(uuid), public.set_pay_due(uuid, date),
  public.call_trip(uuid, text), public.claim_trip(uuid, bigint, date, text, boolean), public.reject_trip_claim(uuid) from public, anon;
grant execute on function public.call_market(uuid, uuid, uuid, text), public.answer_call(bigint, text), public.record_deal(uuid, uuid, uuid, int, numeric, date, text, bigint, text),
  public.confirm_deal(uuid, boolean), public.edit_deal(uuid, int, numeric, date, text), public.record_off_deal(text, text, text, text, int, numeric, date, text, bigint, text),
  public.weigh_ops(uuid, text, jsonb), public.finish_weigh(uuid, int), public.confirm_weigh(uuid, boolean, text), public.reopen_weigh(uuid),
  public.add_payment(uuid, bigint, text, date, text[]), public.confirm_payment(uuid, boolean, bigint), public.cancel_payment(uuid), public.set_pay_due(uuid, date),
  public.call_trip(uuid, text), public.claim_trip(uuid, bigint, date, text, boolean), public.reject_trip_claim(uuid) to authenticated;
