export type Role = "farmer" | "worker" | "service" | "buyer" | "hauler" | "dealer";

export const ROLES: { value: Role; icon: string; title: string; desc: string }[] = [
  { value: "farmer", icon: "🌾", title: "Nông dân", desc: "Tôi có ruộng, có vườn: bán nông sản, thuê người làm" },
  { value: "worker", icon: "🧑‍🌾", title: "Người làm thuê", desc: "Tôi tìm việc gần nhà, rảnh thì đi làm thêm, vần công" },
  { value: "service", icon: "🚜", title: "Đội dịch vụ", desc: "Tôi có máy gặt, drone, máy cày" },
  { value: "buyer", icon: "🛻", title: "Thương lái", desc: "Chợ đầu mối, siêu thị, bách hoá, vựa: mua thẳng của nông dân" },
  { value: "hauler", icon: "🚚", title: "Người có xe", desc: "Tôi chở hàng thuê: xe tải, ba gác, ghe" },
  { value: "dealer", icon: "🏪", title: "Đại lý vật tư", desc: "Tôi bán phân bón, thuốc, nông cụ, đồ bảo hộ" },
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

/** Ba vai trò lớn hiện trước; người có máy, có xe, đại lý nằm bên dưới. */
export const MAIN_ROLES: Role[] = ["worker", "farmer", "buyer"];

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
  return s?.label ?? value;
}

/** Ngày hôm nay theo giờ Việt Nam, dạng YYYY-MM-DD. */
export function todayVN(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(d);
}

/** Cộng (trừ) ngày trên chuỗi YYYY-MM-DD. */
export function addDays(iso: string, n: number) {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** "Thứ Sáu", "Chủ nhật" */
export function weekdayVN(iso: string) {
  return ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"][new Date(iso + "T00:00:00Z").getUTCDay()];
}

/** "23/12" */
export const dayMonth = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

/** "Hôm nay", "Ngày mai", "Thứ Sáu 25/12"; ngày cách hơn nửa năm thì ghi thêm năm. */
export function formatDateVN(iso: string) {
  const today = todayVN();
  if (iso === today) return "Hôm nay";
  if (iso === todayVN(1)) return "Ngày mai";
  if (Math.abs(Date.parse(iso) - Date.parse(today)) > 180 * 86_400_000) return `${dayMonth(iso)}/${iso.slice(0, 4)}`;
  return `${weekdayVN(iso)} ${dayMonth(iso)}`;
}

/** "Ngày mai, thứ Tư 23/12", "Thứ Sáu 25/12" */
export function formatDateFull(iso: string) {
  const s = formatDateVN(iso);
  return /\d/.test(s) ? s : `${s}, ${weekdayVN(iso).toLowerCase()} ${dayMonth(iso)}`;
}

/** "84912345678" hoặc "+84912345678" → "0912345678" */
export function localPhone(phone: string) {
  return "0" + phone.replace(/^\+?84/, "");
}

/** Viết thường chữ đầu để đặt giữa câu, giữ nguyên tên giống: "Lúa OM18" thành "lúa OM18". */
export const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
