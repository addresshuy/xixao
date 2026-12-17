-- Xì Xào: DỮ LIỆU MẪU (demo) cho cả 4 vai trò, để xem app như người dùng thật.
--
-- • Chạy lại bao nhiêu lần cũng được: đầu file xoá dữ liệu mẫu cũ rồi tạo lại, ngày tháng tính theo hôm nay.
-- • Mọi thứ mẫu đều gắn với 9 tài khoản có id bắt đầu bằng d0000000-0000-4000-8000-…
--   (SĐT 0901000001 … 0901000009). Xoá hết bằng supabase/demo/xoa.sql.
-- • Đăng nhập: thêm các số 84901000001 … 84901000007 vào Test phone numbers của Supabase (Auth → Phone), mã 123456.
-- • Dữ liệu mẫu ở quanh vị trí trung tâm bên dưới (lat0/lng0) và ấp "Ấp Mỹ Thuận", xã Mỹ Thuận, Hòn Đất.

begin;

-- ───────── 0. Xoá dữ liệu mẫu cũ ─────────
create temp table demo_ids on commit drop as
  select id from auth.users where id::text like 'd0000000-0000-4000-8000-%';
delete from public.community_tips where asked_by in (select id from demo_ids) or answer_by in (select id from demo_ids);
delete from public.hamlets h where h.created_by in (select id from demo_ids)
  and not exists (select 1 from public.profiles p where p.hamlet_id = h.id and p.id not in (select id from demo_ids));
delete from auth.users where id in (select id from demo_ids);

do $$
declare
  d date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;  -- hôm nay giờ VN
  lat0 double precision := 10.7994;                          -- tâm khu dữ liệu mẫu
  lng0 double precision := 106.7223;
  h uuid;                                                    -- Ấp Mỹ Thuận
  -- người
  u1 uuid := 'd0000000-0000-4000-8000-000000000001';  -- Chú Bảy Lợi, chủ ruộng, Nông dân giỏi
  u2 uuid := 'd0000000-0000-4000-8000-000000000002';  -- Cô Sáu Hạnh, chủ ruộng (rau, mít)
  u3 uuid := 'd0000000-0000-4000-8000-000000000003';  -- Anh Tư Hùng, người làm
  u4 uuid := 'd0000000-0000-4000-8000-000000000004';  -- Chị Út Mai, người làm
  u5 uuid := 'd0000000-0000-4000-8000-000000000005';  -- Đội máy Năm Phát, đội dịch vụ
  u6 uuid := 'd0000000-0000-4000-8000-000000000006';  -- Ba Tân, thương lái
  u7 uuid := 'd0000000-0000-4000-8000-000000000007';  -- Minh, con chú Bảy ở Sài Gòn (Nhà mình)
  u8 uuid := 'd0000000-0000-4000-8000-000000000008';  -- Chú Chín Đen, chủ ruộng lúa (hàng xóm)
  u9 uuid := 'd0000000-0000-4000-8000-000000000009';  -- Bà Hai Lành, chủ ruộng bắp (hàng xóm)
  -- thửa
  p11 uuid := 'd0000000-0000-4000-8001-000000000011';
  p12 uuid := 'd0000000-0000-4000-8001-000000000012';
  p13 uuid := 'd0000000-0000-4000-8001-000000000013';
  p14 uuid := 'd0000000-0000-4000-8001-000000000014';
  p21 uuid := 'd0000000-0000-4000-8001-000000000021';
  p22 uuid := 'd0000000-0000-4000-8001-000000000022';
  p23 uuid := 'd0000000-0000-4000-8001-000000000023';
  p81 uuid := 'd0000000-0000-4000-8001-000000000081';
  p91 uuid := 'd0000000-0000-4000-8001-000000000091';
  -- tin việc
  j1 uuid := 'd0000000-0000-4000-8002-000000000001';
  j2 uuid := 'd0000000-0000-4000-8002-000000000002';
  j3 uuid := 'd0000000-0000-4000-8002-000000000003';
  j4 uuid := 'd0000000-0000-4000-8002-000000000004';
  j5 uuid := 'd0000000-0000-4000-8002-000000000005';
  j6 uuid := 'd0000000-0000-4000-8002-000000000006';
  j7 uuid := 'd0000000-0000-4000-8002-000000000007';
  j8 uuid := 'd0000000-0000-4000-8002-000000000008';
  j9 uuid := 'd0000000-0000-4000-8002-000000000009';
  -- chợ
  l1 uuid := 'd0000000-0000-4000-8003-000000000001';
  l2 uuid := 'd0000000-0000-4000-8003-000000000002';
  l3 uuid := 'd0000000-0000-4000-8003-000000000003';
  l4 uuid := 'd0000000-0000-4000-8003-000000000004';
  l5 uuid := 'd0000000-0000-4000-8003-000000000005';
  l6 uuid := 'd0000000-0000-4000-8003-000000000006';
  r1 uuid := 'd0000000-0000-4000-8004-000000000001';
  r2 uuid := 'd0000000-0000-4000-8004-000000000002';
  r3 uuid := 'd0000000-0000-4000-8004-000000000003';
  o1 uuid := 'd0000000-0000-4000-8005-000000000001';
  o2 uuid := 'd0000000-0000-4000-8005-000000000002';
  o3 uuid := 'd0000000-0000-4000-8005-000000000003';
  -- bảng tin
  po1 uuid := 'd0000000-0000-4000-8006-000000000001';
  po2 uuid := 'd0000000-0000-4000-8006-000000000002';
  po3 uuid := 'd0000000-0000-4000-8006-000000000003';
  po4 uuid := 'd0000000-0000-4000-8006-000000000004';
  po5 uuid := 'd0000000-0000-4000-8006-000000000005';
  po6 uuid := 'd0000000-0000-4000-8006-000000000006';
  a1 uuid := 'd0000000-0000-4000-8007-000000000001';
  a2 uuid := 'd0000000-0000-4000-8007-000000000002';
  hp1 uuid := 'd0000000-0000-4000-8008-000000000001';
  sh1 uuid := 'd0000000-0000-4000-8009-000000000001';
  it1 uuid := 'd0000000-0000-4000-8009-000000000011';
  it2 uuid := 'd0000000-0000-4000-8009-000000000012';
  it3 uuid := 'd0000000-0000-4000-8009-000000000013';
  sg1 uuid := 'd0000000-0000-4000-800a-000000000001';
  c2 bigint;
  i int;
  a uuid;
  k int;
