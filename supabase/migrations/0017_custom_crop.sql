-- Nông dân tự thêm cây không có trong danh sách (src/lib/crops.ts):
-- plots.crop = 'khac', tên cây và hình (emoji) lưu ở hai cột mới.
alter table public.plots
  add column crop_name text check (crop_name is null or char_length(crop_name) between 1 and 40),
  add column crop_icon text check (crop_icon is null or char_length(crop_icon) <= 16);

alter table public.plots
  add constraint plots_custom_crop_named check (crop <> 'khac' or crop_name is not null);
