-- Nơi thu mua (chợ đầu mối, siêu thị, bách hoá, vựa lớn): bảng giá đang mua, bà con chào hàng kèm thửa ruộng và hình,
-- bên mua hẹn coi hàng, kiểm rồi chốt giá; xong đơn hai bên đánh giá nhau.

-- 1. Bảng giá thu mua là các tin cần mua. Nhớ ngày ghi giá để bà con biết giá mới hay cũ.
alter table public.buy_requests add column price_at timestamptz not null default now();
update public.buy_requests set price_at = created_at;
create or replace function public.buy_price_at() returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' or (new.price_min, new.price_max) is distinct from (old.price_min, old.price_max) or new.price_at > now() then new.price_at := now(); end if;
  return new;
end $$;
create trigger buy_price_at before insert or update on public.buy_requests for each row execute function public.buy_price_at();

-- 2. Chào hàng: lô lấy từ thửa nào, hình lô hàng, và kết quả kiểm hàng
alter table public.produce_offers
  add column plot_id uuid references public.plots (id) on delete set null,
  add column photos text[] not null default '{}' check (cardinality(photos) <= 3),
  add column check_state text check (check_state is null or check_state in ('hen', 'dat', 'khong')), -- hen: hẹn coi hàng · dat: coi rồi, mua · khong: coi rồi, không nhận
  add column check_on date,
  add column check_at_farm boolean,
  add column check_miss text[] not null default '{}' check (cardinality(check_miss) <= 10), -- yêu cầu nào chưa đạt
  add column check_note text check (check_note is null or char_length(check_note) <= 300),
  add column checked_at timestamptz,
  add column ask_price integer, -- giá chủ ruộng chào lúc đầu, để so với giá chốt sau khi kiểm
  add column ask_kg numeric(12,1);
create index produce_offers_plot_idx on public.produce_offers (plot_id) where plot_id is not null;

create or replace function public.send_offer(p_request uuid, p_price int, p_qty numeric, p_ready date, p_terms text, p_plot uuid, p_photos text[]) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); res text;
begin
  if p_plot is not null and not exists (select 1 from public.plots where id = p_plot and owner_id = me) then return 'bad'; end if;
  if cardinality(coalesce(p_photos, '{}')) > 3 or exists (select 1 from unnest(coalesce(p_photos, '{}')) x where x is null or split_part(x, '/', 1) <> me::text or char_length(x) > 200) then return 'bad'; end if;
  -- Bên mua kiểm hàng rồi thì hai bên nói chuyện trên đơn, không gửi đè
  res := public.offer_to_request(p_request, p_price, p_qty, p_ready, p_terms);
  if res <> 'ok' then return res; end if;
  update public.produce_offers set plot_id = p_plot, photos = coalesce(p_photos, '{}')
   where from_id = me and request_id = p_request and status = 'pending';
  return 'ok';
end $$;

-- Bên mua: hẹn coi hàng, coi rồi thì chốt giá hoặc nói rõ vì sao không nhận
create or replace function public.check_offer(p_offer uuid, p_act text, p_on date, p_at_farm boolean, p_miss text[], p_note text,
                                              p_price int, p_qty numeric, p_date date, p_truck text) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); o public.produce_offers; nm text; today date := (now() at time zone 'Asia/Ho_Chi_Minh')::date; same boolean;
        note text := left(nullif(trim(p_note), ''), 300); miss text[] := coalesce(p_miss, '{}');
