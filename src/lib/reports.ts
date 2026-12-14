/** Lý do báo cáo chọn sẵn: chạm 1 cái, ghi thêm nếu muốn. */
export const REPORT_REASONS = [
  { value: "lua_dao", icon: "🚨", label: "Lừa đảo, đòi tiền cọc" },
  { value: "khong_tra_cong", icon: "💸", label: "Làm xong không trả công" },
  { value: "bung_viec", icon: "🏃", label: "Nhận việc rồi bỏ ngang" },
  { value: "sai_thong_tin", icon: "❓", label: "Thông tin sai (giá, chỗ làm...)" },
  { value: "thai_do", icon: "😠", label: "Chửi bới, thái độ xấu" },
  { value: "ep_gia", icon: "📉", label: "Hẹn mua rồi ép giá, bỏ hàng" },
  { value: "hang_kem", icon: "🥀", label: "Hàng không đúng như tin" },
  { value: "chi_sai", icon: "☠️", label: "Chỉ sai cách, dễ gây hại" },
  { value: "tin_rac", icon: "🗑️", label: "Tin rác, quảng cáo" },
  { value: "khac", icon: "✏️", label: "Lý do khác" },
] as const;

export const reasonLabel = (v: string) => {
  const r = REPORT_REASONS.find((x) => x.value === v);
  return r ? `${r.icon} ${r.label}` : v;
};
