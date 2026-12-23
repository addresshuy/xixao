-- Thuê người theo lối gọi điện: người làm bấm Gọi / Zalo trên tin thì bên thuê nhận được tên và số điện thoại,
-- tin vào "Lịch làm" của người làm (chưa chốt / đã hẹn). Thêm việc hẹn ngoài app, mực nước lên xuống, sổ thu chi theo cây.

-- 1. Lịch làm: người làm tự ghi "đã hẹn" và "đã trả tiền". Chỉ bên thuê bấm "Đã hẹn người này" mới tính là được chọn (chấm sao, đủ người).
alter table public.applications
  add column worker_booked_at timestamptz,
  add column paid_at timestamptz;

create table public.own_jobs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  work_date date not null,
  title text not null check (char_length(title) between 2 and 80),
  who text check (who is null or char_length(who) <= 60),
  phone text check (phone is null or phone ~ '^0[0-9]{9}$'),
  place text check (place is null or char_length(place) <= 120),
  amount bigint check (amount is null or (amount > 0 and amount <= 1000000000)),
  paid_at timestamptz,
  created_at timestamptz not null default now()
);
create index own_jobs_owner_idx on public.own_jobs (owner_id, work_date);
create index own_jobs_date_idx on public.own_jobs (work_date);
alter table public.own_jobs enable row level security;
create policy "own jobs: tự xem" on public.own_jobs for select to authenticated using (owner_id = (select auth.uid()));
create policy "own jobs: tự thêm" on public.own_jobs for insert to authenticated with check (owner_id = (select auth.uid()) and public.is_active_user());
create policy "own jobs: tự sửa" on public.own_jobs for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "own jobs: tự xoá" on public.own_jobs for delete to authenticated using (owner_id = (select auth.uid()));

-- 2. Bấm Gọi / Zalo trên tin việc. Ghi lượt liên hệ, đưa người gọi vào danh sách của tin, báo bên thuê kèm số điện thoại.
-- Tin đổi công: chỉ bà con cùng ấp. Trả về ok | logged (chỉ ghi lượt, không báo) | bad.
create or replace function public.call_job(p_job uuid, p_channel text) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); j public.jobs; p public.profiles; local_phone text;
begin
  if p_channel not in ('call', 'zalo') then return 'bad'; end if;
  select * into p from public.profiles where id = me;
  if not found or p.is_banned then return 'bad'; end if;
  select * into j from public.jobs where id = p_job;
  if not found or j.status = 'hidden' or j.owner_id = me then return 'bad'; end if;
  if j.pay_kind <> 'tien' and j.hamlet_id is distinct from p.hamlet_id and not public.applied_to(p_job) then return 'bad'; end if;
  -- Chống bấm dồn: 1 giờ tối đa 40 lượt
  if (select count(*) from public.contacts where from_id = me and created_at > now() - interval '1 hour') >= 40 then return 'bad'; end if;
  insert into public.contacts (from_id, to_id, job_id, channel) values (me, j.owner_id, j.id, p_channel);
  if j.status <> 'open' or j.work_date < (now() at time zone 'Asia/Ho_Chi_Minh')::date
     or not (p.role = 'worker' or (j.pay_kind <> 'tien' and p.role in ('farmer', 'service'))) then
    return 'logged';
  end if;

  insert into public.applications (job_id, worker_id, via) values (j.id, me, 'call')
  on conflict (job_id, worker_id) do update
    set status = case when applications.status in ('withdrawn', 'later') then 'pending' else applications.status end,
        worker_booked_at = case when applications.status = 'withdrawn' then null else applications.worker_booked_at end,
        updated_at = now();

  local_phone := regexp_replace(coalesce(p.phone, ''), '^\+?84', '0');
  -- Gọi lại trong vòng 1 giờ thì không báo thêm lần nữa
  insert into public.notifications (user_id, kind, title, body, url, job_id, dedupe)
  values (j.owner_id, 'call', left('📞 ' || coalesce(p.full_name, 'Người làm') || case when p_channel = 'zalo' then ' nhắn Zalo cho bạn' else ' gọi bạn' end, 120),
          left(local_phone || ' · Hỏi việc ' || public.job_brief(j), 200),
          '/viec-cua-toi?tin=' || j.id || '&goi=' || me, j.id, 'call:' || j.id || ':' || me)
  on conflict (user_id, dedupe) do update
    set title = excluded.title, body = excluded.body, read_at = null, pushed_at = null, created_at = now()
    where notifications.created_at < now() - interval '1 hour';
  return 'ok';
