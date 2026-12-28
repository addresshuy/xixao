import { norm, type Pest } from "./pests";

/**
 * Thuốc bảo vệ thực vật và phân bón: danh mục tham khảo cho trang "Thuốc & phân".
 * - Thuốc xếp theo HOẠT CHẤT (khoá trùng tên trong pests.ts → actives). Tên bán chỉ là ví dụ để cô chú dễ nhận ra.
 * - Giá trong danh mục là GIÁ ƯỚC để tính tiền khi chưa có ai báo. Có bà con báo giá thì dùng giá báo (input_price_reports).
 * - Liều, ngày cách ly: mức thường gặp trên nhãn, luôn nhắc đọc nhãn trên gói. Cần cán bộ khuyến nông đọc lại trước khi pilot.
 * - Chỉ đưa hoạt chất có trong Danh mục thuốc BVTV được phép sử dụng; chất đã cấm nằm trong BANNED để cảnh báo.
 */

export type Drug = {
  key: string;
  /** Tên hoạt chất, đúng như trong pests.ts (để nối). */
  active: string;
  /** Hàm lượng, dạng thuốc. */
  form: string;
  /** Ví dụ tên bán ở đại lý. */
  brand: string;
  /** Đơn vị bán: "gói 15 g", "chai 100 ml". */
  pack: string;
  /** Đơn vị ngắn khi ghi số lượng: "gói", "chai". */
  unit: string;
  /** Giá ước 1 đơn vị (đồng). */
  refPrice: number;
  /** Số đơn vị cho 1 công (1.000 m²) mỗi lần phun / rải. */
  perCong: number;
  /** Ngày cách ly trước thu hoạch (theo nhãn thường gặp). */
  phi: number;
  /** 1 = ít độc, 2 = độc vừa (để xếp "Ít độc"). */
  tox: 1 | 2;
  /** Ít hại nhện, bọ rùa, ong ký sinh. */
  gentle?: boolean;
  /** Không phun lúc cây đang trổ bông vì hại ong. */
  bee?: boolean;
  note: string;
};