begin
  if not public.is_active_user() then return 'banned'; end if;
  select * into o from public.produce_offers where id = p_offer for update;
  if not found or o.buyer_id <> me or o.to_id <> me or o.request_id is null then return 'not_yours'; end if;
  if o.status <> 'pending' then return 'not_pending'; end if;
  -- Chỉ nhận đúng những yêu cầu đã ghi trên bảng giá
  if not miss <@ (select quality_req from public.buy_requests where id = o.request_id) then return 'bad'; end if;
  select coalesce(full_name, 'Người mua') into nm from public.profiles where id = me;
  if p_act = 'hen' then
    if p_on is null or p_on < today or p_on > today + 60 or p_at_farm is null then return 'bad'; end if;
    update public.produce_offers set check_state = 'hen', check_on = p_on, check_at_farm = p_at_farm, check_note = note, updated_at = now() where id = o.id;
    perform public.notify(o.farmer_id, 'deal', left('📅 ' || nm || ' hẹn coi hàng ngày ' || to_char(p_on, 'DD/MM'), 120),
      left(public.deal_label(o) || case when p_at_farm then ' · Bên mua tới ruộng' else ' · Bạn đem mẫu tới' end || coalesce(' · ' || note, ''), 200), '/cho/chao/' || o.id, null);
  elsif p_act = 'khong' then
    if note is null and cardinality(miss) = 0 then return 'no_reason'; end if;
    update public.produce_offers set check_state = 'khong', check_miss = miss, check_note = note, checked_at = now(),
           status = 'declined', decided_at = now(), updated_at = now() where id = o.id;
  elsif p_act = 'dat' then
    if p_price is null or p_price not between 100 and 10000000 or p_qty is null or p_qty <= 0 or p_qty > 10000000
       or p_date is null or p_date < today or p_date > today + 365 or p_truck is null or p_truck not in ('buyer', 'farmer') then return 'bad'; end if;
    same := p_price = o.price_per_kg and round(p_qty, 1) = o.quantity_kg and p_date = o.pickup_date;
    -- Khác với lúc chào thì chủ ruộng phải bấm đồng ý mới tính là chốt
    update public.produce_offers
       set check_state = 'dat', check_miss = miss, check_note = note, checked_at = now(), ask_price = o.price_per_kg, ask_kg = o.quantity_kg,
           price_per_kg = p_price, quantity_kg = round(p_qty, 1), pickup_date = p_date, truck = p_truck, track_pay = true,
           via = case when same then via else 'goi' end, confirm_by = case when same then null else o.farmer_id end,
           status = 'accepted', decided_at = now(), updated_at = now()
     where id = o.id returning * into o;
    if not same then
      perform public.deal_push(o.farmer_id, '🧺 ' || nm || ' coi hàng rồi, trả ' || public.vnd(p_price) || ' một ký',
        public.deal_label(o) || ' · ' || public.deal_kg(p_qty) || '. Chạm để đồng ý bán hay không.', o.id);
    end if;
  else
    return 'bad';
  end if;
  return 'ok';
end $$;

-- Hai bên coi giống và lịch sử trồng của thửa gắn với lô hàng đang chào
create or replace function public.offer_plot(p_offer uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'variety', pl.variety->>'name', 'seed_from', pl.seed_from, 'seed_times', pl.seed_times, 'seed_kg', pl.seed_kg, 'seed_photos', pl.seed_photos,
    'start_date', pl.start_date, 'harvest_date', pl.harvest_date, 'expected_kg', pl.expected_kg,
    'logs', coalesce((select jsonb_agg(jsonb_build_object('kind', i.kind, 'item', i.item, 'item_label', i.item_label, 'pest_key', i.pest_key,
                                                         'qty', i.qty, 'unit', i.unit, 'phi_days', i.phi_days, 'used_on', i.used_on) order by i.used_on, i.created_at)
                        from public.plot_inputs i where i.plot_id = pl.id and i.public and i.used_on >= pl.start_date - 10), '[]'::jsonb),
    'photos', coalesce((select jsonb_agg(jsonb_build_object('path', f.path, 'note', f.note, 'taken_on', f.taken_on) order by f.taken_on, f.created_at)
                          from public.plot_photos f where f.plot_id = pl.id and f.public and f.taken_on >= pl.start_date - 10), '[]'::jsonb))
    from public.produce_offers o join public.plots pl on pl.id = o.plot_id and pl.owner_id = o.farmer_id
   where o.id = p_offer and auth.uid() in (o.buyer_id, o.farmer_id);
$$;

-- 3. Đánh giá: ngoài số sao, chọn sẵn vài điều. Chỉ tính đơn mua bán đã xong.
alter table public.ratings add column tags text[] not null default '{}'
  check (cardinality(tags) <= 6 and tags <@ array['dung_gia','tra_tien_dung_hen','can_dung','toi_dung_hen','hang_dung_loi','du_ky','giao_dung_hen','ghi_chep_ro','ep_gia','tra_cham','hang_khac_loi','thieu_ky']::text[]);