end $$;

-- 3. Người làm ghi "Đã hẹn làm" / bỏ hẹn, và "đã trả tiền công". Trả về ok | none.
create or replace function public.book_job(p_job uuid, p_booked boolean) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); j public.jobs; wname text; was timestamptz;
begin
  select worker_booked_at into was from public.applications
   where job_id = p_job and worker_id = me and status in ('pending', 'later', 'chosen') for update;
  if not found then return 'none'; end if;
  update public.applications set worker_booked_at = case when p_booked then coalesce(worker_booked_at, now()) end, updated_at = now()
   where job_id = p_job and worker_id = me;
  if p_booked and was is null then
    select * into j from public.jobs where id = p_job;
    select coalesce(full_name, 'Người làm') into wname from public.profiles where id = me;
    insert into public.notifications (user_id, kind, title, body, url, job_id, dedupe)
    values (j.owner_id, 'call', left('📅 ' || wname || ' ghi là đã hẹn làm', 120), left(public.job_brief(j) || ' · Đúng thì bấm "Đã hẹn người này"', 200),
            '/viec-cua-toi?tin=' || j.id || '&goi=' || me, j.id, 'booked:' || j.id || ':' || me)
    on conflict (user_id, dedupe) do nothing;
  end if;
  return 'ok';
end $$;

create or replace function public.mark_job_paid(p_job uuid, p_paid boolean) returns text
language plpgsql security definer set search_path = public as $$
begin
  update public.applications set paid_at = case when p_paid then coalesce(paid_at, now()) end
   where job_id = p_job and worker_id = auth.uid() and (status = 'chosen' or worker_booked_at is not null);
  return case when found then 'ok' else 'none' end;
end $$;

-- Lời báo: "đã hẹn bạn làm" thay "đã chọn bạn"; người đã hẹn mà thôi thì bên thuê được báo.
create or replace function public.applications_notify() returns trigger
language plpgsql security definer set search_path = public as $$
declare j public.jobs; wname text; oname text;
begin
  select * into j from public.jobs where id = new.job_id;
  select coalesce(full_name, 'Người làm') into wname from public.profiles where id = new.worker_id;
  select coalesce(full_name, 'Chủ ruộng') into oname from public.profiles where id = j.owner_id;
  if new.status = 'pending' and new.via = 'apply' and (tg_op = 'INSERT' or old.status in ('withdrawn', 'later')) then
    perform public.notify(j.owner_id, 'applied', '🙋 ' || wname || ' muốn nhận việc',
      public.job_brief(j) || ' · Chạm để xem', '/viec-cua-toi?tin=' || j.id, j.id);
  elsif new.status = 'chosen' and (tg_op = 'INSERT' or old.status <> 'chosen') and coalesce(old.status, '') <> 'no_show' then
    perform public.notify(new.worker_id, 'chosen', '🎉 ' || oname || ' hẹn bạn làm',
      public.job_brief(j) || ' · Đã ghi vào lịch làm', '/lich-lam?ngay=' || j.work_date, j.id);
  elsif tg_op = 'UPDATE' and new.status = 'withdrawn' and (old.status = 'chosen' or old.worker_booked_at is not null) then
    perform public.notify(j.owner_id, 'withdrawn', '⚠️ ' || wname || ' báo không đi được',
      public.job_brief(j) || ' · Bạn tìm thêm người nhé', '/viec-cua-toi?tin=' || j.id, j.id);
  end if;
  return null;
