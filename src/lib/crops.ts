/**
 * Lịch mùa vụ mẫu cho các loại cây phổ biến ở ĐBSCL.
 * Số ngày là mức tham khảo, tuỳ giống, đất và thời tiết; chủ ruộng chỉnh lại ngày thu hoạch được.
 * `day` tính từ ngày bắt đầu (ngày sạ / ngày trồng / ngày xử lý ra hoa).
 */
export type Stage = "cb" | "tr" | "cs" | "rh" | "th";

export type CropTask = {
  key: string;
  /** Giai đoạn; bỏ trống thì đoán theo ngày (xem stageOf). */
  stage?: Stage;
  day: number;
  title: string;
  /** Loại việc tương ứng để bấm "Tìm người" (khớp SKILLS trong constants.ts). */
  job?: string;
  workers?: number;
};

export type Crop = {
  value: string;
  icon: string;
  label: string;
  startLabel: string;
  harvestDays: [number, number];
  /** Sản lượng tham khảo, kg trên 1 công (1.000 m²). */
  yieldPerCong: number;
  /** Gợi ý để chủ ruộng chạm chọn khi ghi giống. */
  traitHints: string[];
  dishHints: string[];
  tasks: CropTask[];
};

export const CROPS: Crop[] = [
  {
    value: "lua",
    icon: "🌾",
    label: "Lúa",
    startLabel: "Ngày sạ / cấy",
    harvestDays: [90, 105],
    yieldPerCong: 700,
    traitHints: ["Thơm", "Dẻo", "Hạt dài", "Cứng cây", "Kháng rầy", "Ngắn ngày"],
    dishHints: ["Cơm trắng", "Cơm tấm", "Bánh xèo", "Bánh canh"],
    tasks: [
      { key: "lam_dat", day: -5, title: "Cày, trục, làm đất", job: "cay_dat" },
      { key: "sa", day: 0, title: "Sạ hoặc cấy lúa", job: "cay_lua", workers: 3 },
      { key: "bon1", day: 8, title: "Bón phân đợt 1" },
      { key: "dam", day: 12, title: "Dặm lúa chỗ thưa", job: "cay_lua", workers: 2 },
      { key: "bon2", day: 20, title: "Bón phân đợt 2" },
      { key: "bon_dong", day: 42, title: "Bón phân đón đòng cho cây lúa" },
      { key: "phun_ray", day: 50, title: "Thăm đồng, phun phòng rầy, đạo ôn", job: "phun_thuoc", workers: 1 },
      { key: "phun_tro", day: 65, title: "Phun bảo vệ lúa trổ", job: "phun_thuoc", workers: 1 },
      { key: "gat", day: 95, title: "Thu hoạch: gặt lúa, thuê máy gặt", job: "gat_lua", workers: 4 },
    ],
  },
  {
    value: "rau_muong",
    icon: "🥬",
    label: "Rau muống",
    startLabel: "Ngày gieo",
    harvestDays: [25, 30],
    yieldPerCong: 1500,
    traitHints: ["Giòn", "Ngọt", "Ra nhiều đọt", "Lá to", "Chịu nóng", "Kháng bệnh"],
    dishHints: ["Xào tỏi", "Canh chua", "Luộc chấm chao", "Gỏi rau muống", "Lẩu"],
    tasks: [
      { key: "liep", day: -3, title: "Cuốc liếp, làm đất", job: "cuoc_liep", workers: 2 },
      { key: "gieo", day: 0, title: "Gieo hạt" },
      { key: "bon1", day: 7, title: "Tưới, bón phân lần 1" },
      { key: "bon2", day: 15, title: "Bón phân lần 2" },
      { key: "cat", day: 27, title: "Thu hoạch: cắt rau", job: "hai_rau", workers: 2 },
    ],
  },
  {
    value: "cai",
    icon: "🥗",
    label: "Cải xanh / cải ngọt",
    startLabel: "Ngày gieo",
    harvestDays: [30, 40],
    yieldPerCong: 1800,
    traitHints: ["Giòn", "Ngọt", "Cay nhẹ", "Lá to", "Chịu nóng"],
    dishHints: ["Xào tỏi", "Nấu canh", "Luộc", "Muối dưa", "Lẩu"],
    tasks: [
      { key: "liep", day: -3, title: "Cuốc liếp, làm đất", job: "cuoc_liep", workers: 2 },
      { key: "gieo", day: 0, title: "Gieo hạt" },
      { key: "tia", day: 8, title: "Tỉa cây, bón phân lần 1" },
      { key: "bon2", day: 16, title: "Bón phân lần 2" },
      { key: "phun", day: 22, title: "Phun phòng sâu ăn lá", job: "phun_thuoc", workers: 1 },
      { key: "thu", day: 35, title: "Thu hoạch cải", job: "hai_rau", workers: 2 },
    ],
  },
  {
    value: "bap",
    icon: "🌽",
    label: "Bắp",
    startLabel: "Ngày gieo",
    harvestDays: [85, 95],
    yieldPerCong: 800,
    traitHints: ["Ngọt", "Dẻo", "Hạt đều", "Trái to", "Cứng cây"],
    dishHints: ["Bắp luộc", "Bắp nướng mỡ hành", "Chè bắp", "Sữa bắp"],
    tasks: [
      { key: "lam_dat", day: -5, title: "Cày, làm đất", job: "cay_dat" },
      { key: "gieo", day: 0, title: "Gieo hạt" },
      { key: "bon1", day: 10, title: "Bón phân lần 1" },
      { key: "vun", day: 22, title: "Làm cỏ, vun gốc, bón lần 2", job: "cuoc_liep", workers: 2 },
      { key: "bon3", day: 40, title: "Bón phân lần 3 (trước trổ cờ)" },
      { key: "phun", day: 45, title: "Phun phòng sâu keo mùa thu", job: "phun_thuoc", workers: 1 },
      { key: "be", day: 90, title: "Thu hoạch: bẻ bắp, khuân về", job: "khuan_vac", workers: 3 },
    ],
  },
  {
    value: "khoai_lang",
    icon: "🍠",
    label: "Khoai lang",
    startLabel: "Ngày trồng",
    harvestDays: [100, 120],
    yieldPerCong: 2000,
    traitHints: ["Bở", "Dẻo", "Ngọt", "Ruột tím", "Ruột vàng"],
    dishHints: ["Khoai luộc", "Khoai nướng", "Chè khoai", "Khoai chiên"],
    tasks: [
      { key: "liep", day: -5, title: "Lên liếp", job: "cuoc_liep", workers: 3 },
      { key: "trong", day: 0, title: "Trồng hom khoai", workers: 2 },
      { key: "bon1", day: 15, title: "Bón phân lần 1" },
      { key: "vun", day: 30, title: "Vun gốc, nhấc dây", job: "cuoc_liep", workers: 2 },
      { key: "bon2", day: 45, title: "Bón phân lần 2" },
      { key: "phun", day: 60, title: "Phun phòng sùng, bọ hà", job: "phun_thuoc", workers: 1 },
      { key: "dao", day: 110, title: "Thu hoạch: đào khoai, khuân", job: "khuan_vac", workers: 4 },
    ],
  },
  {
    value: "xoai",
    icon: "🥭",
    label: "Xoài",
    startLabel: "Ngày xử lý ra hoa",
    harvestDays: [105, 120],
    yieldPerCong: 1000,
    traitHints: ["Ngọt", "Thơm", "Thịt dày", "Hạt lép", "Trái to"],
    dishHints: ["Ăn chín", "Gỏi xoài", "Xoài lắc", "Sinh tố", "Mắm ruốc chấm xoài"],
    tasks: [
      { key: "xu_ly", day: 0, title: "Xử lý ra hoa" },
      { key: "phun_bong", day: 15, title: "Phun phòng bệnh cho bông", job: "phun_thuoc", workers: 1 },
      { key: "bon_trai", day: 35, title: "Bón phân nuôi trái" },
      { key: "bao", day: 50, title: "Bao trái", job: "hai_trai", workers: 3 },
      { key: "bon2", day: 70, title: "Bón phân lần 2" },
      { key: "hai", day: 112, title: "Thu hoạch: hái xoài", job: "hai_trai", workers: 3 },
    ],
  },
  {
    value: "mit",
    icon: "🍈",
    label: "Mít",
    startLabel: "Ngày đậu trái",
    harvestDays: [120, 150],
    yieldPerCong: 2000,
    traitHints: ["Múi dày", "Giòn", "Ngọt", "Ít xơ", "Ruột đỏ"],
    dishHints: ["Ăn tươi", "Mít sấy", "Gỏi mít non", "Chè mít", "Kho mít non"],
    tasks: [
      { key: "tia", day: 25, title: "Tỉa bớt trái", workers: 1 },
      { key: "bao", day: 40, title: "Bao trái", job: "hai_trai", workers: 2 },
      { key: "bon", day: 60, title: "Bón phân nuôi trái" },
      { key: "phun", day: 80, title: "Phun phòng sâu đục trái", job: "phun_thuoc", workers: 1 },
      { key: "hai", day: 135, title: "Thu hoạch: cắt mít, khuân", job: "hai_trai", workers: 2 },
    ],
  },
];

