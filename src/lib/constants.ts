export type Role = "farmer" | "worker" | "service";

export const ROLES: { value: Role; icon: string; title: string; desc: string }[] = [
  { value: "farmer", icon: "🌾", title: "Chủ ruộng / chủ vườn", desc: "Tôi cần thuê người làm hoặc đội máy" },
  { value: "worker", icon: "🧑‍🌾", title: "Người lao động", desc: "Tôi muốn tìm việc làm gần nhà" },
  { value: "service", icon: "🚜", title: "Đội dịch vụ", desc: "Tôi có máy gặt, drone, máy cày" },
];

export const SKILLS = [
  { value: "gat_lua", icon: "🌾", label: "Gặt lúa" },
  { value: "phun_thuoc", icon: "💧", label: "Phun thuốc" },
  { value: "cay_dat", icon: "🚜", label: "Cày đất" },
  { value: "cuoc_liep", icon: "⛏️", label: "Cuốc liếp" },
  { value: "hai_rau", icon: "🥬", label: "Hái rau" },
  { value: "hai_trai", icon: "🥭", label: "Hái trái cây" },
  { value: "khuan_vac", icon: "📦", label: "Khuân vác" },
  { value: "cay_lua", icon: "🌱", label: "Cấy / sạ lúa" },
] as const;

export const MACHINES = [
  { value: "may_gat", icon: "🌾", label: "Máy gặt đập liên hợp" },
  { value: "drone", icon: "🚁", label: "Drone phun thuốc" },
  { value: "may_cay", icon: "🚜", label: "Máy cày / xới" },
  { value: "may_say", icon: "🔥", label: "Máy sấy lúa" },
  { value: "xe_cho", icon: "🛻", label: "Xe chở nông sản" },
] as const;

/** Chuẩn hoá SĐT Việt Nam về dạng E.164 (+84...). Trả về null nếu không hợp lệ. */
export function normalizeVnPhone(input: string): string | null {
  const digits = input.replace(/[^\d+]/g, "");
  let local: string;
  if (digits.startsWith("+84")) local = digits.slice(3);
  else if (digits.startsWith("84") && digits.length === 11) local = digits.slice(2);
  else if (digits.startsWith("0")) local = digits.slice(1);
  else local = digits;
  if (!/^[35789]\d{8}$/.test(local)) return null;
  return `+84${local}`;
}

/** Trang tiếp theo dựa trên mức độ hoàn thiện hồ sơ. */
export function nextStepFor(profile: { role: Role | null; full_name: string | null } | null) {
  if (!profile?.role) return "/chon-vai-tro";
  if (!profile.full_name) return "/ho-so";
  return "/trang-chu";
}
