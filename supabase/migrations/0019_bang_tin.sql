-- Phase 4: Bảng tin xóm.
-- Bà con đăng bài có ảnh (không video): hỏi đáp, kinh nghiệm, khoe mùa, rao vặt. Bình luận, bấm "Hay", báo cáo.
-- Câu hỏi được người hỏi chọn "Cách này đã giải quyết được" thì lưu vào Sổ tay (community_tips),
-- câu hỏi giống sau này được gợi ý bài đó.
-- Huy hiệu "Nông dân giỏi": tự có khi 3 câu trả lời giải quyết được vấn đề, hoặc quản trị trao khi có thành quả thật.

-- 1. Hồ sơ: số câu giải quyết, số người được giúp, huy hiệu
alter table public.profiles
  add column solved_count int not null default 0,
  add column helped_count int not null default 0,
  add column expert boolean not null default false,
  -- Thành quả ghi trên huy hiệu, ví dụ "Lúa 1,1 tấn/công vụ Đông Xuân"
  add column expert_note text check (expert_note is null or char_length(expert_note) <= 120),
  add column expert_crops text[] not null default '{}' check (cardinality(expert_crops) <= 10),
  -- Quản trị đã quyết (trao hoặc gỡ), không tự đổi nữa
  add column expert_locked boolean not null default false,
  add column notify_questions boolean not null default true;
grant update (notify_questions) on public.profiles to authenticated;

-- 2. Bài đăng
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles (id) on delete cascade,
  -- hoi: hỏi đáp · kinh_nghiem · khoe_mua · rao_vat
  kind text not null check (kind in ('hoi', 'kinh_nghiem', 'khoe_mua', 'rao_vat')),
  body text not null check (char_length(body) between 1 and 2000),
  photos text[] not null default '{}' check (cardinality(photos) <= 4), -- đường dẫn trong bucket 'posts'
  crop text check (crop is null or char_length(crop) <= 40),             -- khoá trong crops.ts hoặc 'khac'
  crop_label text check (crop_label is null or char_length(crop_label) <= 60),
  pest_key text check (pest_key is null or char_length(pest_key) <= 40), -- khoá trong pests.ts
  district text,
  commune text,
  lat double precision,
  lng double precision,
  -- open · solved: câu hỏi đã có cách giải quyết · hidden: quản trị ẩn
  status text not null default 'open' check (status in ('open', 'solved', 'hidden')),
  like_count int not null default 0,
  comment_count int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index posts_feed_idx on public.posts (created_at desc) where status <> 'hidden';
create index posts_author_idx on public.posts (author_id, created_at desc);

alter table public.posts enable row level security;
create policy "posts: xem bài chưa bị ẩn"
  on public.posts for select to authenticated
  using (status <> 'hidden' or author_id = auth.uid() or public.is_admin());
create policy "posts: tự đăng"
  on public.posts for insert to authenticated
  with check (author_id = auth.uid() and status = 'open' and like_count = 0 and comment_count = 0 and public.is_active_user());
create policy "posts: tự xoá bài"
  on public.posts for delete to authenticated using (author_id = auth.uid());

