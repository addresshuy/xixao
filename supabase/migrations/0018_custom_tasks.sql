-- Lịch việc nông dân tự soạn cho cây tự thêm (crop = 'khac'):
-- mảng [{key, stage, title, day, workers, job}], app kiểm lại khi đọc (src/lib/crops.ts readCustomTasks).
alter table public.plots
  add column custom_tasks jsonb check (
    custom_tasks is null
    or (jsonb_typeof(custom_tasks) = 'array' and jsonb_array_length(custom_tasks) <= 30 and pg_column_size(custom_tasks) <= 8000)
  );