export const findCrop = (v: string) => CROPS.find((c) => c.value === v);

/** Cộng ngày cho chuỗi YYYY-MM-DD, không lệch múi giờ. */
export function addDays(iso: string, n: number) {
  const [y, m, d] = iso.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
}

export function daysBetween(fromIso: string, toIso: string) {
  const a = Date.UTC(...(fromIso.split("-").map(Number) as [number, number, number]));
  const b = Date.UTC(...(toIso.split("-").map(Number) as [number, number, number]));
  return Math.round((b - a) / 86_400_000);
}

export function defaultHarvest(crop: Crop, start: string) {
  const mid = Math.round((crop.harvestDays[0] + crop.harvestDays[1]) / 2);
  return addDays(start, mid);
}

export type PlanItem = CropTask & { stage: Stage; date: string; done: boolean; isHarvest: boolean };

/** Việc thu hoạch chính: việc thu hoạch cuối cùng, dù chủ ruộng có thêm việc khác sau đó. */
export function harvestKeyOf(tasks: CropTask[]) {
  return (tasks.findLast((t) => t.stage === "th") ?? tasks[tasks.length - 1]).key;
}

/**
 * Kế hoạch của một thửa: các việc theo mốc ngày.
 * Việc thu hoạch chính dời theo ngày thu hoạch chủ ruộng đã chỉnh.
 */