export const DRUGS: Drug[] = [
  { key: "pymetrozine", active: "Pymetrozine", form: "Pymetrozine 50% (WG)", brand: "Chess 50WG", pack: "gói 15 g", unit: "gói", refPrice: 28000, perCong: 1.5, phi: 7, tox: 1, gentle: true, note: "Rầy ngưng chích hút sau vài giờ, chết sau 2–3 ngày. Phun ướt gốc lúa." },
  { key: "dinotefuran", active: "Dinotefuran", form: "Dinotefuran 20% (WP)", brand: "Oshin 20WP", pack: "gói 6,5 g", unit: "gói", refPrice: 18000, perCong: 1.5, phi: 7, tox: 2, bee: true, note: "Rẻ, diệt nhanh. Không phun lúc lúa trổ bông vì hại ong." },
  { key: "buprofezin", active: "Buprofezin", form: "Buprofezin 25% (WP)", brand: "Applaud 25WP", pack: "gói 20 g", unit: "gói", refPrice: 22000, perCong: 1.5, phi: 14, tox: 1, gentle: true, note: "Chỉ diệt rầy non. Hợp khi rầy mới nở, phun sớm đầu lứa." },
  { key: "tricyclazole", active: "Tricyclazole", form: "Tricyclazole 75% (WP)", brand: "Beam 75WP", pack: "gói 10 g", unit: "gói", refPrice: 13500, perCong: 1.5, phi: 14, tox: 2, note: "Phun khi mới thấy vết bệnh, hoặc phòng trước trổ 5–7 ngày." },
  { key: "isoprothiolane", active: "Isoprothiolane", form: "Isoprothiolane 40% (EC)", brand: "Fuji-one 40EC", pack: "chai 100 ml", unit: "chai", refPrice: 45000, perCong: 1, phi: 14, tox: 2, note: "Trị đạo ôn lá và cổ bông, giữ được lâu." },
  { key: "chlorantraniliprole", active: "Chlorantraniliprole", form: "Chlorantraniliprole 5% (SC)", brand: "Prevathon 5SC", pack: "chai 100 ml", unit: "chai", refPrice: 75000, perCong: 1, phi: 7, tox: 1, gentle: true, note: "Sâu ngưng ăn nhanh, giữ hiệu lực lâu, ít hại thiên địch." },
  { key: "emamectin", active: "Emamectin benzoate", form: "Emamectin benzoate 5% (WG)", brand: "Tasieu 5WG", pack: "gói 10 g", unit: "gói", refPrice: 15000, perCong: 1.5, phi: 7, tox: 2, note: "Diệt sâu non, phun lúc chiều mát." },
  { key: "hexaconazole", active: "Hexaconazole", form: "Hexaconazole 5% (SC)", brand: "Anvil 5SC", pack: "chai 100 ml", unit: "chai", refPrice: 25000, perCong: 1, phi: 7, tox: 1, note: "Phun vào gốc và bẹ lúa khi bệnh mới có." },
  { key: "validamycin", active: "Validamycin", form: "Validamycin 5% (SL)", brand: "Validacin 5L", pack: "chai 100 ml", unit: "chai", refPrice: 15000, perCong: 2, phi: 7, tox: 1, gentle: true, note: "Rẻ, an toàn. Phun ướt phần gốc." },
  { key: "copper", active: "Thuốc gốc đồng (Copper)", form: "Copper hydroxide 77% (WP)", brand: "Kocide 53.8WG", pack: "gói 100 g", unit: "gói", refPrice: 35000, perCong: 1, phi: 7, tox: 1, note: "Trừ vi khuẩn, nấm. Không pha chung với thuốc khác." },
  { key: "niclosamide", active: "Niclosamide", form: "Niclosamide 70% (WP)", brand: "Bayluscide 70WP", pack: "gói 70 g", unit: "gói", refPrice: 40000, perCong: 1, phi: 7, tox: 2, note: "Rải lúc ruộng ít nước. Rất độc với cá: không xả nước ra kênh 3 ngày." },
  { key: "metaldehyde", active: "Metaldehyde", form: "Metaldehyde 6% (bả viên)", brand: "Pazol 6GR", pack: "gói 1 ký", unit: "gói", refPrice: 45000, perCong: 0.7, phi: 7, tox: 2, note: "Bả viên rải đều mặt ruộng chiều tối." },
  { key: "abamectin", active: "Abamectin", form: "Abamectin 3,6% (EC)", brand: "Reasgant 3.6EC", pack: "chai 100 ml", unit: "chai", refPrice: 25000, perCong: 0.5, phi: 7, tox: 2, note: "Trị bọ trĩ, nhện, sâu nhỏ." },
  { key: "spinetoram", active: "Spinetoram", form: "Spinetoram 60 g/l (SC)", brand: "Radiant 60SC", pack: "chai 100 ml", unit: "chai", refPrice: 60000, perCong: 0.5, phi: 3, tox: 1, gentle: true, note: "Cách ly ngắn, hợp rau và trái gần thu." },
  { key: "azoxystrobin", active: "Azoxystrobin", form: "Azoxystrobin 25% (SC)", brand: "Amistar 250SC", pack: "chai 100 ml", unit: "chai", refPrice: 70000, perCong: 0.5, phi: 7, tox: 1, note: "Phòng trị nấm phổ rộng, phun trước mưa." },
  { key: "difenoconazole", active: "Difenoconazole", form: "Difenoconazole 25% (EC)", brand: "Score 250EC", pack: "chai 100 ml", unit: "chai", refPrice: 55000, perCong: 0.5, phi: 7, tox: 2, note: "Trị thán thư, đốm lá. Không phun quá 3 lần một vụ." },
  { key: "difeno-propi", active: "Difenoconazole + Propiconazole", form: "Difenoconazole + Propiconazole 300 g/l (EC)", brand: "Tilt Super 300EC", pack: "chai 100 ml", unit: "chai", refPrice: 60000, perCong: 0.5, phi: 14, tox: 2, note: "Phun lúc lúa trổ lẹt xẹt và trổ đều." },
  { key: "mancozeb", active: "Mancozeb", form: "Mancozeb 80% (WP)", brand: "Dithane M-45 80WP", pack: "gói 100 g", unit: "gói", refPrice: 12000, perCong: 2, phi: 7, tox: 1, note: "Rẻ, phòng bệnh nấm. Phun trước khi bệnh nặng." },
  { key: "metalaxyl", active: "Metalaxyl", form: "Metalaxyl-M + Mancozeb (WG)", brand: "Ridomil Gold 68WG", pack: "gói 100 g", unit: "gói", refPrice: 45000, perCong: 2.5, phi: 7, tox: 1, note: "Trị thối rễ, xì mủ. Tưới gốc hoặc phun." },
  { key: "fosetyl", active: "Fosetyl-aluminium", form: "Fosetyl-aluminium 80% (WG)", brand: "Aliette 80WG", pack: "gói 100 g", unit: "gói", refPrice: 50000, perCong: 2, phi: 7, tox: 1, note: "Thuốc lưu dẫn, tưới gốc trị thối rễ, xì mủ." },
  { key: "bt", active: "Bacillus thuringiensis (Bt)", form: "Bacillus thuringiensis (WG)", brand: "Xentari 35WDG", pack: "gói 15 g", unit: "gói", refPrice: 30000, perCong: 1.5, phi: 1, tox: 1, gentle: true, note: "Thuốc sinh học, an toàn cho rau. Phun lúc chiều mát." },
  { key: "spinosad", active: "Spinosad", form: "Spinosad 25 g/l (SC)", brand: "Success 25SC", pack: "chai 100 ml", unit: "chai", refPrice: 65000, perCong: 0.5, phi: 3, tox: 1, gentle: true, note: "Gốc sinh học, cách ly ngắn." },
  { key: "dau-khoang", active: "Dầu khoáng", form: "Dầu khoáng 99% (EC)", brand: "SK Enspray 99EC", pack: "chai 500 ml", unit: "chai", refPrice: 50000, perCong: 0.3, phi: 1, tox: 1, gentle: true, note: "Phủ kín rầy, rệp. Không phun lúc nắng gắt." },
  { key: "methyl-eugenol", active: "Methyl eugenol (bẫy)", form: "Methyl eugenol (bẫy dẫn dụ)", brand: "Vizubon-D", pack: "chai 20 ml", unit: "chai", refPrice: 35000, perCong: 1, phi: 0, tox: 1, gentle: true, note: "Treo bẫy dụ ruồi đực, không phun lên trái." },
];

