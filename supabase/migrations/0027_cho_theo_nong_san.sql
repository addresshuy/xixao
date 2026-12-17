-- Chợ theo nông sản + luồng thương lái.
-- Chủ ruộng bật "Cho thương lái thấy ngày thu" trên thửa → thương lái thấy vườn sắp thu hoạch (tên, xã, khoảng cách,
-- ngày thu dự kiến, sản lượng ước), không thấy toạ độ. Thương lái bấm "Hỏi giữ hàng" → báo chủ ruộng (1 lần / thửa).

alter table public.plots add column share_harvest boolean not null default false;

-- Vườn sắp thu của 1 loại, trong p_km quanh người xem. Chỉ thương lái (hoặc quản trị) gọi được.
-- p_crop: khoá loại trong lịch mùa vụ, hoặc 'khac' kèm p_label = tên cây chủ ruộng tự gõ.
create or replace function public.upcoming_harvests(p_crop text, p_label text default null, p_lat float8 default null,
                                                    p_lng float8 default null, p_km int default 30, p_days int default 60)
returns jsonb language sql stable security definer set search_path = public as $$
  with me as (
    select 1 from public.profiles where id = auth.uid() and not is_banned and (role = 'buyer' or is_admin)
  ),
  today as (select (now() at time zone 'Asia/Ho_Chi_Minh')::date as d),
  rows as (
    select t.id, t.owner_id, p.full_name, p.expert, p.phone, p.commune, t.harvest_date, t.expected_kg, t.area, t.area_unit,
           t.variety ->> 'name' as variety,
           case when p_lat is not null and coalesce(t.lat, p.lat) is not null
                then round(public.km_between(p_lat, p_lng, coalesce(t.lat, p.lat), coalesce(t.lng, p.lng))::numeric, 1) end as km
      from public.plots t join public.profiles p on p.id = t.owner_id, today
     where exists (select 1 from me)
       and t.share_harvest and t.status = 'growing' and not p.is_banned and t.owner_id <> auth.uid()
       and t.harvest_date between today.d - 7 and today.d + greatest(1, least(coalesce(p_days, 60), 180))
       and (t.crop = p_crop or (t.crop = 'khac' and p_label is not null and lower(trim(t.crop_name)) = lower(trim(p_label))))
       and (p_km is null or p_lat is null or coalesce(t.lat, p.lat) is null
            or public.km_between(p_lat, p_lng, coalesce(t.lat, p.lat), coalesce(t.lng, p.lng)) <= p_km)
     order by t.harvest_date, km nulls last
     limit 50
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', id, 'owner_id', owner_id, 'owner_name', full_name, 'expert', expert, 'phone', phone, 'commune', commune,
           'harvest_date', harvest_date, 'expected_kg', expected_kg, 'area', area, 'area_unit', area_unit,
           'variety', variety, 'km', km
         ) order by harvest_date, km nulls last), '[]'::jsonb)
    from rows;
$$;
revoke all on function public.upcoming_harvests(text, text, float8, float8, int, int) from public, anon;
grant execute on function public.upcoming_harvests(text, text, float8, float8, int, int) to authenticated;

-- Thương lái hỏi giữ hàng 1 thửa sắp thu: báo chủ ruộng, mỗi thương lái 1 lần cho mỗi thửa.
create or replace function public.harvest_interest(p_plot uuid) returns text
language plpgsql security definer set search_path = public as $$
declare me public.profiles; t public.plots; n int;
begin
  select * into me from public.profiles where id = auth.uid();
  if me.id is null or me.role <> 'buyer' then return 'not_buyer'; end if;
  if me.is_banned then return 'banned'; end if;
  select * into t from public.plots where id = p_plot and share_harvest and status = 'growing';
  if t.id is null then return 'not_open'; end if;
  insert into public.notifications (user_id, kind, title, body, url, dedupe)
  select t.owner_id, 'harvest_interest',
         '🛻 ' || coalesce(me.full_name, 'Thương lái') || ' muốn mua hàng “' || t.name || '”',
         'Dự kiến thu ' || to_char(t.harvest_date, 'DD/MM') || ' · Chạm để xem thương lái và gọi lại',
         '/nguoi/' || me.id, 'hi:' || me.id || ':' || t.id
   where exists (select 1 from public.profiles where id = t.owner_id and not is_banned)
  on conflict (user_id, dedupe) do nothing;
  get diagnostics n = row_count;
  return case when n = 1 then 'ok' else 'already' end;
end $$;
revoke all on function public.harvest_interest(uuid) from public, anon;
grant execute on function public.harvest_interest(uuid) to authenticated;