end $$;

-- 4. Mực nước: bà con báo "nước lên" hay "nước xuống". Tách khỏi nước mặn, hết hạn sau 24 giờ vì nước đổi theo con nước.
alter table public.alerts
  add column trend text check (trend is null or trend in ('len', 'xuong')),
  drop constraint alerts_kind_check,
  add constraint alerts_kind_check check (kind in ('man', 'nuoc', 'sau', 'thoi_tiet', 'trom', 'gia', 'vat_nuoi')),
  add constraint alerts_trend_kind check ((kind = 'nuoc') = (trend is not null));

create or replace function public.alert_label(p_kind text) returns text
language sql immutable as $$
  select case p_kind
    when 'man' then 'Nước mặn' when 'nuoc' then 'Nước lên, nước xuống' when 'sau' then 'Sâu bệnh nhiều' when 'thoi_tiet' then 'Mưa đá, gió lốc'
    when 'trom' then 'Mất trộm, người lạ' when 'gia' then 'Giá rớt, bị ép giá' when 'vat_nuoi' then 'Dịch trên vật nuôi'
    else 'Báo nhanh' end;
$$;

drop function public.post_alert(text, text, text, numeric, text, text, int);
create function public.post_alert(p_kind text, p_body text default null, p_photo text default null,
                                  p_measure numeric default null, p_crop text default null,
                                  p_pest text default null, p_price int default null, p_trend text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); p public.profiles; a public.alerts; nm text; near_id uuid; lbl text;
begin
  select * into p from public.profiles where id = me;
  if not found or p.is_banned or p.full_name is null then return jsonb_build_object('error', 'not_allowed'); end if;
  if p.lat is null and coalesce(trim(p.commune), '') = '' then return jsonb_build_object('error', 'no_place'); end if;
  if p_kind not in ('man', 'nuoc', 'sau', 'thoi_tiet', 'trom', 'gia', 'vat_nuoi') then return jsonb_build_object('error', 'bad'); end if;
  if p_measure is not null and (p_measure < 0 or p_measure > 60) then return jsonb_build_object('error', 'bad'); end if;
  if p_kind = 'nuoc' and coalesce(p_trend, '') not in ('len', 'xuong') then return jsonb_build_object('error', 'bad'); end if;
  if (select count(*) from public.alerts where author_id = me and created_at > now() - interval '24 hours') >= 5 then
    return jsonb_build_object('error', 'too_many');
  end if;

  -- Gần đó (3 km) đã có tin cùng chuyện nước còn hạn thì gộp vào như một lần xác nhận
  if p.lat is not null and ((p_kind = 'man' and p_measure is not null) or p_kind = 'nuoc') then
    select x.id into near_id from public.alerts x
     where x.kind = p_kind and x.trend is not distinct from (case when p_kind = 'nuoc' then p_trend end)
       and x.status <> 'hidden' and x.expires_at > now() and x.author_id <> me and x.lat is not null
       and public.km_between(x.lat, x.lng, p.lat, p.lng) <= 3
     order by x.created_at desc limit 1;
    if near_id is not null then
      perform public.vote_alert(near_id, true, p_measure);
      return jsonb_build_object('id', near_id, 'merged', true);
    end if;
  end if;

  insert into public.alerts (author_id, kind, trend, body, photo, measure, crop, pest_key, price, lat, lng, commune, district, hamlet_id, expires_at)
  values (me, p_kind, case when p_kind = 'nuoc' then p_trend end, left(nullif(trim(coalesce(p_body, '')), ''), 300),
          case when p_photo like me::text || '/%' then left(p_photo, 200) end,
          case when p_kind = 'man' then round(p_measure, 1) end,
          case when p_kind in ('sau', 'gia') then left(nullif(p_crop, ''), 40) end,
          case when p_kind = 'sau' then left(nullif(p_pest, ''), 40) end,
          case when p_kind = 'gia' and p_price between 100 and 10000000 then p_price end,
          p.lat, p.lng, p.commune, p.district, p.hamlet_id,
          now() + case when p_kind = 'nuoc' then interval '24 hours' else interval '72 hours' end)
  returning * into a;

  nm := coalesce(p.full_name, 'Bà con');
  lbl := case a.trend when 'len' then 'Nước đang lên' when 'xuong' then 'Nước đang xuống' else public.alert_label(a.kind) end;
  insert into public.notifications (user_id, kind, title, body, url, dedupe)
  select x.id, 'alert', '📣 ' || lbl || ' gần bạn',
         nm || ' báo' || coalesce(': ' || left(a.body, 80), '') || '. Chỗ bạn có vậy không?',
         '/bao-nhanh/' || a.id, 'alert:' || a.id
    from public.profiles x
   where x.id <> me and not x.is_banned and public.alert_near(a, x, 5)
   limit 300
  on conflict (user_id, dedupe) do nothing;
  return jsonb_build_object('id', a.id, 'merged', false);
