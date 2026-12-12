/**
 * Phiên bản Điều khoản + Chính sách. Đổi nội dung quan trọng thì tăng phiên bản:
 * người dùng phải đồng ý lại ở lần đăng nhập sau.
 */
export const TERMS_VERSION = "2026-12";

/** Thông tin đơn vị vận hành, đặt trên Vercel. Thiếu thì trang chính sách hiện chỗ trống để điền. */
export const OPERATOR = {
  name: process.env.NEXT_PUBLIC_OPERATOR_NAME || "[Tên cá nhân / đơn vị vận hành Xì Xào]",
  contact: process.env.NEXT_PUBLIC_OPERATOR_CONTACT || "[Số điện thoại hoặc email liên hệ]",
};