export function buildPlan(crop: Crop, start: string, harvest: string, done: string[]): PlanItem[] {
  const harvestKey = harvestKeyOf(crop.tasks);
  return crop.tasks.map((t) => {
    const isHarvest = t.key === harvestKey;
    return {
      ...t,
      stage: stageOf(t, isHarvest),
      date: isHarvest ? harvest : addDays(start, t.day),
      done: done.includes(t.key),
      isHarvest,
    };
  });
}

/** Cây nông dân tự thêm khi không có trong danh sách: lưu `crop = "khac"` kèm tên và hình. */
export const OTHER_CROP = "khac";

/** Hình để chọn cho cây tự thêm. Dùng emoji cũ để điện thoại đời cũ vẫn hiện được. */
export const CUSTOM_ICONS = [
  "🌱", "🌿", "🌶️", "🥒", "🍅", "🍆", "🥕", "🎃", "🍉", "🥜", "🧅", "🧄",
  "🥔", "🍠", "🍈", "🐉", "🍌", "🍊", "🍋", "🥥", "🍍", "🍇", "🥭", "🌻",
] as const;

/** Chọn nhanh "bao lâu thì thu hoạch" cho cây tự thêm. */
export const HARVEST_QUICK = [
  { label: "1 tháng", days: 30 },
  { label: "2 tháng", days: 60 },
  { label: "3 tháng", days: 90 },
  { label: "4 tháng", days: 120 },
  { label: "6 tháng", days: 180 },
  { label: "1 năm", days: 365 },
] as const;

export const isCustomIcon = (s: string) => (CUSTOM_ICONS as readonly string[]).includes(s);

/** Cây của một thửa: cây trong danh sách (chủ ruộng có thể đã sửa lịch việc), hoặc cây nông dân tự thêm. */
export function cropOf(p: {
  crop: string;
  crop_name?: string | null;
  crop_icon?: string | null;
  custom_tasks?: unknown;
  start_date?: string;
  harvest_date?: string;
}): Crop {
  const known = findCrop(p.crop);
  if (known) return { ...known, tasks: readCustomTasks(p.custom_tasks) ?? known.tasks };
  const days = p.start_date && p.harvest_date ? daysBetween(p.start_date, p.harvest_date) : 60;
  return customCrop(p.crop_name, p.crop_icon, days, readCustomTasks(p.custom_tasks));
}

