export type Role = "farmer" | "worker" | "service" | "buyer";

export const ROLES: { value: Role; icon: string; title: string; desc: string }[] = [
  { value: "farmer", icon: "🌾", title: "Chủ ruộng / chủ vườn", desc: "Tôi cần thuê người làm hoặc đội máy" },
  { value: "worker", icon: "🧑‍🌾", title: "Người lao động", desc: "Tôi muốn tìm việc làm gần nhà" },
  { value: "service", icon: "🚜", title: "Đội dịch vụ", desc: "Tôi có máy gặt, drone, máy cày" },
  { value: "buyer", icon: "🛻", title: "Thương lái / nhà thu mua", desc: "Tôi cần mua nông sản tận ruộng, tận vườn" },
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
  { value: "viec_chung", icon: "🧑‍🌾", label: "Việc đồng áng (bón phân, làm cỏ, tưới...)" },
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
export function nextStepFor(profile: { role: Role | null; full_name: string | null; is_banned?: boolean | null } | null) {
  if (profile?.is_banned) return "/bi-khoa";
  if (!profile?.role) return "/chon-vai-tro";
  if (!profile.full_name) return "/ho-so";
  return "/trang-chu";
}

export const JOB_STATUS_LABEL: Record<string, string> = {
  open: "Đang tìm người",
  filled: "Đã đủ người",
  done: "Đã xong",
  hidden: "Đã ẩn",
  expired: "Đã qua ngày",
};

export function skillLabel(value: string) {
  const s = SKILLS.find((x) => x.value === value);
  return s ? `${s.icon} ${s.label}` : value;
}

/** Ngày hôm nay theo giờ Việt Nam, dạng YYYY-MM-DD. */
export function todayVN(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(d);
}

export function formatDateVN(iso: string) {
  const [y, m, d] = iso.split("-");
  if (iso === todayVN()) return "Hôm nay";
  if (iso === todayVN(1)) return "Ngày mai";
  return `${d}/${m}/${y}`;
}

/** "84912345678" hoặc "+84912345678" → "0912345678" */
export function localPhone(phone: string) {
  return "0" + phone.replace(/^\+?84/, "");
}
