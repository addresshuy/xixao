-- Xì Xào: schema MVP (Phase 1)
-- Chạy trong Supabase SQL Editor hoặc bằng `supabase db push`.

create type public.user_role as enum ('farmer', 'worker', 'service');
create type public.job_status as enum ('open', 'filled', 'done', 'hidden');

-- Hồ sơ người dùng (1-1 với auth.users)
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  phone text,
  role public.user_role,
  full_name text,
  district text,              -- huyện
  commune text,               -- xã
  lat double precision,
  lng double precision,
  -- Người lao động
  skills text[] not null default '{}',
  has_tools boolean,
  -- Đội dịch vụ
  machine_types text[] not null default '{}',
  machine_count int,
  service_radius_km int,
  -- Chung
  price_note text,            -- giá tham khảo, ví dụ "300k/công" hoặc "250k/ha"
  bio text,
  rating_avg numeric(2,1),
  rating_count int not null default 0,
  is_banned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Tin đăng việc (Sprint 2)
create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  job_type text not null,
  work_date date not null,
  workers_needed int not null default 1 check (workers_needed > 0),
  district text,
  commune text not null,
  lat double precision,
  lng double precision,
  wage_note text,
  note text,
  voice_note_url text,
  status public.job_status not null default 'open',
  created_at timestamptz not null default now()
);
create index jobs_open_idx on public.jobs (status, work_date);

-- Lượt liên hệ (Gọi / Nhắn Zalo) để đo match rate (Sprint 3)
create table public.contacts (
  id bigint generated always as identity primary key,
  job_id uuid references public.jobs (id) on delete cascade,
  from_id uuid not null references public.profiles (id) on delete cascade,
  to_id uuid not null references public.profiles (id) on delete cascade,
  channel text not null check (channel in ('call', 'zalo')),
  created_at timestamptz not null default now()
);

-- Đánh giá (Sprint 4)
create table public.ratings (
  id bigint generated always as identity primary key,
  job_id uuid not null references public.jobs (id) on delete cascade,
  from_id uuid not null references public.profiles (id) on delete cascade,
  to_id uuid not null references public.profiles (id) on delete cascade,
  stars int not null check (stars between 1 and 5),
  comment text,
  created_at timestamptz not null default now(),
  unique (job_id, from_id, to_id)
);

-- Báo cáo tin rác / lừa đảo (Sprint 4)
create table public.reports (
  id bigint generated always as identity primary key,
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  job_id uuid references public.jobs (id) on delete cascade,
  profile_id uuid references public.profiles (id) on delete cascade,
  reason text,
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);

-- Tự tạo profile khi user đăng ký bằng SĐT
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, phone) values (new.id, new.phone);
  return new;
end;
$$;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Row Level Security
alter table public.profiles enable row level security;
alter table public.jobs enable row level security;
alter table public.contacts enable row level security;
alter table public.ratings enable row level security;
alter table public.reports enable row level security;

create policy "profiles: đã đăng nhập thì xem được"
  on public.profiles for select to authenticated using (true);
create policy "profiles: chỉ sửa hồ sơ của mình"
  on public.profiles for update to authenticated
  using (auth.uid() = id) with check (auth.uid() = id);

create policy "jobs: xem tin chưa bị ẩn"
  on public.jobs for select to authenticated
  using (status <> 'hidden' or owner_id = auth.uid());
create policy "jobs: tự đăng tin"
  on public.jobs for insert to authenticated with check (owner_id = auth.uid());
create policy "jobs: tự sửa tin"
  on public.jobs for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy "contacts: tự ghi lượt liên hệ"
  on public.contacts for insert to authenticated with check (from_id = auth.uid());

create policy "ratings: ai cũng xem được"
  on public.ratings for select to authenticated using (true);
create policy "ratings: tự đánh giá"
  on public.ratings for insert to authenticated with check (from_id = auth.uid());

create policy "reports: tự gửi báo cáo"
  on public.reports for insert to authenticated with check (reporter_id = auth.uid());

-- Chặn user tự đổi các cột hệ thống (rating, is_banned)
revoke update on public.profiles from authenticated;
grant update (role, full_name, district, commune, lat, lng, skills, has_tools,
              machine_types, machine_count, service_radius_km, price_note, bio, updated_at)
  on public.profiles to authenticated;
