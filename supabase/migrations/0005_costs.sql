-- Chi phí bỏ ra cho từng thửa: thuê người, giống, phân, thuốc, xăng bơm nước, công nhà...
create table public.plot_costs (
  id uuid primary key default gen_random_uuid(),
  plot_id uuid not null references public.plots (id) on delete cascade,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('thue_nguoi', 'thue_may', 'giong', 'phan', 'thuoc', 'xang_nuoc', 'cong_nha', 'khac')),
  amount bigint not null check (amount >= 0 and amount <= 100000000000), -- đồng
  note text check (note is null or char_length(note) <= 120),
  spent_on date not null default current_date,
  created_at timestamptz not null default now()
);
create index plot_costs_plot_idx on public.plot_costs (plot_id, spent_on);

alter table public.plot_costs enable row level security;
create policy "costs: chủ xem" on public.plot_costs for select to authenticated using (owner_id = auth.uid());
create policy "costs: chủ thêm" on public.plot_costs for insert to authenticated
  with check (owner_id = auth.uid() and exists (select 1 from public.plots p where p.id = plot_id and p.owner_id = auth.uid()));
create policy "costs: chủ xoá" on public.plot_costs for delete to authenticated using (owner_id = auth.uid());
