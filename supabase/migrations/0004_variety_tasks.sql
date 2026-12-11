-- Giống cây của thửa: {name, company, traits[], dishes[], seed_price (đồng), seed_qty}
alter table public.plots
  add column variety jsonb check (variety is null or (jsonb_typeof(variety) = 'object' and pg_column_size(variety) < 4000));

-- Tin việc gắn với thửa và các việc trong kế hoạch (1 người làm nhiều việc)
alter table public.jobs
  add column plot_id uuid references public.plots (id) on delete set null,
  add column task_keys text[] not null default '{}' check (cardinality(task_keys) <= 20);