-- Đã mua bán xong bao nhiêu đơn, với bao nhiêu người (công khai, không kèm giá hay tên)
create or replace function public.trade_stats(p_ids uuid[]) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(id, jsonb_build_object('deals', n, 'people', m)), '{}'::jsonb)
    from (select x.id, count(*) as n, count(distinct x.other) as m
            from (select o.buyer_id as id, o.farmer_id as other from public.produce_offers o where o.status = 'done' and o.farmer_id is not null and o.buyer_id = any (p_ids[1:300])
                  union all
                  select o.farmer_id, o.buyer_id from public.produce_offers o where o.status = 'done' and o.farmer_id = any (p_ids[1:300])) x
           where auth.uid() is not null group by x.id) s;
$$;

revoke all on function public.send_offer(uuid, int, numeric, date, text, uuid, text[]), public.check_offer(uuid, text, date, boolean, text[], text, int, numeric, date, text),
  public.offer_plot(uuid), public.trade_stats(uuid[]), public.buy_price_at() from public, anon;
grant execute on function public.send_offer(uuid, int, numeric, date, text, uuid, text[]), public.check_offer(uuid, text, date, boolean, text[], text, int, numeric, date, text),
  public.offer_plot(uuid), public.trade_stats(uuid[]) to authenticated;

-- 4. Lời báo: chào hàng mở trang của lô hàng đó; không nhận thì nói rõ vì sao
CREATE OR REPLACE FUNCTION public.offers_notify()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare fname text; tname text; what text; link_to text; link_from text := '/cho/don/' || new.id;
begin
  if new.farmer_id is null then return null; end if;
  select coalesce(full_name, 'Bà con') into fname from public.profiles where id = new.from_id;
  select coalesce(full_name, 'Bà con') into tname from public.profiles where id = new.to_id;
  if new.listing_id is not null then
    select public.listing_brief(l) into what from public.produce_listings l where l.id = new.listing_id;
    link_to := '/cho/' || new.listing_id;          -- chủ tin xem các đề nghị ở trang tin
  else
    what := public.deal_label(new);
    link_to := '/cho/chao/' || new.id;
  end if;
  what := what || ' · ' || public.vnd(new.price_per_kg) || '/kg';

  if new.status = 'pending' and (tg_op = 'INSERT' or old.status <> 'pending') then
    perform public.notify(new.to_id, 'offer_new',
      case when new.from_id = new.buyer_id then '💰 ' || fname || ' muốn mua hàng của bạn' else '🧺 ' || fname || ' chào hàng' end,
      what || ' · ' || public.deal_kg(new.quantity_kg) || case when new.request_id is null then ' · Chạm để đồng ý hoặc từ chối' else ' · Chạm để coi giống, lịch sử trồng' end, link_to, null);
  elsif tg_op = 'UPDATE' and new.status = 'pending' and old.status = 'pending'
        and (new.price_per_kg, new.quantity_kg, new.pickup_date) is distinct from (old.price_per_kg, old.quantity_kg, old.pickup_date) then
    perform public.notify(new.to_id, 'offer_new', '✏️ ' || fname || ' đổi đề nghị', what, link_to, null);
  elsif tg_op = 'UPDATE' and new.status = 'accepted' and old.status = 'pending' and new.via = 'app' then
    perform public.notify(new.from_id, 'offer_accepted', '🤝 ' || tname || ' đã đồng ý!',
      what || ' · Gọi hẹn ngày giao hàng nhé', link_from, null);
  elsif tg_op = 'UPDATE' and new.status = 'declined' and old.status = 'pending' then
    perform public.notify(new.from_id, 'offer_declined', tname || case when new.check_state = 'khong' then ' không nhận hàng' else ' chưa đồng ý' end,
      left(case when new.check_note is not null and new.check_state = 'khong' then 'Lý do: ' || new.check_note || ' · ' || what else what || ' · Chạm để xem' end, 200),
      case when new.request_id is null then '/cho/cua-toi' else link_to end, null);
  elsif tg_op = 'UPDATE' and new.status = 'cancelled' and old.status = 'accepted' then
    perform public.notify(case when auth.uid() = new.buyer_id then new.farmer_id else new.buyer_id end,
      'offer_cancelled', '⚠️ Đơn đã chốt bị huỷ', what, link_from, null);
  elsif tg_op = 'UPDATE' and new.status = 'done' and old.status = 'accepted' and new.weigh_state is null then
    perform public.notify(case when auth.uid() = new.buyer_id then new.farmer_id else new.buyer_id end,
      'offer_done', '⭐ Giao nhận xong, chấm sao giúp bà con', what, link_from, null);
  end if;
  return null;
end $function$
;
