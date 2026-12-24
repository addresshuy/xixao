/**
 * Phiên bản Điều khoản + Chính sách. Đổi nội dung quan trọng thì tăng phiên bản:
 * người dùng phải đồng ý lại ở lần đăng nhập sau.
 */
export const TERMS_VERSION = "2026-12-24-2";

/** Thông tin đơn vị vận hành, đặt trên Vercel. Chưa đặt thì hai trang ghi rõ app đang chạy thử. */
export const OPERATOR = {
  name: process.env.NEXT_PUBLIC_OPERATOR_NAME || null,
  contact: process.env.NEXT_PUBLIC_OPERATOR_CONTACT || null,
};

export const OPERATOR_TEXT = OPERATOR.name
  ? `${OPERATOR.name} vận hành Xì Xào và chịu trách nhiệm về thông tin cá nhân trong app.`
  : "Xì Xào đang chạy thử. Tên và địa chỉ đơn vị vận hành sẽ được ghi ở đây trước khi mở cho mọi người dùng.";

export const CONTACT_TEXT = OPERATOR.contact
  ? `Liên hệ: ${OPERATOR.contact}.`
  : "Trong lúc chạy thử, cần gì bạn liên hệ người đã mời bạn dùng Xì Xào.";
