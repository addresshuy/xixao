-- Phase 2, US-14/15: hỏi AI về sâu bệnh. Chỉ lưu chữ, không lưu ảnh.
create table public.ai_questions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  plot_id uuid references public.plots(id) on delete set null,
  crop text,
  question text not null default '' check (char_length(question) <= 500),
  had_photo boolean not null default false,
  answer jsonb not null,
  created_at timestamptz not null default now()
);
create index ai_questions_user_time on public.ai_questions (user_id, created_at desc);

alter table public.ai_questions enable row level security;
create policy "ai: tự xem" on public.ai_questions for select to authenticated using (user_id = auth.uid());
create policy "ai: tự thêm" on public.ai_questions for insert to authenticated
  with check (user_id = auth.uid() and not exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_banned));
-- Không cho xoá/sửa: số câu hỏi trong ngày dùng để giới hạn chi phí.