export const isCustom = (crop: Crop) => crop.value === OTHER_CROP;

export const STAGES: { value: Stage; icon: string; label: string }[] = [
  { value: "cb", icon: "⛏️", label: "Chuẩn bị" },
  { value: "tr", icon: "🌱", label: "Trồng" },
  { value: "cs", icon: "💧", label: "Chăm sóc" },
  { value: "rh", icon: "🌼", label: "Ra hoa, trái" },
  { value: "th", icon: "🧺", label: "Thu hoạch" },
];
/** Tới trước mấy ngày thì coi như đã tới giai đoạn, để kịp thuê người. Thu hoạch cần sửa soạn lâu hơn. */
const leadDays = (stage: Stage) => (stage === "th" ? 7 : 3);

/** Theo lịch thì những giai đoạn nào đã tới, và đang ở giai đoạn nào (null = chưa tới mùa). */
export function stagesReached(plan: Pick<PlanItem, "stage" | "date">[], today: string): { reached: Stage[]; current: Stage | null } {
  const come = plan.filter((t) => daysBetween(today, t.date) <= leadDays(t.stage));
  const latest = come.reduce<(typeof come)[number] | null>((a, t) => (!a || t.date >= a.date ? t : a), null);
  return { reached: [...new Set(come.map((t) => t.stage))], current: latest?.stage ?? null };
}
const STAGE_VALUES = STAGES.map((s) => s.value);

/** Giai đoạn của một việc: theo nhãn nếu có, không thì đoán theo ngày và tên việc. */
export function stageOf(t: CropTask, isHarvest = false): Stage {
  if (t.stage) return t.stage;
  if (isHarvest || /thu hoạch|gặt|hái|cắt rau|nhổ/i.test(t.title)) return "th";
  if (t.day < 0) return "cb";
  if (t.day === 0) return "tr";
  if (/trổ|ra hoa|nuôi trái|bao trái|tỉa.*trái/i.test(t.title)) return "rh";
  return "cs";
}

/** Một việc trong mẫu: [giai đoạn, tên, ngày, số người, loại việc]. */
type Tpl = [Stage, string, number, number, string?];

/** Nhóm cây: lịch việc chung, tính cho `days` ngày từ lúc trồng tới thu hoạch. */
export const CROP_GROUPS: { value: string; icon: string; label: string; days: number; tasks: Tpl[] }[] = [
  {
    value: "la", icon: "🥬", label: "Rau ăn lá", days: 30,
    tasks: [
      ["cb", "Cuốc liếp, làm đất", -3, 2, "cuoc_liep"],
      ["tr", "Gieo hạt", 0, 1],
      ["cs", "Tưới, bón phân lần 1", 7, 1],
      ["cs", "Bón phân lần 2, làm cỏ", 15, 1],
      ["th", "Thu hoạch: cắt rau", 30, 2, "hai_rau"],
    ],
  },
  {
    value: "trai", icon: "🥒", label: "Rau ăn trái, dây leo", days: 50,
    tasks: [
      ["cb", "Làm đất, lên liếp", -5, 2, "cuoc_liep"],
      ["tr", "Gieo hạt, trồng cây con", 0, 2],
      ["cs", "Cắm chà, làm giàn", 10, 2],
      ["cs", "Bón thúc, làm cỏ", 15, 1],
      ["rh", "Bón nuôi trái", 30, 1],
      ["th", "Hái trái đợt 1", 40, 3, "hai_trai"],
      ["th", "Hái trái đợt 2", 50, 3, "hai_trai"],
    ],
  },
  {
    value: "cu", icon: "🥔", label: "Cây lấy củ, hạt", days: 100,
    tasks: [
      ["cb", "Cày, lên luống", -5, 2, "cay_dat"],
      ["tr", "Trồng hom, gieo hạt", 0, 3],
      ["cs", "Bón phân, vun gốc", 30, 2],
      ["cs", "Làm cỏ", 60, 2],
      ["th", "Thu hoạch, nhổ củ", 100, 4],
      ["th", "Khuân, chở về", 100, 2, "khuan_vac"],
    ],
  },
  {
    value: "cay", icon: "🍈", label: "Cây ăn trái", days: 120,
    tasks: [
      ["tr", "Xử lý ra hoa", 0, 1],
      ["rh", "Tỉa bớt trái", 30, 2, "hai_trai"],
      ["rh", "Bao trái", 45, 2, "hai_trai"],
      ["cs", "Bón phân nuôi trái", 60, 1],
      ["cs", "Phun phòng sâu bệnh", 75, 1, "phun_thuoc"],
      ["th", "Thu hoạch, khuân trái", 120, 3, "hai_trai"],
    ],
  },
];

