-- Bài khoe mùa: khen bằng nhiều hình nhà nông (mát tay, trúng mùa...), không chỉ có "Hay".
-- Mỗi người một lời khen cho mỗi bài, đổi được. like_count vẫn là tổng số người khen.
alter table public.post_likes
  add column icon text not null default 'hay'
  check (icon in ('hay', 'mat_tay', 'trung_mua', 'sieng', 'thuong'));

-- Đổi lời khen: chỉ sửa được cột icon trên dòng của mình
revoke update on public.post_likes from anon, authenticated;
grant update (icon) on public.post_likes to authenticated;
create policy "likes: tự đổi" on public.post_likes for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.is_active_user());

-- Mỗi bài mỗi kiểu khen mấy người (chạy quyền người gọi, theo RLS)
create function public.post_reaction_counts(p_ids uuid[])
returns table (post_id uuid, icon text, n int)
language sql stable security invoker set search_path = public as $$
  select l.post_id, l.icon, count(*)::int
  from public.post_likes l
  where l.post_id = any (p_ids[1:200])
  group by l.post_id, l.icon
$$;
revoke all on function public.post_reaction_counts(uuid[]) from public, anon;
grant execute on function public.post_reaction_counts(uuid[]) to authenticated;
