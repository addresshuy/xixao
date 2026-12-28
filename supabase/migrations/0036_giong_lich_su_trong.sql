-- Giống và lịch sử trồng cho người mua xem: giống lấy ở đâu, trồng lại vụ thứ mấy, bao nhiêu ký, hình giống; hình ruộng theo ngày.
-- Chủ ruộng tự khai. Thửa giữ bản gốc, tin bán giữ bản lúc đăng.
alter table public.plots
  add column seed_from text check (seed_from is null or char_length(seed_from) <= 120),
  add column seed_times smallint check (seed_times is null or seed_times between 1 and 4), -- 1: giống mới lấy về, 4: từ vụ thứ tư
  add column seed_kg numeric(10,1) check (seed_kg is null or (seed_kg > 0 and seed_kg <= 100000)),
  add column seed_photos text[] not null default '{}' check (cardinality(seed_photos) <= 3);
alter table public.produce_listings
  add column seed_from text check (seed_from is null or char_length(seed_from) <= 120),
  add column seed_times smallint check (seed_times is null or seed_times between 1 and 4),
  add column seed_kg numeric(10,1) check (seed_kg is null or (seed_kg > 0 and seed_kg <= 100000)),
  add column seed_photos text[] not null default '{}' check (cardinality(seed_photos) <= 3);

create table public.plot_photos (
  id uuid primary key default gen_random_uuid(),
  plot_id uuid not null references public.plots (id) on delete cascade,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  path text not null check (char_length(path) <= 200),
  note text check (note is null or char_length(note) <= 80),
  taken_on date not null,
  public boolean not null default true,
  created_at timestamptz not null default now()
);
create index plot_photos_plot_idx on public.plot_photos (plot_id, taken_on);
alter table public.plot_photos enable row level security;
revoke all on public.plot_photos from anon;
create policy "plot_photos: chủ xem" on public.plot_photos for select to authenticated using (owner_id = auth.uid());
create policy "plot_photos: chủ thêm" on public.plot_photos for insert to authenticated
  with check (owner_id = auth.uid() and split_part(path, '/', 1) = auth.uid()::text
              and exists (select 1 from public.plots p where p.id = plot_id and p.owner_id = auth.uid()));
create policy "plot_photos: chủ sửa" on public.plot_photos for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid() and split_part(path, '/', 1) = auth.uid()::text
              and exists (select 1 from public.plots p where p.id = plot_id and p.owner_id = auth.uid()));
create policy "plot_photos: chủ xoá" on public.plot_photos for delete to authenticated using (owner_id = auth.uid());

-- Người mua coi trên tin bán: thêm hình ruộng chủ ruộng cho xem
create or replace function public.listing_inputs(p_listing uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when l.id is null or l.plot_id is null then null else jsonb_build_object(
    'start_date', pl.start_date,
    'harvest_date', pl.harvest_date,
    'logs', coalesce((select jsonb_agg(jsonb_build_object('kind', i.kind, 'item', i.item, 'item_label', i.item_label, 'pest_key', i.pest_key,
                                                         'qty', i.qty, 'unit', i.unit, 'phi_days', i.phi_days, 'used_on', i.used_on)
                                       order by i.used_on, i.created_at)
                        from public.plot_inputs i
                       where i.plot_id = l.plot_id and i.public and i.used_on >= pl.start_date - 10), '[]'::jsonb),
    'photos', coalesce((select jsonb_agg(jsonb_build_object('path', f.path, 'note', f.note, 'taken_on', f.taken_on) order by f.taken_on, f.created_at)
                          from public.plot_photos f
                         where f.plot_id = l.plot_id and f.public and f.taken_on >= pl.start_date - 10), '[]'::jsonb)
  ) end
  from public.produce_listings l left join public.plots pl on pl.id = l.plot_id
  where l.id = p_listing and (l.status <> 'hidden' or l.owner_id = auth.uid() or public.is_admin());
$$;

-- Vai trò đổi tên thành "Chợ, bách hoá": lời báo gọi chung là người mua
CREATE OR REPLACE FUNCTION public.requests_notify_new()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare buyer_name text;
begin
  if new.status <> 'open' then return null; end if;
  select coalesce(full_name, 'Người mua') into buyer_name from public.profiles where id = new.buyer_id;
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
          -- "Cây khác" (0017): so tên cây chủ ruộng tự gõ với tên hàng người mua cần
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
end $function$
;
CREATE OR REPLACE FUNCTION public.harvest_interest(p_plot uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me public.profiles; t public.plots; n int;
begin
  select * into me from public.profiles where id = auth.uid();
  if me.id is null or me.role <> 'buyer' then return 'not_buyer'; end if;
  if me.is_banned then return 'banned'; end if;
  select * into t from public.plots where id = p_plot and share_harvest and status = 'growing';
  if t.id is null then return 'not_open'; end if;
  insert into public.notifications (user_id, kind, title, body, url, dedupe)
  select t.owner_id, 'harvest_interest',
         '🛻 ' || coalesce(me.full_name, 'Người mua') || ' muốn mua hàng “' || t.name || '”',
         'Dự kiến thu ' || to_char(t.harvest_date, 'DD/MM') || ' · Chạm để xem người mua và gọi lại',
         '/nguoi/' || me.id, 'hi:' || me.id || ':' || t.id
   where exists (select 1 from public.profiles where id = t.owner_id and not is_banned)
  on conflict (user_id, dedupe) do nothing;
  get diagnostics n = row_count;
  return case when n = 1 then 'ok' else 'already' end;
end $function$
;
