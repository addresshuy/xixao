-- Phase 3: vai trò thương lái / nhà thu mua.
-- File riêng vì giá trị enum mới phải được commit trước khi dùng trong policy, hàm (xem 0016).
alter type public.user_role add value if not exists 'buyer';