export const findDrug = (k: string) => DRUGS.find((d) => d.key === k);
const BY_ACTIVE = new Map(DRUGS.map((d) => [norm(d.active), d]));
/** Thuốc dùng được cho 1 sâu bệnh (theo hoạt chất trong sổ tay). */
export const drugsFor = (p: Pick<Pest, "actives">) => (p.actives ?? []).map((a) => BY_ACTIVE.get(norm(a))).filter((d): d is Drug => !!d);

/** Chất đã bị cấm ở Việt Nam: không bao giờ gợi ý, chỉ cảnh báo. */
export const BANNED = ["Fipronil", "Chlorpyrifos ethyl", "Carbofuran", "Paraquat", "Glyphosate", "2,4-D", "Carbendazim", "Benomyl", "Thiram"];

export type Fert = { key: string; name: string; pack: string; unit: string; refPrice: number; kg: number };
export const FERTS: Fert[] = [
  { key: "ure", name: "Urê (đạm)", pack: "bao 50 ký", unit: "bao", refPrice: 675000, kg: 50 },
  { key: "dap", name: "DAP", pack: "bao 50 ký", unit: "bao", refPrice: 1150000, kg: 50 },
  { key: "npk-16-16-8", name: "NPK 16-16-8", pack: "bao 50 ký", unit: "bao", refPrice: 850000, kg: 50 },
  { key: "npk-20-20-15", name: "NPK 20-20-15", pack: "bao 50 ký", unit: "bao", refPrice: 950000, kg: 50 },
  { key: "kali", name: "Kali (KCl)", pack: "bao 50 ký", unit: "bao", refPrice: 550000, kg: 50 },
  { key: "lan", name: "Lân super", pack: "bao 50 ký", unit: "bao", refPrice: 230000, kg: 50 },
  { key: "huu-co", name: "Phân hữu cơ vi sinh", pack: "bao 50 ký", unit: "bao", refPrice: 180000, kg: 50 },
  { key: "voi", name: "Vôi bột", pack: "bao 50 ký", unit: "bao", refPrice: 80000, kg: 50 },
];
export const findFert = (k: string) => FERTS.find((f) => f.key === k);

