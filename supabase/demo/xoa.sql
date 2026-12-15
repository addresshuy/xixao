-- Xì Xào: XOÁ HẾT dữ liệu mẫu (tạo bởi supabase/demo/seed.sql).
-- Chỉ đụng tới 9 tài khoản mẫu (id bắt đầu d0000000-0000-4000-8000-…, SĐT 0901000001 … 0901000009)
-- và những gì gắn với họ; dữ liệu của người dùng thật giữ nguyên.

begin;
create temp table demo_ids on commit drop as
  select id from auth.users where id::text like 'd0000000-0000-4000-8000-%';
-- Mẹo trong Sổ tay chỉ "set null" khi xoá người, nên xoá trước
delete from public.community_tips where asked_by in (select id from demo_ids) or answer_by in (select id from demo_ids);
-- Ấp do tài khoản mẫu tạo, nếu không còn người thật nào ở
delete from public.hamlets h where h.created_by in (select id from demo_ids)
  and not exists (select 1 from public.profiles p where p.hamlet_id = h.id and p.id not in (select id from demo_ids));
-- Xoá tài khoản: hồ sơ, thửa, tin việc, chợ, bảng tin, báo nhanh, giá, sổ thu chi, Nhà mình… xoá theo (on delete cascade)
delete from auth.users where id in (select id from demo_ids);
commit;
