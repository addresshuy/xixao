-- Hồ sơ người lao động: số năm kinh nghiệm, sở trường (lặt rau nhanh, chạy máy cày kỹ...)
alter table public.profiles
  add column experience_years int check (experience_years is null or (experience_years >= 0 and experience_years <= 70)),
  add column specialties text[] not null default '{}'
    check (cardinality(specialties) <= 12);

grant update (experience_years, specialties) on public.profiles to authenticated;

-- Lượt liên hệ: mỗi bên xem được lượt liên hệ của mình (để chủ ruộng chấm sao người đã gọi)
create policy "contacts: xem lượt liên hệ của mình"
  on public.contacts for select to authenticated
  using (from_id = auth.uid() or to_id = auth.uid());

-- Đánh giá: chỉ chủ tin được chấm sao người đã liên hệ về tin đó, và ngược lại
drop policy "ratings: tự đánh giá" on public.ratings;
create policy "ratings: chấm người đã liên hệ về tin"
  on public.ratings for insert to authenticated
  with check (
    from_id = auth.uid()
    and to_id <> auth.uid()
    and exists (
      select 1 from public.contacts c join public.jobs j on j.id = c.job_id
      where c.job_id = ratings.job_id
        and ((j.owner_id = auth.uid() and c.from_id = ratings.to_id)
          or (j.owner_id = ratings.to_id and c.from_id = auth.uid()))
    )
  );
create policy "ratings: sửa sao của mình"
  on public.ratings for update to authenticated
  using (from_id = auth.uid()) with check (from_id = auth.uid());
grant update (stars, comment) on public.ratings to authenticated;

-- Tự cộng dồn sao trung bình vào hồ sơ người được chấm
create or replace function public.refresh_rating() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.profiles p
     set rating_avg = s.avg, rating_count = s.n
    from (select round(avg(stars)::numeric, 1) as avg, count(*)::int as n
            from public.ratings where to_id = new.to_id) s
   where p.id = new.to_id;
  return new;
end $$;

create trigger ratings_refresh after insert or update on public.ratings
  for each row execute function public.refresh_rating();