end $$;

-- 5. Sổ thu chi của chủ ruộng: khoản ghi cho một loại cây ("lua", hoặc "x:Tên" cho cây tự thêm). Không ghi cây = khoản chung.
alter table public.money_entries add column crop text check (crop is null or char_length(crop) <= 60);

-- 6. Chủ hàng đã có xe ngoài app: đóng chuyến, báo các xe đã hỏi. Chọn xe trong app vẫn qua choose_haul_bid.
create or replace function public.close_haul_trip(p_trip uuid) returns text
language plpgsql security definer set search_path = public as $$
declare t public.haul_trips;
begin
  select * into t from public.haul_trips where id = p_trip and owner_id = auth.uid() for update;
  if not found then return 'not_yours'; end if;
  if t.status <> 'open' then return 'not_open'; end if;
  update public.haul_trips set status = 'done', done_at = now() where id = t.id;
  insert into public.notifications (user_id, kind, title, body, url, dedupe)
  select b.driver_id, 'haul_taken', left('Chuyến ' || t.goods || ' đã có xe', 120), 'Cảm ơn bạn đã nhận lời. Lần sau nhé!', '/xe-cho/' || t.id, 'hx:' || t.id
    from public.haul_bids b where b.trip_id = t.id and b.status = 'pending'
  on conflict (user_id, dedupe) do nothing;
  update public.haul_bids set status = 'declined' where trip_id = t.id and status = 'pending';
  return 'ok';
end $$;

-- 7. Tin việc còn thiếu mấy người (người xem không đọc được danh sách người đã hẹn của tin khác, chỉ biết con số).
create or replace function public.job_spots(p_jobs uuid[]) returns table (job_id uuid, spots int)
language sql stable security definer set search_path = public as $$
  select j.id, greatest(0, j.workers_needed - (select count(*) from public.applications a where a.job_id = j.id and a.status = 'chosen'))::int
    from public.jobs j
   where j.id = any (p_jobs[1:200]) and j.status = 'open' and auth.uid() is not null
     and (j.pay_kind = 'tien' or j.hamlet_id = public.my_hamlet() or j.owner_id = auth.uid());
$$;

revoke all on function public.job_spots(uuid[]), public.call_job(uuid, text), public.book_job(uuid, boolean), public.mark_job_paid(uuid, boolean),
  public.post_alert(text, text, text, numeric, text, text, int, text), public.close_haul_trip(uuid) from public, anon;
grant execute on function public.job_spots(uuid[]), public.call_job(uuid, text), public.book_job(uuid, boolean), public.mark_job_paid(uuid, boolean),
  public.post_alert(text, text, text, numeric, text, text, int, text), public.close_haul_trip(uuid) to authenticated;
revoke all on function public.applications_notify() from public, anon, authenticated;
