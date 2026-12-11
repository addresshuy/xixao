-- Giá bán, sản lượng dự kiến của từng thửa
alter table public.plots
  add column price_per_kg integer check (price_per_kg is null or (price_per_kg >= 0 and price_per_kg <= 10000000)), -- đồng/kg, chủ ruộng tự nhập
  add column price_date date,                                                -- ngày cập nhật giá
  add column expected_kg numeric(12,1) check (expected_kg is null or (expected_kg >= 0 and expected_kg <= 100000000));

-- Trạng thái (tâm trạng) của nhà nông, hiện trong 24 giờ
alter table public.profiles
  add column mood text check (mood is null or char_length(mood) <= 30),
  add column mood_note text check (mood_note is null or char_length(mood_note) <= 80),
  add column mood_at timestamptz;

grant update (mood, mood_note, mood_at) on public.profiles to authenticated;
