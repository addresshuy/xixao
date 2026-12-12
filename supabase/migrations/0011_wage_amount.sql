-- Tiền công dạng số (deploy v1): hiện to rõ "350.000đ / ngày" trên tin và lọc/sắp xếp được.
-- wage_note giữ lại làm ghi chú thêm (bao cơm, trả theo công...).
alter table public.jobs
  add column wage_amount int check (wage_amount is null or (wage_amount >= 1000 and wage_amount <= 100000000)),
  add column wage_unit text check (wage_unit is null or wage_unit in ('ngay', 'buoi', 'gio', 'cong', 'ky', 'tron_goi'));

-- Có số tiền thì phải có đơn vị
alter table public.jobs
  add constraint jobs_wage_pair check ((wage_amount is null) = (wage_unit is null));