export type FertStep = { name: string; day: number; when: string; items: [string, number][] };
/**
 * Lịch bón gợi ý, số kg cho 1 công (1.000 m²). `day` tính từ ngày bắt đầu của thửa, khớp việc bón trong crops.ts.
 * Cây ăn trái tính cho cả vườn 1 công (khoảng 20–25 cây đang cho trái).
 */
export const FERT_PLANS: Record<string, FertStep[]> = {
  lua: [
    { name: "Bón lót", day: -1, when: "Trước khi sạ", items: [["dap", 5]] },
    { name: "Thúc lần 1", day: 8, when: "Ngày 7–10 sau sạ", items: [["ure", 4], ["dap", 3]] },
    { name: "Thúc lần 2", day: 20, when: "Ngày 18–22 sau sạ", items: [["ure", 5], ["npk-16-16-8", 5]] },
    { name: "Đón đòng", day: 42, when: "Ngày 40–45 sau sạ", items: [["ure", 3], ["kali", 4]] },
  ],
  rau_muong: [
    { name: "Bón lót", day: -3, when: "Lúc cuốc liếp", items: [["huu-co", 100], ["lan", 5]] },
    { name: "Bón lần 1", day: 7, when: "Ngày 7 sau gieo", items: [["ure", 2]] },
    { name: "Bón lần 2", day: 15, when: "Ngày 15 sau gieo", items: [["npk-16-16-8", 3]] },
  ],
  cai: [
    { name: "Bón lót", day: -3, when: "Lúc cuốc liếp", items: [["huu-co", 100], ["lan", 5], ["voi", 5]] },
    { name: "Bón lần 1", day: 8, when: "Lúc tỉa cây", items: [["ure", 1.5]] },
    { name: "Bón lần 2", day: 16, when: "Ngày 15–18 sau gieo", items: [["npk-16-16-8", 3], ["kali", 1]] },
  ],
  bap: [
    { name: "Bón lót", day: -5, when: "Lúc làm đất", items: [["lan", 15], ["huu-co", 50]] },
    { name: "Bón lần 1", day: 10, when: "Bắp 3–4 lá", items: [["ure", 5], ["npk-16-16-8", 5]] },
    { name: "Bón lần 2", day: 22, when: "Bắp 7–9 lá, lúc vun gốc", items: [["ure", 8], ["kali", 4]] },
    { name: "Bón lần 3", day: 40, when: "Trước trổ cờ", items: [["ure", 5], ["kali", 4]] },
  ],
  khoai_lang: [
    { name: "Bón lót", day: -5, when: "Lúc lên liếp", items: [["lan", 15], ["huu-co", 100]] },
    { name: "Bón lần 1", day: 15, when: "Ngày 15–20 sau trồng", items: [["ure", 3], ["kali", 3]] },
    { name: "Bón lần 2", day: 45, when: "Ngày 45 sau trồng", items: [["npk-16-16-8", 8], ["kali", 5]] },
  ],
  xoai: [
    { name: "Nuôi trái", day: 35, when: "Trái bằng ngón tay", items: [["npk-16-16-8", 25], ["kali", 10]] },
    { name: "Bón lần 2", day: 70, when: "Trước thu 40 ngày", items: [["kali", 15]] },
    { name: "Sau thu hoạch", day: 120, when: "Sau khi hái, tỉa cành", items: [["npk-20-20-15", 25], ["huu-co", 250]] },
  ],
  mit: [
    { name: "Nuôi trái", day: 60, when: "Sau tỉa, bao trái", items: [["npk-16-16-8", 25], ["kali", 10]] },
    { name: "Sau thu hoạch", day: 140, when: "Sau khi cắt trái", items: [["npk-20-20-15", 25], ["huu-co", 250]] },
  ],
};

