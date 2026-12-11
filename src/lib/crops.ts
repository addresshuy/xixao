/**
 * Lịch mùa vụ mẫu cho các loại cây phổ biến ở ĐBSCL.
 * Số ngày là mức tham khảo, tuỳ giống, đất và thời tiết; chủ ruộng chỉnh lại ngày thu hoạch được.
 * `day` tính từ ngày bắt đầu (ngày sạ / ngày trồng / ngày xử lý ra hoa).
 */
export type CropTask = {
  key: string;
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

export type PlanItem = CropTask & { date: string; done: boolean; isHarvest: boolean };

/**
 * Kế hoạch của một thửa: các việc theo mốc ngày.
 * Việc thu hoạch (việc cuối) dời theo ngày thu hoạch chủ ruộng đã chỉnh.
 */
export function buildPlan(crop: Crop, start: string, harvest: string, done: string[]): PlanItem[] {
  const last = crop.tasks[crop.tasks.length - 1];
  return crop.tasks.map((t) => {
    const isHarvest = t.key === last.key;
    return {
      ...t,
      date: isHarvest ? harvest : addDays(start, t.day),
      done: done.includes(t.key),
      isHarvest,
    };
  });
}