begin
  -- ───────── 1. Tài khoản (đăng nhập bằng SĐT) ─────────
  insert into auth.users (instance_id, id, aud, role, phone, phone_confirmed_at, raw_app_meta_data, raw_user_meta_data,
                          created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change,
                          phone_change, phone_change_token, email_change_token_current, reauthentication_token, is_sso_user, is_anonymous)
  select '00000000-0000-0000-0000-000000000000', x.id, 'authenticated', 'authenticated', x.phone, now(),
         '{"provider":"phone","providers":["phone"]}', '{}', now() - interval '20 days', now(), '', '', '', '', '', '', '', '', false, false
    from (values (u1, '84901000001'), (u2, '84901000002'), (u3, '84901000003'), (u4, '84901000004'), (u5, '84901000005'),
                 (u6, '84901000006'), (u7, '84901000007'), (u8, '84901000008'), (u9, '84901000009')) x(id, phone);
  insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  select u.phone, u.id, jsonb_build_object('sub', u.id::text, 'phone', u.phone, 'phone_verified', true), 'phone', now(), now(), now()
    from auth.users u where u.id::text like 'd0000000-0000-4000-8000-%';
  -- (profiles được trigger on_auth_user_created tạo sẵn)

  -- Ấp: dùng ấp có sẵn cùng tên trong xã, chưa có thì tạo
  select id into h from public.hamlets where commune_key = lower(trim('Mỹ Thuận')) and name_key = public.hamlet_key('Ấp Mỹ Thuận');
  if h is null then
    insert into public.hamlets (name, commune, district, created_by) values ('Ấp Mỹ Thuận', 'Mỹ Thuận', 'Hòn Đất', u1) returning id into h;
  end if;

  update public.profiles p set
    role = x.role::public.user_role, full_name = x.name, district = 'Hòn Đất', commune = x.commune,
    lat = lat0 + x.dlat, lng = lng0 + x.dlng, bio = x.bio, hamlet_id = case when x.in_hamlet then h end,
    terms_version = '2026-12', terms_accepted_at = now() - interval '20 days', created_at = now() - interval '20 days'
  from (values
    (u1, 'farmer', 'Chú Bảy Lợi', 'Mỹ Thuận', 0.008, -0.006, true, 'Trồng lúa với xoài cát Hòa Lộc hơn 20 năm. Ai cần hỏi chuyện vườn cứ nhắn.'),
    (u2, 'farmer', 'Cô Sáu Hạnh', 'Mỹ Thuận', -0.006, 0.009, true, 'Làm rau cải, rau muống với vườn mít Thái.'),
    (u3, 'worker', 'Anh Tư Hùng', 'Mỹ Thuận', 0.004, 0.012, true, 'Nhận gặt lúa, phun thuốc, sạ lúa. Có xe máy, đi xa được.'),
    (u4, 'worker', 'Chị Út Mai', 'Mỹ Thuận', -0.011, -0.004, true, 'Hái rau, hái trái, cuốc liếp. Có nhóm 4 chị em nhận khoán.'),
    (u5, 'service', 'Đội máy Năm Phát', 'Mỹ Lâm', 0.03, 0.018, false, 'Máy gặt Kubota DC-70, drone phun thuốc, máy cày. Gọi trước 2 ngày.'),
    (u6, 'buyer', 'Ba Tân (vựa trái cây)', 'Thị trấn Hòn Đất', -0.022, 0.015, false, 'Vựa thu mua xoài, mít, khoai lang, lúa. Cân tại vườn, trả tiền liền.'),
    (u7, 'buyer', 'Minh (con chú Bảy)', 'Mỹ Thuận', 0.0085, -0.0055, false, 'Con chú Bảy Lợi, làm ở Sài Gòn, gom đơn hàng nhà cho đồng nghiệp.'),
    (u8, 'farmer', 'Chú Chín Đen', 'Mỹ Thuận', 0.014, 0.003, true, 'Ruộng lúa 2 hecta ngoài đồng Mỹ Thuận.'),
    (u9, 'farmer', 'Bà Hai Lành', 'Mỹ Thuận', -0.003, -0.014, true, 'Trồng bắp nếp, rau màu.')
  ) x(id, role, name, commune, dlat, dlng, in_hamlet, bio)
  where p.id = x.id;

  -- Chi tiết theo vai trò
  update public.profiles set expert = true, expert_locked = true, expert_note = 'Trồng xoài cát Hòa Lộc 20 năm, ruộng lúa năng suất cao',
         expert_crops = '{xoai,lua}', solved_count = 3, helped_count = 5, is_helper = true,
         mood = 'gia_cao', mood_note = 'Xoài cát năm nay trái đẹp', mood_at = now() - interval '3 hours'
   where id = u1;
  update public.profiles set mood = 'sau_ray', mood_note = 'Cải bị sâu tơ cắn lủng lá', mood_at = now() - interval '5 hours' where id = u2;
  update public.profiles set skills = '{gat_lua,phun_thuoc,cay_lua,khuan_vac}', has_tools = true, experience_years = 8,
         specialties = '{"Cắt lúa lẹ","Phun thuốc đều tay","Có xe máy chở hàng"}', price_note = '300k/ngày, bao cơm trưa',
         mood = 'ranh_tay', mood_note = 'Tuần này rảnh, gọi liền', mood_at = now() - interval '2 hours'
   where id = u3;
  update public.profiles set skills = '{hai_rau,hai_trai,cuoc_liep,viec_chung}', has_tools = true, experience_years = 5,
         specialties = '{"Lặt rau nhanh","Bó rau đẹp","Leo cây hái trái"}', price_note = '250k/ngày hoặc khoán theo ký',
         mood = 'nhan_khoan', mood_at = now() - interval '6 hours'
   where id = u4;
  update public.profiles set machine_types = '{may_gat,drone,may_cay}', machine_count = 3, service_radius_km = 25,
         price_note = 'Gặt 2,2 triệu/ha; drone 30k/công; cày 150k/công'
   where id = u5;
  update public.profiles set buy_crops = '{xoai,mit,khoai_lang,lua}', vehicles = '{xe_tai,ghe}', pay_terms = '{tien_mat,chuyen_khoan,coc}',
         buy_radius_km = 50
   where id = u6;
  update public.profiles set buy_crops = '{xoai,khoai_lang}', vehicles = '{xe_may}', pay_terms = '{chuyen_khoan}' where id = u7;

  -- ───────── 2. Thửa ruộng, kế hoạch mùa vụ, chi phí ─────────
  insert into public.plots (id, owner_id, name, crop, crop_name, crop_icon, area, area_unit, start_date, harvest_date, done_tasks,
                            lat, lng, note, price_per_kg, price_date, expected_kg, variety, created_at) values
    (p11, u1, 'Ruộng lúa sau nhà', 'lua', null, null, 15, 'cong', d - 25, d + 70, '{lam_dat,sa,bon1,dam,bon2}',
     lat0 + 0.009, lng0 - 0.007, 'Vụ Đông Xuân', 7300, d - 1, 10500,
     '{"name":"Đài Thơm 8","company":"Lộc Trời","traits":["Thơm","Dẻo","Hạt dài"],"dishes":["Cơm trắng","Cơm tấm"],"seed_price":18000,"seed_qty":"1 kg"}', now() - interval '30 days'),
    (p12, u1, 'Vườn xoài cát Hòa Lộc', 'xoai', null, null, 8, 'cong', d - 95, d + 17, '{xu_ly,phun_bong,bon_trai,bao,bon2}',
     lat0 + 0.0075, lng0 - 0.0045, 'Bao trái bằng túi giấy 2 lớp', 45000, d, 6000,
     '{"name":"Cát Hòa Lộc","company":null,"traits":["Ngọt","Thơm","Thịt dày"],"dishes":["Ăn chín","Sinh tố"],"seed_price":null,"seed_qty":null}', now() - interval '96 days'),
    (p13, u1, 'Liếp rau muống', 'rau_muong', null, null, 2, 'cong', d - 20, d + 7, '{liep,gieo,bon1,bon2}',
     lat0 + 0.0082, lng0 - 0.0058, null, 9000, d - 2, 3000, null, now() - interval '24 days'),
    (p14, u1, 'Đất khoai lang mé kinh', 'khoai_lang', null, null, 5, 'cong', d - 112, d + 3, '{liep,trong,bon1,vun,bon2,phun}',
     lat0 + 0.0095, lng0 - 0.0035, 'Khoai tím Nhật', 9000, d, 10000,
     '{"name":"Tím Nhật","company":null,"traits":["Bở","Ngọt"],"dishes":["Khoai luộc","Khoai nướng"],"seed_price":null,"seed_qty":null}', now() - interval '118 days'),
    (p21, u2, 'Liếp cải ngọt', 'cai', null, null, 3, 'cong', d - 18, d + 17, '{liep,gieo,tia}',
     lat0 - 0.0055, lng0 + 0.0085, null, 12000, d - 1, 5400, null, now() - interval '22 days'),
    (p22, u2, 'Vườn mít Thái', 'mit', null, null, 6, 'cong', d - 100, d + 35, '{tia,bao,bon,phun}',
     lat0 - 0.0065, lng0 + 0.0095, 'Mít Thái siêu sớm', 22000, d - 3, 9000, null, now() - interval '102 days'),
    (p23, u2, 'Thanh long ruột đỏ', 'khac', 'Thanh long', '🐉', 4, 'cong', d - 60, d + 30, '{}',
     lat0 - 0.006, lng0 + 0.0075, null, null, null, 4000, null, now() - interval '62 days'),
    (p81, u8, 'Ruộng lúa đồng trên', 'lua', null, null, 20, 'cong', d - 60, d + 35, '{lam_dat,sa,bon1,dam,bon2,bon_dong,phun_ray}',
     lat0 + 0.015, lng0 + 0.004, null, 7200, d, 14000, '{"name":"OM 18","company":null,"traits":["Cứng cây"],"dishes":[],"seed_price":null,"seed_qty":null}', now() - interval '65 days'),
    (p91, u9, 'Bắp nếp sau hè', 'bap', null, null, 3, 'cong', d - 80, d + 10, '{lam_dat,gieo,bon1,vun,bon3,phun}',
     lat0 - 0.0035, lng0 - 0.0135, null, 7000, d, 1500, null, now() - interval '82 days');

  insert into public.plot_costs (plot_id, owner_id, kind, amount, note, spent_on) values
    (p11, u1, 'thue_may', 2250000, 'Cày trục 15 công (Đội máy Năm Phát)', d - 30),
    (p11, u1, 'giong', 3240000, 'Lúa giống Đài Thơm 8, 180 ký', d - 26),
    (p11, u1, 'thue_nguoi', 1800000, 'Sạ lúa 3 người x 2 ngày', d - 25),
    (p11, u1, 'phan', 3600000, 'Ure + DAP đợt 1, đợt 2', d - 5),
    (p11, u1, 'thuoc', 850000, 'Thuốc cỏ, ốc', d - 20),
    (p12, u1, 'phan', 4200000, 'Phân bón nuôi trái', d - 60),
    (p12, u1, 'thuoc', 2600000, 'Phòng thán thư, ruồi đục trái', d - 75),
    (p12, u1, 'thue_nguoi', 2100000, 'Bao trái 3 người', d - 45),
    (p12, u1, 'khac', 1400000, 'Túi bao trái 7.000 cái', d - 46),
    (p13, u1, 'giong', 450000, 'Hạt rau muống', d - 20),
    (p13, u1, 'phan', 380000, null, d - 12),
    (p14, u1, 'giong', 1900000, 'Dây khoai tím Nhật', d - 112),
    (p14, u1, 'phan', 2700000, null, d - 80),
    (p14, u1, 'thue_nguoi', 1200000, 'Lên liếp, vun gốc', d - 85),
    (p21, u2, 'giong', 320000, 'Hạt cải ngọt', d - 18),
    (p21, u2, 'phan', 650000, null, d - 10),
    (p22, u2, 'phan', 2800000, null, d - 50),
    (p22, u2, 'thue_nguoi', 900000, 'Bao trái mít', d - 60),
    (p81, u8, 'thue_may', 3000000, 'Cày trục', d - 63),
    (p81, u8, 'phan', 4800000, null, d - 20);

  -- ───────── 3. Tin việc, người nhận, chấm sao ─────────
  insert into public.jobs (id, owner_id, job_type, work_date, workers_needed, district, commune, lat, lng, wage_note, wage_amount, wage_unit,
                           note, status, plot_id, task_keys, pay_kind, created_at, filled_at) values
    (j1, u1, 'khuan_vac', d + 3, 4, 'Hòn Đất', 'Mỹ Thuận', lat0 + 0.0095, lng0 - 0.0035, null, 300000, 'ngay',
     E'Việc cần làm:\n• Thu hoạch: đào khoai, khuân\nGhi thêm: bao cơm trưa, có nước đá', 'open', p14, '{dao}', 'tien', now() - interval '5 hours', null),
    (j2, u1, 'hai_trai', d + 16, 3, 'Hòn Đất', 'Mỹ Thuận', lat0 + 0.0075, lng0 - 0.0045, null, 350000, 'ngay',
     E'Việc cần làm:\n• Thu hoạch: hái xoài\nGhi thêm: cần người leo cây được, cắt nhẹ tay giữ cuống', 'open', p12, '{hai}', 'tien', now() - interval '1 day', null),
    (j3, u2, 'phun_thuoc', d + 1, 1, 'Hòn Đất', 'Mỹ Thuận', lat0 - 0.0055, lng0 + 0.0085, null, 200000, 'buoi',
     E'Việc cần làm:\n• Phun phòng sâu ăn lá\nGhi thêm: có bình xịt máy sẵn', 'open', p21, '{phun}', 'tien', now() - interval '3 hours', null),
    (j4, u2, 'cuoc_liep', d + 4, 2, 'Hòn Đất', 'Mỹ Thuận', lat0 - 0.006, lng0 + 0.009, null, null, null,
     'Cuốc liếp trồng đợt cải mới, đổi công, bữa nào nhà mình cần tui qua phụ lại', 'open', null, '{}', 'doi_cong', now() - interval '8 hours', null),
    (j5, u8, 'gat_lua', d + 6, 1, 'Hòn Đất', 'Mỹ Thuận', lat0 + 0.015, lng0 + 0.004, null, 4400000, 'tron_goi',
     'Cần máy gặt 2 hecta lúa OM 18, đường vô ruộng xe cuốc vào được', 'open', p81, '{}', 'tien', now() - interval '30 hours', null),
    (j6, u1, 'cay_lua', d - 25, 3, 'Hòn Đất', 'Mỹ Thuận', lat0 + 0.009, lng0 - 0.007, null, 300000, 'ngay',
     E'Việc cần làm:\n• Sạ hoặc cấy lúa', 'done', p11, '{sa}', 'tien', now() - interval '28 days', now() - interval '27 days'),
    (j7, u2, 'hai_rau', d - 10, 2, 'Hòn Đất', 'Mỹ Thuận', lat0 - 0.0055, lng0 + 0.0085, null, 250000, 'ngay',
     'Cắt cải, bó bó 1 ký', 'done', null, '{}', 'tien', now() - interval '12 days', now() - interval '11 days'),
    (j8, u1, 'cay_dat', d - 30, 1, 'Hòn Đất', 'Mỹ Thuận', lat0 + 0.009, lng0 - 0.007, null, 150000, 'cong',
     'Cày trục 15 công chuẩn bị sạ', 'done', p11, '{lam_dat}', 'tien', now() - interval '33 days', now() - interval '32 days'),
    (j9, u2, 'cuoc_liep', d - 14, 1, 'Hòn Đất', 'Mỹ Thuận', lat0 - 0.006, lng0 + 0.009, null, null, null,
     'Lên liếp rau, đổi công', 'done', null, '{}', 'doi_cong', now() - interval '16 days', now() - interval '15 days');

  insert into public.applications (job_id, worker_id, status, via, created_at) values
    (j1, u3, 'pending', 'apply', now() - interval '4 hours'),
    (j1, u4, 'chosen', 'apply', now() - interval '4 hours'),
    (j2, u4, 'pending', 'apply', now() - interval '20 hours'),
    (j3, u3, 'pending', 'apply', now() - interval '1 hour'),
    (j6, u3, 'chosen', 'apply', now() - interval '27 days'),
    (j6, u4, 'chosen', 'apply', now() - interval '27 days'),
    (j7, u4, 'chosen', 'apply', now() - interval '11 days'),
    (j8, u5, 'chosen', 'call', now() - interval '32 days'),
    (j9, u1, 'chosen', 'apply', now() - interval '15 days');

  insert into public.contacts (job_id, from_id, to_id, channel, created_at) values
    (j1, u3, u1, 'call', now() - interval '4 hours'),
    (j5, u5, u8, 'call', now() - interval '20 hours'),
    (j8, u1, u5, 'call', now() - interval '33 days'),
    (j3, u3, u2, 'zalo', now() - interval '1 hour');

  insert into public.ratings (job_id, from_id, to_id, stars, comment, created_at) values
    (j6, u1, u3, 5, 'Sạ đều tay, làm lẹ', now() - interval '24 days'),
    (j6, u1, u4, 5, 'Siêng, tới sớm', now() - interval '24 days'),
    (j7, u2, u4, 4, 'Bó rau đẹp', now() - interval '9 days'),
    (j8, u1, u5, 5, 'Cày kỹ, đúng hẹn', now() - interval '29 days'),
    (j6, u3, u1, 5, 'Chủ vui vẻ, trả công liền', now() - interval '24 days');

  -- Sổ vần công
  insert into public.swap_entries (debtor_id, creditor_id, kind, days, task, job_id, worked_on, created_by, status, created_at) values
    (u2, u1, 'lam', 1, 'Cuốc liếp', j9, d - 14, u2, 'ok', now() - interval '14 days'),
    (u1, u8, 'lam', 2, 'Phụ sạ lúa', null, d - 26, u8, 'ok', now() - interval '26 days'),
    (u9, u1, 'lam', 1, 'Phụ bẻ bắp', null, d - 3, u1, 'pending', now() - interval '3 days');
  insert into public.swap_groups (id, name, hamlet_id, created_by) values (sg1, 'Nhóm sạ lúa xóm trên', h, u8);
  insert into public.swap_group_members (group_id, user_id, work_date, cong, note) values
    (sg1, u8, d - 60, 20, 'Nhà Chín làm trước'),
    (sg1, u1, d - 25, 15, null),
    (sg1, u2, d + 20, 6, 'Vụ sau');

  -- Bà con biết nhà
  insert into public.vouches (from_id, to_id, relations) values
    (u2, u1, '{hang_xom,lam_chung}'), (u8, u1, '{hang_xom,ba_con}'), (u3, u1, '{lam_chung}'), (u6, u1, '{mua_ban}'),
    (u1, u2, '{hang_xom}'), (u9, u2, '{hang_xom}'),
    (u1, u3, '{lam_chung}'), (u2, u3, '{lam_chung}'),
    (u1, u4, '{lam_chung}'), (u2, u4, '{lam_chung,hang_xom}'),
    (u1, u5, '{lam_chung}'), (u8, u5, '{lam_chung}'),
    (u1, u6, '{mua_ban}'),
    (u1, u8, '{hang_xom,ba_con}'), (u1, u9, '{hang_xom}');

  -- ───────── 4. Chợ nông sản ─────────
  insert into public.produce_listings (id, owner_id, plot_id, crop, crop_label, variety, quantity_kg, min_order_kg, price_per_kg,
                                       ready_from, ready_to, quality, note, district, commune, lat, lng, status, created_at) values
    (l1, u1, p14, 'khoai_lang', 'Khoai lang', 'Tím Nhật', 10000, 1000, 9000, d + 3, d + 10, '{nhat_ky,cach_ly,loai_1}',
     'Củ đều 200–400g, đất cát nên vỏ sạch. Cân tại ruộng, xe tải vô tới bờ kinh.', 'Hòn Đất', 'Mỹ Thuận', lat0 + 0.0095, lng0 - 0.0035, 'open', now() - interval '1 day'),
    (l2, u1, p12, 'xoai', 'Xoài', 'Cát Hòa Lộc', 5000, 500, 45000, d + 17, d + 25, '{vietgap,nhat_ky,cach_ly,loai_1}',
     'Bao trái 2 lớp, có nhật ký phân thuốc. Trái 400–600g.', 'Hòn Đất', 'Mỹ Thuận', lat0 + 0.0075, lng0 - 0.0045, 'open', now() - interval '2 days'),
    (l3, u2, p22, 'mit', 'Mít', 'Mít Thái siêu sớm', 4000, 300, null, d + 35, null, '{nhat_ky}',
     'Giá thương lượng, mít bao trái, cắt theo đơn.', 'Hòn Đất', 'Mỹ Thuận', lat0 - 0.0065, lng0 + 0.0095, 'open', now() - interval '6 hours'),
    (l4, u9, p91, 'bap', 'Bắp nếp', 'Nếp tím', 1500, 100, 7000, d + 10, d + 14, '{cach_ly}',
     'Bắp nếp dẻo, trái to.', 'Hòn Đất', 'Mỹ Thuận', lat0 - 0.0035, lng0 - 0.0135, 'open', now() - interval '10 hours'),
    (l5, u2, null, 'cai', 'Cải ngọt', null, 1500, null, 12000, d - 13, d - 11, '{cach_ly,loai_1}',
     null, 'Hòn Đất', 'Mỹ Thuận', lat0 - 0.0055, lng0 + 0.0085, 'sold', now() - interval '16 days');

  insert into public.buy_requests (id, buyer_id, crop, crop_label, variety, quantity_kg, price_min, price_max, need_from, need_to, frequency,
                                   quality_req, quality_note, note, radius_km, district, commune, lat, lng, created_at) values
    (r1, u6, 'xoai', 'Xoài', 'Cát Hòa Lộc', 20000, 40000, 48000, d + 10, d + 40, 'hang_tuan', '{loai_1,cach_ly}',
     'Trái 350–600g, không đốm thán thư, không ruồi đục.', 'Lấy đều mỗi tuần 5 tấn, có cọc trước.', 50, 'Hòn Đất', 'Thị trấn Hòn Đất', lat0 - 0.022, lng0 + 0.015, now() - interval '2 days'),
    (r2, u6, 'khoai_lang', 'Khoai lang', 'Tím Nhật', 30000, 8000, 9500, d + 2, d + 60, 'ca_vu', '{loai_1}',
     'Củ 200g trở lên, không sùng, không bọ hà.', 'Bao tiêu cả vụ cho bà con trong 50 km.', 50, 'Hòn Đất', 'Thị trấn Hòn Đất', lat0 - 0.022, lng0 + 0.015, now() - interval '1 day'),
    (r3, u6, 'lua', 'Lúa', 'Đài Thơm 8', 100000, 7000, 7600, d + 60, d + 80, 'mot_lan', '{}',
     'Độ ẩm dưới 25% khi cân tại ruộng.', 'Có ghe chở tận bờ.', 40, 'Hòn Đất', 'Thị trấn Hòn Đất', lat0 - 0.022, lng0 + 0.015, now() - interval '12 hours');

  insert into public.produce_offers (id, listing_id, request_id, from_id, to_id, buyer_id, farmer_id, price_per_kg, quantity_kg, pickup_date,
                                     terms, status, created_at, decided_at, done_at) values
    (o1, l1, null, u6, u1, u6, u1, 8800, 6000, d + 4, 'Cọc trước 5 triệu, cân tại ruộng, củ trên 200g.', 'pending', now() - interval '3 hours', null, null),
    (o2, null, r1, u1, u6, u6, u1, 46000, 5000, d + 18, 'Giao trái đã lựa loại 1, trả tiền mặt khi cân.', 'accepted', now() - interval '30 hours', now() - interval '20 hours', null),
    (o3, l5, null, u6, u2, u6, u2, 12000, 1500, d - 12, 'Cân tại vườn, chuyển khoản.', 'done', now() - interval '15 days', now() - interval '14 days', now() - interval '12 days');
  insert into public.ratings (offer_id, from_id, to_id, stars, comment, created_at) values
    (o3, u2, u6, 5, 'Cân đúng, trả tiền liền', now() - interval '12 days'),
    (o3, u6, u2, 5, 'Rau đẹp, đúng hẹn', now() - interval '12 days');

  -- Đăng giúp
  insert into public.helped_people (id, helper_id, full_name, relation, phone, commune, lat, lng, consent_at)
    values (hp1, u1, 'Bà Năm Lụa', 'Hàng xóm, không xài điện thoại', null, 'Mỹ Thuận', lat0 + 0.006, lng0 - 0.008, now() - interval '5 days');
  insert into public.produce_listings (id, owner_id, crop, crop_label, quantity_kg, price_per_kg, ready_from, quality, note, district, commune, lat, lng, for_person, created_at)
    values (l6, u1, 'khac', 'Chuối xiêm', 300, 6000, d + 1, '{}', 'Chuối xiêm vườn nhà bà Năm, gọi chú Bảy để coi hàng.', 'Hòn Đất', 'Mỹ Thuận', lat0 + 0.006, lng0 - 0.008, hp1, now() - interval '2 days');
  insert into public.help_requests (from_id, to_id, kind, body, status, created_at)
    values (u9, u1, 'ban', 'Chú Bảy đăng giùm tui 1 tấn rưỡi bắp nếp nha, tui không rành bấm.', 'done', now() - interval '12 hours'),
           (u9, u1, 'viec', 'Kiếm giùm tui 2 người bẻ bắp tuần sau.', 'open', now() - interval '2 hours');

  -- ───────── 5. Sổ thu chi (người làm, đội máy, thương lái) ─────────
  insert into public.money_entries (owner_id, dir, kind, amount, note, spent_on, ref) values
    (u3, 'thu', 'cong_ngoai', 1200000, 'Gặt lúa cho chú Chín 4 ngày (ngoài app)', d - 4, null),
    (u3, 'thu', 'cong_ngoai', 600000, 'Phun thuốc cho nhà ông Tám 2 buổi', d - 2, null),
    (u3, 'chi', 'xang', 180000, 'Đổ xăng đi làm', d - 8, null),
    (u3, 'chi', 'dung_cu', 350000, 'Mua bình xịt, khẩu trang', d - 6, null),
    (u4, 'thu', 'cong_ngoai', 750000, 'Hái ớt cho cô Ba 3 ngày', d - 5, null),
    (u4, 'chi', 'an_uong', 120000, null, d - 5, null),
    (u5, 'thu', 'lam_may', 2250000, 'Cày trục ruộng chú Bảy 15 công', d - 30, j8),
    (u5, 'thu', 'lam_may', 6600000, 'Gặt 3 hecta bên Mỹ Lâm (ngoài app)', d - 9, null),
    (u5, 'chi', 'dau', 1800000, 'Dầu máy gặt', d - 9, null),
    (u5, 'chi', 'sua_may', 1500000, 'Thay sên máy gặt', d - 15, null),
    (u5, 'chi', 'tho_lai', 1000000, 'Trả thợ lái 2 ngày', d - 9, null),
    (u6, 'chi', 'xe_cho', 800000, 'Xe chở 1,5 tấn cải lên Sài Gòn', d - 12, o3),
    (u6, 'chi', 'boc_xep', 300000, null, d - 12, o3),
    (u6, 'thu', 'ban_lai', 22500000, 'Bán lại cho chợ đầu mối Bình Điền', d - 11, o3),
    (u6, 'chi', 'mua_ngoai', 15000000, 'Mua 1 tấn xoài ở Cao Lãnh (ngoài app)', d - 7, null),
    (u6, 'thu', 'ban_lai', 19000000, 'Bán xoài Cao Lãnh', d - 5, null);

  -- ───────── 6. Bảng tin xóm, sổ tay kinh nghiệm ─────────
  insert into public.posts (id, author_id, kind, body, crop, crop_label, pest_key, district, commune, lat, lng, status, created_at) values
    (po1, u2, 'hoi', 'Cải ngọt nhà tui bị sâu tơ cắn lủng lá hết trơn, phun 2 lần rồi mà không hết. Bà con có cách nào chỉ giùm?',
     'cai', 'Cải xanh / cải ngọt', 'sau-to', 'Hòn Đất', 'Mỹ Thuận', lat0 - 0.0055, lng0 + 0.0085, 'open', now() - interval '5 hours'),
    (po2, u8, 'hoi', 'Lúa 40 ngày thấy rầy nâu dưới gốc nhiều, khoảng chục con một bụi. Phun liền hay chờ thêm?',
     'lua', 'Lúa', 'ray-nau', 'Hòn Đất', 'Mỹ Thuận', lat0 + 0.015, lng0 + 0.004, 'solved', now() - interval '6 days'),
    (po3, u1, 'khoe_mua', 'Xoài cát năm nay trái đẹp, bao trái kỹ nên ít bị ruồi đục. Khoảng nửa tháng nữa cắt, thương lái nào cần thì nhắn tui.',
     'xoai', 'Xoài', null, 'Hòn Đất', 'Mỹ Thuận', lat0 + 0.0075, lng0 - 0.0045, 'open', now() - interval '1 day'),
    (po4, u1, 'kinh_nghiem', 'Sạ thưa 12 ký/công thay vì 20 ký: lúa ít bệnh, cứng cây, đỡ tiền giống mà năng suất không thua. Vụ rồi nhà tui được 750 ký/công.',
     'lua', 'Lúa', null, 'Hòn Đất', 'Mỹ Thuận', lat0 + 0.009, lng0 - 0.007, 'open', now() - interval '3 days'),
    (po5, u5, 'rao_vat', 'Đội máy Năm Phát nhận gặt lúa, drone phun thuốc khu Mỹ Thuận, Mỹ Lâm. Máy mới, gặt sạch, không rơi hột. Gọi trước 2 ngày.',
     null, null, null, 'Hòn Đất', 'Mỹ Lâm', lat0 + 0.03, lng0 + 0.018, 'open', now() - interval '2 days'),
    (po6, u9, 'hoi', 'Bắp nếp 30 ngày bị sâu đục đọt, lá thủng lỗ chỗ. Có phải sâu keo mùa thu không bà con?',
     'bap', 'Bắp', 'sau-keo-mua-thu', 'Hòn Đất', 'Mỹ Thuận', lat0 - 0.0035, lng0 - 0.0135, 'open', now() - interval '9 hours');

  insert into public.post_comments (post_id, author_id, body, created_at) values
    (po1, u1, 'Cô Sáu phun lúc chiều mát, luân phiên thuốc gốc Abamectin với Emamectin, đừng xài 1 loại hoài. Nhổ sạch cỏ quanh liếp nữa.', now() - interval '4 hours'),
    (po1, u8, 'Tui giăng lưới mùng che liếp, đỡ nhiều lắm.', now() - interval '3 hours'),
    (po3, u6, 'Tui lấy hết, chú Bảy để giá tui nha. Đã gửi giá trong chợ.', now() - interval '20 hours'),
    (po3, u2, 'Xoài đẹp quá chú ơi', now() - interval '18 hours'),
    (po6, u1, 'Đúng sâu keo mùa thu rồi bà Hai. Phun lúc sâu còn nhỏ, xịt thẳng vô nõn bắp, sáng sớm hoặc chiều mát.', now() - interval '7 hours'),
    (po4, u3, 'Hay quá chú, để tui nói nhà tui làm thử.', now() - interval '2 days');
  insert into public.post_comments (post_id, author_id, body, is_solution, created_at)
    values (po2, u1, 'Chục con một bụi là chưa tới ngưỡng, chưa cần phun. Thăm đồng 3 ngày một lần, khi trên 3 con mỗi tép thì mới phun thuốc đặc trị rầy, phun sát gốc. Rút nước bớt cho ruộng khô vài bữa.', true, now() - interval '6 days')
    returning id into c2;
  insert into public.community_tips (post_id, comment_id, crop, crop_label, pest_key, title, question, answer, asked_by, answer_by, helped_count, created_at)
    values (po2, c2, 'lua', 'Lúa', 'ray-nau', 'Rầy nâu lúa 40 ngày: khi nào mới cần phun',
            'Lúa 40 ngày thấy rầy nâu dưới gốc nhiều, khoảng chục con một bụi. Phun liền hay chờ thêm?',
            'Chục con một bụi là chưa tới ngưỡng, chưa cần phun. Thăm đồng 3 ngày một lần, khi trên 3 con mỗi tép thì mới phun thuốc đặc trị rầy, phun sát gốc. Rút nước bớt cho ruộng khô vài bữa.',
            u8, u1, 4, now() - interval '5 days');

  insert into public.post_likes (post_id, user_id)
  select p, u from unnest(array[po3, po3, po3, po3, po3, po4, po4, po4, po2, po2, po1, po5, po6]) with ordinality t(p, n)
    join unnest(array[u2, u3, u6, u8, u9, u2, u8, u3, u1, u9, u4, u1, u2]) with ordinality s(u, m) on n = m;

  -- ───────── 7. Báo nhanh ─────────
  insert into public.alerts (id, author_id, kind, body, measure, crop, pest_key, price, lat, lng, commune, district, hamlet_id, status,
                             yes_count, no_count, expires_at, confirmed_at, created_at) values
    (a1, u8, 'man', 'Nước kinh Mỹ Thuận đo sáng nay 2,5‰, bà con đừng bơm vô ruộng lúa.', 2.5, null, null, null,
     lat0 + 0.014, lng0 + 0.003, 'Mỹ Thuận', 'Hòn Đất', h, 'confirmed', 3, 0, now() + interval '60 hours', now() - interval '8 hours', now() - interval '12 hours'),
    (a2, u2, 'sau', 'Sâu tơ phá cải dữ lắm, bà con trồng cải coi chừng.', null, 'cai', 'sau-to', null,
     lat0 - 0.0055, lng0 + 0.0085, 'Mỹ Thuận', 'Hòn Đất', h, 'pending', 2, 0, now() + interval '67 hours', null, now() - interval '5 hours');
  insert into public.alerts (author_id, kind, body, crop, price, lat, lng, commune, district, hamlet_id, created_at) values
    (u9, 'gia', 'Thương lái trả bắp nếp còn 5.500đ/ký, bà con đừng bán vội.', 'bap', 5500, lat0 - 0.0035, lng0 - 0.0135, 'Mỹ Thuận', 'Hòn Đất', h, now() - interval '20 hours'),
    (u1, 'thoi_tiet', 'Chiều nay mây đen kéo tới, bà con lo gom lúa với khoai đang phơi.', null, null, lat0 + 0.008, lng0 - 0.006, 'Mỹ Thuận', 'Hòn Đất', h, now() - interval '2 hours');
  insert into public.alert_votes (alert_id, user_id, yes, measure, lat, lng, hamlet_id, commune, created_at) values
    (a1, u1, true, 2.3, lat0 + 0.008, lng0 - 0.006, h, 'Mỹ Thuận', now() - interval '10 hours'),
    (a1, u2, true, 2.8, lat0 - 0.006, lng0 + 0.009, h, 'Mỹ Thuận', now() - interval '8 hours'),
    (a2, u9, true, null, lat0 - 0.003, lng0 - 0.014, h, 'Mỹ Thuận', now() - interval '3 hours');

  -- ───────── 8. Giá tham khảo 8 ngày qua (có tăng/giảm so với hôm qua) ─────────
  for i in 0..7 loop
    k := 0;
    foreach a in array array[u1, u2, u8, u9, u6] loop
      k := k + 1;
      insert into public.price_reports (author_id, crop, variety, price_per_kg, report_date, district, commune, lat, lng, created_at)
      select a, c.crop, c.variety,
             (round(c.base * (1 + 0.04 * sin(i * 1.3 + k) + c.trend * (7 - i)) / 100) * 100)::int,
             d - i, 'Hòn Đất', 'Mỹ Thuận', lat0 + 0.004 * k - 0.01, lng0 - 0.003 * k + 0.008, now() - make_interval(days => i)
        from (values ('lua', 'Đài Thơm 8', 7300, 0.004, array[1, 3, 5]),
                     ('xoai', 'Cát Hòa Lộc', 44000, 0.006, array[1, 5]),
                     ('khoai_lang', 'Tím Nhật', 8800, -0.008, array[1, 4, 5]),
                     ('bap', 'Nếp', 6500, -0.01, array[4, 2]),
                     ('rau_muong', null, 9500, 0.0, array[2, 1]),
                     ('cai', 'Cải ngọt', 12000, 0.012, array[2, 4]),
                     ('mit', 'Mít Thái', 22000, -0.005, array[2, 5]),
                     ('thanh_long', 'Ruột đỏ', 15000, 0.01, array[2, 3])) c(crop, variety, base, trend, who)
       where k = any (c.who) and (i < 6 or k <> 4);
    end loop;
  end loop;

  -- ───────── 9. Nhà mình (con em xa) ─────────
  insert into public.family_links (parent_id, child_id, can_edit, created_at) values (u1, u7, true, now() - interval '10 days');
  insert into public.money_entries (owner_id, dir, kind, amount, note, spent_on) values
    (u7, 'chi', 'gop_nha', 2000000, 'Góp tiền mua phân cho ba', d - 6),
    (u1, 'thu', 'gop_nha', 2000000, 'Minh gửi tiền mua phân', d - 6);
  insert into public.family_shops (id, owner_id, parent_id, code, title, ship_date, pickup, status, created_at)
    values (sh1, u7, u1, 'demo7bay', 'Xoài, khoai nhà ba Bảy – đợt cuối tháng', d + 18, 'Lấy ở sảnh chung cư, Bình Thạnh', 'open', now() - interval '2 days');
  insert into public.family_shop_items (id, shop_id, name, unit, price, plot_id, seller, sort) values
    (it1, sh1, 'Xoài cát Hòa Lộc', 'ký', 70000, p12, null, 0),
    (it2, sh1, 'Khoai lang tím Nhật', 'ký', 25000, p14, null, 1),
    (it3, sh1, 'Mít Thái', 'ký', 35000, p22, 'Cô Sáu (hàng xóm)', 2);
  insert into public.family_orders (shop_id, buyer_name, buyer_phone, lines, total, paid, created_at) values
    (sh1, 'Chị Lan (cùng công ty)', '0901000201',
     jsonb_build_array(jsonb_build_object('item', it1, 'name', 'Xoài cát Hòa Lộc', 'unit', 'ký', 'qty', 3, 'price', 70000),
                       jsonb_build_object('item', it2, 'name', 'Khoai lang tím Nhật', 'unit', 'ký', 'qty', 2, 'price', 25000)),
     260000, true, now() - interval '1 day'),
    (sh1, 'Anh Khoa', '0901000202',
     jsonb_build_array(jsonb_build_object('item', it1, 'name', 'Xoài cát Hòa Lộc', 'unit', 'ký', 'qty', 5, 'price', 70000)),
     350000, false, now() - interval '5 hours');
end $$;

-- Vườn mẫu cho thương lái thấy ngày thu (chợ → Sắp thu, migration 0027)
update public.plots set share_harvest = true
 where owner_id::text like 'd0000000-0000-4000-8000-%' and status = 'growing';

commit;