/** Gợi ý chạm nhanh: điền sẵn tên, hình, số ngày tới thu hoạch và lịch việc (mức tham khảo). */
export const CUSTOM_SUGGESTIONS: { label: string; icon: string; days: number; group: string; tasks?: Tpl[] }[] = [
  {
    label: "Ớt", icon: "🌶️", days: 105, group: "trai",
    tasks: [
      ["cb", "Làm đất, lên liếp", -7, 3, "cuoc_liep"],
      ["cb", "Phủ bạt, đục lỗ", -3, 2],
      ["tr", "Trồng cây con", 0, 3],
      ["cs", "Bón thúc lần 1", 15, 1],
      ["cs", "Làm cỏ, tỉa nhánh", 25, 2],
      ["cs", "Phun phòng thán thư", 40, 1, "phun_thuoc"],
      ["rh", "Bón nuôi trái", 55, 1],
      ["rh", "Phun phòng sâu đục trái", 70, 1, "phun_thuoc"],
      ["th", "Hái ớt đợt 1", 85, 4, "hai_trai"],
      ["th", "Hái ớt đợt 2", 105, 4, "hai_trai"],
    ],
  },
  { label: "Dưa leo", icon: "🥒", days: 40, group: "trai" },
  { label: "Cà chua", icon: "🍅", days: 75, group: "trai" },
  { label: "Đậu bắp", icon: "🌿", days: 50, group: "trai" },
  { label: "Khổ qua", icon: "🥒", days: 45, group: "trai" },
  { label: "Bí đỏ", icon: "🎃", days: 90, group: "trai" },
  {
    label: "Dưa hấu", icon: "🍉", days: 65, group: "trai",
    tasks: [
      ["cb", "Làm đất, lên liếp, phủ bạt", -7, 3, "cuoc_liep"],
      ["tr", "Gieo hạt, trồng cây con", 0, 2],
      ["cs", "Bón thúc, sửa dây", 15, 1],
      ["rh", "Bấm ngọn, chọn trái", 30, 2],
      ["rh", "Bón nuôi trái", 40, 1],
      ["cs", "Phun phòng sâu bệnh", 45, 1, "phun_thuoc"],
      ["th", "Thu hoạch, khuân dưa", 65, 4, "khuan_vac"],
    ],
  },
  { label: "Đậu phộng", icon: "🥜", days: 90, group: "cu" },
  { label: "Hành lá", icon: "🧅", days: 45, group: "la" },
  { label: "Khoai mì", icon: "🥔", days: 270, group: "cu" },
  {
    label: "Sầu riêng", icon: "🍈", days: 110, group: "cay",
    tasks: [
      ["tr", "Xử lý ra hoa", 0, 1],
      ["rh", "Tỉa hoa, tỉa trái", 30, 2, "hai_trai"],
      ["cs", "Bón phân nuôi trái", 45, 1],
      ["cs", "Phun phòng thối trái", 60, 1, "phun_thuoc"],
      ["rh", "Cột dây treo trái", 70, 2, "hai_trai"],
      ["th", "Cắt trái, khuân", 110, 3, "hai_trai"],
    ],
  },
  {
    label: "Thanh long", icon: "🐉", days: 35, group: "cay",
    tasks: [
      ["tr", "Xử lý ra hoa (thắp đèn)", 0, 2],
      ["rh", "Tỉa nụ, tỉa trái", 15, 2, "hai_trai"],
      ["cs", "Bón phân nuôi trái", 18, 1],
      ["cs", "Phun phòng sâu bệnh", 22, 1, "phun_thuoc"],
      ["th", "Cắt trái, khuân", 35, 3, "hai_trai"],
    ],
  },
  { label: "Chuối", icon: "🍌", days: 300, group: "cay" },
  { label: "Bưởi", icon: "🍊", days: 210, group: "cay" },
];

