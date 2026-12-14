-- Sổ thu chi cá nhân cho người làm thuê, đội máy, thương lái (nông dân đã có chi phí theo thửa).
-- Các khoản tự ghi thêm ngoài những gì app tự tính (tiền công việc được chọn, tiền mua hàng trên chợ).
-- ref: khoản gắn vào 1 lô / 1 việc để tính lời lỗ riêng: thương lái = id đơn mua (produce_offers),
-- người làm = id việc (jobs), đội máy = id khoản "tiền làm máy" (chính bảng này). Server kiểm tra quyền khi ghi.
create table public.money_entries (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  dir text not null check (dir in ('thu', 'chi')),
  kind text not null check (kind ~ '^[a-z_]{1,30}$'),
  amount bigint not null check (amount > 0 and amount <= 100000000000), -- đồng
  note text check (note is null or char_length(note) <= 120),
  spent_on date not null default current_date,
  ref uuid,
  created_at timestamptz not null default now()
);
create index money_entries_owner_idx on public.money_entries (owner_id, spent_on desc);
create index money_entries_ref_idx on public.money_entries (ref) where ref is not null;

alter table public.money_entries enable row level security;
create policy "money: tự xem" on public.money_entries for select to authenticated using (owner_id = (select auth.uid()));
create policy "money: tự thêm" on public.money_entries for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "money: tự xoá" on public.money_entries for delete to authenticated using (owner_id = (select auth.uid()));
