-- Thửa ruộng / vườn của chủ ruộng và kế hoạch mùa vụ
create type public.plot_status as enum ('growing', 'harvested');

create table public.plots (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,                -- ví dụ "Ruộng sau nhà"
  crop text not null,                -- khoá trong src/lib/crops.ts
  area numeric(8,2),                 -- diện tích
  area_unit text not null default 'cong' check (area_unit in ('cong', 'ha', 'm2')),
  start_date date not null,          -- ngày sạ / trồng / xử lý ra hoa
  harvest_date date not null,        -- dự kiến thu hoạch (chủ ruộng chỉnh được)
  done_tasks text[] not null default '{}',
  lat double precision,
  lng double precision,
  note text,
  status public.plot_status not null default 'growing',
  created_at timestamptz not null default now(),
  check (harvest_date >= start_date)
);
create index plots_owner_idx on public.plots (owner_id, status);

alter table public.plots enable row level security;

-- Chỉ chủ ruộng xem và sửa thửa của mình
create policy "plots: chủ xem" on public.plots for select to authenticated using (owner_id = auth.uid());
create policy "plots: chủ thêm" on public.plots for insert to authenticated with check (owner_id = auth.uid());
create policy "plots: chủ sửa" on public.plots for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "plots: chủ xoá" on public.plots for delete to authenticated using (owner_id = auth.uid());