-- 3. Bình luận (kèm 1 ảnh nếu muốn)
create table public.post_comments (
  id bigint generated always as identity primary key,
  post_id uuid not null references public.posts (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  photo text check (photo is null or char_length(photo) <= 200),
  is_solution boolean not null default false,
  status text not null default 'ok' check (status in ('ok', 'hidden')),
  created_at timestamptz not null default now()
);
create index post_comments_post_idx on public.post_comments (post_id, created_at);

alter table public.post_comments enable row level security;
create policy "comments: xem bình luận của bài xem được"
  on public.post_comments for select to authenticated
  using ((status = 'ok' or author_id = auth.uid() or public.is_admin())
         and exists (select 1 from public.posts p where p.id = post_id));
create policy "comments: tự viết"
  on public.post_comments for insert to authenticated
  with check (
    author_id = auth.uid() and status = 'ok' and not is_solution and public.is_active_user()
    and exists (select 1 from public.posts p where p.id = post_id and p.status <> 'hidden')
  );
create policy "comments: tự xoá (trừ câu đã được chọn)"
  on public.post_comments for delete to authenticated using (author_id = auth.uid() and not is_solution);

-- 4. Bấm "Hay"
create table public.post_likes (
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
alter table public.post_likes enable row level security;
create policy "likes: xem" on public.post_likes for select to authenticated using (true);
create policy "likes: tự bấm" on public.post_likes for insert to authenticated
  with check (user_id = auth.uid() and public.is_active_user());
create policy "likes: tự bỏ" on public.post_likes for delete to authenticated using (user_id = auth.uid());

-- Đếm lượt thích, bình luận (hàm trigger chạy quyền chủ để cập nhật bài của người khác)
create or replace function public.posts_count_likes() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    update public.posts set like_count = like_count + 1 where id = new.post_id;
  else
    update public.posts set like_count = greatest(0, like_count - 1) where id = old.post_id;
  end if;
  return null;
end $$;
create trigger post_likes_count after insert or delete on public.post_likes
  for each row execute function public.posts_count_likes();

create or replace function public.posts_count_comments() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    update public.posts set comment_count = comment_count + 1, updated_at = now() where id = new.post_id;
  else
    update public.posts set comment_count = greatest(0, comment_count - 1) where id = old.post_id;
  end if;
  return null;
end $$;
create trigger post_comments_count after insert or delete on public.post_comments
  for each row execute function public.posts_count_comments();

-- 5. Sổ tay bà con: câu hỏi + câu trả lời đã giải quyết được. Giữ lại kể cả khi bài gốc bị xoá.
create table public.community_tips (
  id uuid primary key default gen_random_uuid(),
  post_id uuid unique references public.posts (id) on delete set null,
  comment_id bigint references public.post_comments (id) on delete set null,
  crop text,
  crop_label text,
  pest_key text,
  title text not null check (char_length(title) between 3 and 120),
  question text not null,
  answer text not null,
  photos text[] not null default '{}',
  answer_photo text,
  asked_by uuid references public.profiles (id) on delete set null,
  answer_by uuid references public.profiles (id) on delete set null,
  helped_count int not null default 0,
  status text not null default 'ok' check (status in ('ok', 'hidden')),
  created_at timestamptz not null default now()
);
create index community_tips_crop_idx on public.community_tips (crop, created_at desc) where status = 'ok';
alter table public.community_tips enable row level security;
create policy "tips: xem bài chưa bị ẩn"
  on public.community_tips for select to authenticated using (status = 'ok' or public.is_admin());

-- "Cách này giúp được tôi": mỗi người 1 lần mỗi bài, người trả lời không tự bấm
create table public.tip_helps (
  tip_id uuid not null references public.community_tips (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (tip_id, user_id)
);
alter table public.tip_helps enable row level security;
create policy "tip_helps: xem của mình" on public.tip_helps for select to authenticated using (user_id = auth.uid());
create policy "tip_helps: tự bấm" on public.tip_helps for insert to authenticated
  with check (
    user_id = auth.uid() and public.is_active_user()
    and exists (select 1 from public.community_tips t where t.id = tip_id and t.status = 'ok'
                and t.answer_by is distinct from auth.uid())
  );

create or replace function public.tip_helps_count() returns trigger
language plpgsql security definer set search_path = public as $$
declare who uuid;
begin
  update public.community_tips set helped_count = helped_count + 1 where id = new.tip_id returning answer_by into who;
  if who is not null then
    update public.profiles set helped_count = helped_count + 1 where id = who;
  end if;
  return null;
end $$;
create trigger tip_helps_count after insert on public.tip_helps
  for each row execute function public.tip_helps_count();

-- 6. Ảnh bảng tin: bucket công khai, mỗi người chỉ ghi vào thư mục của mình, ảnh tối đa 1 MB
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('posts', 'posts', true, 1048576, array['image/jpeg', 'image/webp', 'image/png'])
on conflict (id) do nothing;
create policy "posts: tự tải ảnh vào thư mục của mình"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'posts' and (storage.foldername(name))[1] = auth.uid()::text and public.is_active_user());
create policy "posts: tự xoá ảnh của mình"
  on storage.objects for delete to authenticated
  using (bucket_id = 'posts' and (storage.foldername(name))[1] = auth.uid()::text);

-- 7. Người hỏi chọn câu trả lời đã giải quyết được → lưu vào sổ tay, cộng điểm người trả lời
create or replace function public.mark_solved(p_post uuid, p_comment bigint, p_title text) returns text
language plpgsql security definer set search_path = public as $$
declare
  p public.posts;
  c public.post_comments;
  tip uuid;
  solved int;
  was_expert boolean;
  t text := trim(coalesce(p_title, ''));
begin
  select * into p from public.posts where id = p_post for update;
  if not found or p.author_id <> auth.uid() then return 'not_owner'; end if;
  if p.kind <> 'hoi' then return 'not_question'; end if;
  if p.status <> 'open' then return 'not_open'; end if;
  select * into c from public.post_comments where id = p_comment and post_id = p_post and status = 'ok';
  if not found then return 'no_comment'; end if;
  if c.author_id = p.author_id then return 'self'; end if;
  if char_length(t) < 3 then t := left(p.body, 80); end if;
  t := left(t, 120);

  update public.post_comments set is_solution = true where id = c.id;
  update public.posts set status = 'solved', updated_at = now() where id = p.id;
  insert into public.community_tips (post_id, comment_id, crop, crop_label, pest_key, title, question, answer, photos, answer_photo, asked_by, answer_by)
  values (p.id, c.id, p.crop, p.crop_label, p.pest_key, t, p.body, c.body, p.photos, c.photo, p.author_id, c.author_id)
  returning id into tip;

  select expert into was_expert from public.profiles where id = c.author_id;
  update public.profiles
     set solved_count = solved_count + 1,
         expert_crops = case when p.crop is not null and p.crop <> 'khac' and not (p.crop = any (expert_crops)) and cardinality(expert_crops) < 10
                             then expert_crops || p.crop else expert_crops end,
         expert = case when not expert_locked and solved_count + 1 >= 3 then true else expert end
   where id = c.author_id
   returning solved_count into solved;

  insert into public.notifications (user_id, kind, title, body, url)
  values (c.author_id, 'tip_saved', '🌟 Câu trả lời của bạn đã giúp được bà con',
          'Đã lưu vào Sổ tay nhà nông: ' || t, '/so-tay/kinh-nghiem/' || tip);
  if not coalesce(was_expert, false) and exists (select 1 from public.profiles where id = c.author_id and expert) then
    insert into public.notifications (user_id, kind, title, body, url)
    values (c.author_id, 'expert', '🌟 Bạn được huy hiệu Nông dân giỏi',
            'Cảm ơn bạn đã giúp ' || solved || ' bà con. Chạm để xem quyền lợi.', '/ho-so/huy-hieu');
  end if;
  return 'ok';
end $$;
revoke all on function public.mark_solved(uuid, bigint, text) from public, anon;
grant execute on function public.mark_solved(uuid, bigint, text) to authenticated;

-- 8. Thông báo
-- Bình luận mới: báo chủ bài (một thông báo chưa đọc cho mỗi bài là đủ)
create or replace function public.post_comments_notify() returns trigger
language plpgsql security definer set search_path = public as $$
declare p public.posts; who text;
begin
  select * into p from public.posts where id = new.post_id;
  if not found or p.author_id = new.author_id then return null; end if;
  if exists (select 1 from public.notifications n where n.user_id = p.author_id and n.kind = 'post_comment'
             and n.url = '/bang-tin/' || p.id and n.read_at is null) then
    return null;
  end if;
  select coalesce(full_name, 'Bà con') into who from public.profiles where id = new.author_id;
  insert into public.notifications (user_id, kind, title, body, url)
  values (p.author_id, 'post_comment',
          case when p.kind = 'hoi' then '💬 ' || who || ' trả lời câu hỏi của bạn' else '💬 ' || who || ' bình luận bài của bạn' end,
          left(new.body, 120), '/bang-tin/' || p.id);
  return null;
end $$;
create trigger post_comments_notify after insert on public.post_comments
  for each row execute function public.post_comments_notify();

-- Câu hỏi mới: báo Nông dân giỏi gần đó (trong 30 km, hoặc cùng huyện khi thiếu GPS), rành loại cây này
create or replace function public.posts_notify_question() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.kind <> 'hoi' then return null; end if;
  insert into public.notifications (user_id, kind, title, body, url)
  select e.id, 'question', '🙋 Bà con gần bạn hỏi' || coalesce(' về ' || new.crop_label, ''),
         left(new.body, 120), '/bang-tin/' || new.id
    from public.profiles e
   where e.expert and not e.is_banned and e.notify_questions and e.id <> new.author_id
     and (new.crop is null or cardinality(e.expert_crops) = 0 or new.crop = any (e.expert_crops))
     and (
       (e.lat is not null and new.lat is not null and public.km_between(e.lat, e.lng, new.lat, new.lng) <= 30)
       or ((e.lat is null or new.lat is null) and lower(trim(coalesce(e.district, e.commune, ''))) = lower(trim(coalesce(new.district, new.commune, '-'))))
     )
   limit 50;
  return null;
end $$;
create trigger posts_notify_question after insert on public.posts
  for each row execute function public.posts_notify_question();

-- 9. Báo cáo bài, bình luận, bài sổ tay bà con (chỉ sai cách có thể gây hại)
alter table public.reports
  add column post_id uuid references public.posts (id) on delete cascade,
  add column comment_id bigint references public.post_comments (id) on delete cascade,
  add column tip_id uuid references public.community_tips (id) on delete cascade,
  drop constraint reports_target,
  add constraint reports_target check (
    job_id is not null or profile_id is not null or listing_id is not null or request_id is not null
    or post_id is not null or comment_id is not null or tip_id is not null);
drop index public.reports_once;
create unique index reports_once on public.reports (
  reporter_id,
  coalesce(job_id, '00000000-0000-0000-0000-000000000000'::uuid),
  coalesce(profile_id, '00000000-0000-0000-0000-000000000000'::uuid),
  coalesce(listing_id, '00000000-0000-0000-0000-000000000000'::uuid),
  coalesce(request_id, '00000000-0000-0000-0000-000000000000'::uuid),
  coalesce(post_id, '00000000-0000-0000-0000-000000000000'::uuid),
  coalesce(comment_id, 0),
  coalesce(tip_id, '00000000-0000-0000-0000-000000000000'::uuid)
);
alter table public.reports drop constraint if exists reports_reason_code_check;
alter table public.reports add constraint reports_reason_code_check check (reason_code in
  ('lua_dao', 'tin_rac', 'sai_thong_tin', 'khong_tra_cong', 'bung_viec', 'thai_do', 'ep_gia', 'hang_kem', 'chi_sai', 'khac'));

-- 10. Quản trị
-- Ẩn / hiện bài, bình luận, bài sổ tay bà con (p_kind: post | comment | tip)
create or replace function public.admin_hide_post(p_kind text, p_id text, p_hide boolean default true) returns text
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then return 'not_admin'; end if;
  if p_kind = 'post' then
    update public.posts set status = case when p_hide then 'hidden'
                                          when exists (select 1 from public.post_comments c where c.post_id = posts.id and c.is_solution) then 'solved'
                                          else 'open' end, updated_at = now()
     where id = p_id::uuid;
    if p_hide then update public.reports set resolved = true, resolved_at = now(), resolution = 'hidden' where post_id = p_id::uuid and not resolved; end if;
  elsif p_kind = 'comment' then
    update public.post_comments set status = case when p_hide then 'hidden' else 'ok' end where id = p_id::bigint;
    if p_hide then update public.reports set resolved = true, resolved_at = now(), resolution = 'hidden' where comment_id = p_id::bigint and not resolved; end if;
  elsif p_kind = 'tip' then
    update public.community_tips set status = case when p_hide then 'hidden' else 'ok' end where id = p_id::uuid;
    if p_hide then update public.reports set resolved = true, resolved_at = now(), resolution = 'hidden' where tip_id = p_id::uuid and not resolved; end if;
  else
    return 'bad_kind';
  end if;
  return 'ok';
end $$;

-- Trao / gỡ huy hiệu Nông dân giỏi, ghi thành quả. Sau đó hệ thống không tự đổi nữa.
create or replace function public.admin_set_expert(p_profile uuid, p_on boolean, p_note text default null) returns text
language plpgsql security definer set search_path = public as $$
declare before boolean;
begin
  if not public.is_admin() then return 'not_admin'; end if;
  select expert into before from public.profiles where id = p_profile;
  if not found then return 'not_found'; end if;
  update public.profiles
     set expert = p_on, expert_locked = true,
         expert_note = coalesce(nullif(left(trim(coalesce(p_note, '')), 120), ''), expert_note),
         updated_at = now()
   where id = p_profile;
  if p_on and not before then
    insert into public.notifications (user_id, kind, title, body, url)
    values (p_profile, 'expert', '🌟 Bạn được huy hiệu Nông dân giỏi',
            'Ban quản trị ghi nhận kinh nghiệm và thành quả của bạn. Chạm để xem quyền lợi.', '/ho-so/huy-hieu');
  end if;
  return 'ok';
end $$;

-- Khoá tài khoản: như 0016, thêm ẩn bài bảng tin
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
    update public.posts set status = 'hidden', updated_at = now() where author_id = p_profile and status <> 'hidden';
    update public.post_comments set status = 'hidden' where author_id = p_profile and not is_solution;
    update public.reports set resolved = true, resolved_at = now(), resolution = 'banned'
     where not resolved and (profile_id = p_profile
       or job_id in (select id from public.jobs where owner_id = p_profile)
       or listing_id in (select id from public.produce_listings where owner_id = p_profile)
       or request_id in (select id from public.buy_requests where buyer_id = p_profile)
       or post_id in (select id from public.posts where author_id = p_profile)
       or comment_id in (select id from public.post_comments where author_id = p_profile));
  end if;
  return 'ok';
end $$;

-- Số liệu bảng tin cho trang quản trị
create or replace function public.admin_feed_stats(p_days int default 30) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare since timestamptz := now() - make_interval(days => greatest(1, least(p_days, 365)));
begin
  if not public.is_admin() then return null; end if;
  return jsonb_build_object(
    'posts', (select count(*) from public.posts where created_at >= since and status <> 'hidden'),
    'questions', (select count(*) from public.posts where created_at >= since and kind = 'hoi' and status <> 'hidden'),
    'solved', (select count(*) from public.posts where created_at >= since and kind = 'hoi' and status = 'solved'),
    'comments', (select count(*) from public.post_comments where created_at >= since and status = 'ok'),
    'tips', (select count(*) from public.community_tips where status = 'ok'),
    'experts', (select count(*) from public.profiles where expert and not is_banned)
  );
end $$;

-- Người nên xem xét trao huy hiệu: có câu trả lời được chọn hoặc giúp được nhiều người, chưa có huy hiệu
create or replace function public.admin_expert_candidates() returns table (
  id uuid, full_name text, commune text, solved_count int, helped_count int, rating_avg numeric, rating_count int, expert boolean, expert_note text)
language sql stable security definer set search_path = public as $$
  select p.id, p.full_name, p.commune, p.solved_count, p.helped_count, p.rating_avg, p.rating_count, p.expert, p.expert_note
    from public.profiles p
   where public.is_admin() and not p.is_banned and (p.expert or p.solved_count > 0 or p.helped_count > 0)
   order by p.expert desc, p.solved_count desc, p.helped_count desc
   limit 50
$$;

revoke all on function public.admin_hide_post(text, text, boolean), public.admin_set_expert(uuid, boolean, text),
  public.admin_feed_stats(int), public.admin_expert_candidates() from public, anon;
grant execute on function public.admin_hide_post(text, text, boolean), public.admin_set_expert(uuid, boolean, text),
  public.admin_feed_stats(int), public.admin_expert_candidates() to authenticated;

-- Hàm trigger không gọi qua API (như 0014)
revoke execute on function public.posts_count_likes(), public.posts_count_comments(), public.tip_helps_count(),
  public.post_comments_notify(), public.posts_notify_question() from public, anon, authenticated;