/** "1,5" thay vì "1.5". */
export const numVN = (n: number) => String(Math.round(n * 10) / 10).replace(".", ",");

/** Món có thể báo giá: thuốc (theo hoạt chất) và phân. */
export type InputItem = { key: string; kind: "thuoc" | "phan"; label: string; sub: string; unit: string; refPrice: number };
export const INPUT_ITEMS: InputItem[] = [
  ...DRUGS.map((d) => ({ key: d.key, kind: "thuoc" as const, label: d.brand, sub: `${d.form}, ${d.pack}`, unit: d.unit, refPrice: d.refPrice })),
  ...FERTS.map((f) => ({ key: f.key, kind: "phan" as const, label: f.name, sub: f.pack, unit: f.unit, refPrice: f.refPrice })),
];
export const findInput = (k: string) => INPUT_ITEMS.find((i) => i.key === k);

/** Giá báo quanh đây (từ input_prices) theo món. */
export type InputPrice = { item: string; median: number; low: number; reporters: number; prev_median: number | null; last_at: string };

/** Giá dùng để tính: giá bà con báo nếu có, không thì giá ước. */
export function unitPrice(key: string, prices: InputPrice[]) {
  const p = prices.find((x) => x.item === key);
  const ref = findInput(key)?.refPrice ?? 0;
  return p ? { price: p.median, reported: true } : { price: ref, reported: false };
}

/** Lần dùng thuốc / phân ghi vào thửa. */
export type InputLog = {
  id: string;
  plot_id: string;
  kind: "thuoc" | "phan";
  item: string;
  item_label: string;
  pest_key: string | null;
  qty: number;
  unit: string;
  cost: number;
  phi_days: number;
  used_on: string;
  public: boolean;
};
export const INPUT_LOG_COLUMNS = "id, plot_id, kind, item, item_label, pest_key, qty, unit, cost, phi_days, used_on, public";

/** Ngày hết cách ly: lần phun thuốc gần thu nhất + số ngày cách ly. null nếu chưa phun. */
export function safeFrom(logs: Pick<InputLog, "kind" | "used_on" | "phi_days">[]) {
  let best: string | null = null;
  for (const l of logs) {
    if (l.kind !== "thuoc") continue;
    const d = new Date(`${l.used_on}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + l.phi_days);
    const iso = d.toISOString().slice(0, 10);
    if (!best || iso > best) best = iso;
  }
  return best;
}

export const INPUT_ERRORS: Record<string, string> = {
  not_logged_in: "Bạn cần đăng nhập lại.",
  banned: "Tài khoản đang bị khoá.",
  not_allowed: "Chỉ nông dân, chợ, bách hoá báo giá được.",
  bad_item: "Chọn loại thuốc hoặc phân trước nhé.",
  bad_price: "Giá chưa đúng. Gõ số tiền 1 gói, chai hoặc bao.",
  too_many: "Hôm nay bạn đã báo nhiều rồi, mai báo tiếp nhé.",
};