const fromTpl = (list: Tpl[], scale = 1): CropTask[] =>
  list.map(([stage, title, day, workers, job], i) => ({
    key: `c${i + 1}`,
    stage,
    title,
    day: day > 0 ? Math.round(day * scale) : day,
    workers,
    job: job ?? "viec_chung",
  }));

/** Lịch gợi ý cho cây tự thêm: theo cây gợi ý (nếu tên khớp), không thì theo nhóm; giãn theo số ngày tới thu hoạch. */
export function suggestTasks(name: string, group: string, days: number): CropTask[] {
  const sug = CUSTOM_SUGGESTIONS.find((s) => s.label.toLowerCase() === name.trim().toLowerCase());
  const g = CROP_GROUPS.find((x) => x.value === group) ?? CROP_GROUPS[0];
  const list = sug?.tasks ?? g.tasks;
  const ref = sug?.tasks ? sug.days : g.days;
  return fromTpl(list, days > 0 ? days / ref : 1);
}

/** Đọc và kiểm lịch việc tự soạn (jsonb) — dữ liệu từ người dùng nên kiểm chặt. */
export function readCustomTasks(raw: unknown): CropTask[] | null {
  if (!Array.isArray(raw)) return null;
  const out: CropTask[] = [];
  const keys = new Set<string>();
  for (const t of raw.slice(0, 30)) {
    if (!t || typeof t !== "object") continue;
    const o = t as Record<string, unknown>;
    const key = typeof o.key === "string" && /^[a-z0-9_]{1,20}$/.test(o.key) ? o.key : null;
    const title = typeof o.title === "string" ? o.title.replace(/\s+/g, " ").trim().slice(0, 60) : "";
    const day = Number(o.day);
    if (!key || keys.has(key) || !title || !Number.isInteger(day) || day < -90 || day > 400) continue;
    const workers = Math.min(20, Math.max(1, Math.round(Number(o.workers) || 1)));
    const stage = STAGE_VALUES.includes(o.stage as Stage) ? (o.stage as Stage) : undefined;
    const job = typeof o.job === "string" && /^[a-z_]{1,20}$/.test(o.job) ? o.job : "viec_chung";
    keys.add(key);
    out.push({ key, stage, title, day, workers, job });
  }
  if (!out.length) return null;
  // Việc thu hoạch luôn ở cuối để ngày thu hoạch của thửa dời theo nó.
  return out.sort((a, b) => a.day - b.day || (a.stage === "th" ? 1 : 0) - (b.stage === "th" ? 1 : 0));
}

/**
 * Cây tự thêm: dùng lịch việc nông dân đã chọn; chưa có thì dùng lịch chung chia theo số ngày tới thu hoạch.
 * Không có sản lượng tham khảo, nông dân tự ghi số ký.
 */
export function customCrop(name?: string | null, icon?: string | null, days = 60, tasks?: CropTask[] | null): Crop {
  const d = Math.max(7, Math.round(days));
  let list = tasks ?? null;
  if (!list) {
    list = [
      { key: "lam_dat", stage: "cb", day: -3, title: "Làm đất, chuẩn bị chỗ trồng", job: "cuoc_liep", workers: 2 },
      { key: "trong", stage: "tr", day: 0, title: "Xuống giống, trồng cây", job: "viec_chung", workers: 2 },
      { key: "bon1", stage: "cs", day: Math.max(1, Math.round(d * 0.25)), title: "Bón phân, làm cỏ lần 1", job: "viec_chung", workers: 1 },
    ];
    if (d >= 30) list.push({ key: "bon2", stage: "cs", day: Math.round(d * 0.6), title: "Bón phân, làm cỏ lần 2", job: "viec_chung", workers: 1 });
    list.push({ key: "thu", stage: "th", day: d, title: "Thu hoạch", job: "viec_chung", workers: 3 });
  }
  return {
    value: OTHER_CROP,
    icon: icon && isCustomIcon(icon) ? icon : "🌱",
    label: name?.trim() || "Cây khác",
    startLabel: "Ngày trồng",
    harvestDays: [d, d],
    yieldPerCong: 0,
    traitHints: [],
    dishHints: [],
    tasks: list,
  };
}
