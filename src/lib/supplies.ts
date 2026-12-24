/** Hàng vật tư của đại lý: loại hàng, đọc và kiểm tra từng món. Dùng chung cho form, file bảng tính và máy chủ. */
import { bannedIn, brandName, fold } from "./drug-search";
import { groupsOf, guessGroup } from "./supply-groups";
import { customPriceKey, findPriceCropByName, priceCrop } from "./prices";
import { DRUGS, FERT_PLANS, FERTS, findFert, type InputItem, INPUT_ITEMS } from "./thuoc";

export const SUPPLY_KINDS = [
  { value: "phan", icon: "📦", label: "Phân bón", short: "Phân" },
  { value: "giong", icon: "🌱", label: "Giống cây trồng", short: "Giống" },
  { value: "thuoc", icon: "🧴", label: "Thuốc", short: "Thuốc" },
  { value: "nong_cu", icon: "⛏", label: "Nông cụ", short: "Nông cụ" },
  { value: "bao_ho", icon: "🦺", label: "Đồ bảo hộ", short: "Bảo hộ" },
  { value: "khac", icon: "🧺", label: "Món khác", short: "Khác" },
] as const;
export type SupplyKind = (typeof SUPPLY_KINDS)[number]["value"];
export const supplyKind = (v: string | null | undefined) => SUPPLY_KINDS.find((k) => k.value === v) ?? null;

export type Supply = {
  id: string;
  owner_id: string;
  kind: SupplyKind;
  grp: string | null;
  code: string | null;
  name: string;
  pack: string | null;
  price: number | null;
  uses: string | null;
  crops: string[];
  photo: string | null;
  in_stock: boolean;
  hidden: boolean;
  price_at: string;
};
export const SUPPLY_COLUMNS = "id, owner_id, kind, grp, code, name, pack, price, uses, crops, photo, in_stock, hidden, price_at";

export const LIMITS = { name: 100, pack: 40, uses: 600, code: 40, crops: 30, products: 1000 } as const;
/** Giá để quá lâu thì nhắc bà con gọi hỏi lại. */
export const OLD_PRICE_DAYS = 10;

export const supplyPhoto = (path: string) => `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/supplies/${path}`;
/** Dùng được cho mọi cây. Mảng rỗng là đại lý chưa ghi. */
export const ALL_CROPS = "*";
export const cropName = (key: string) => (key === ALL_CROPS ? "Tất cả" : (priceCrop(key)?.label ?? key.replace(/^x:/, "")));
/** "Lúa, Xoài", "Cây nào cũng dùng được", hoặc null nếu đại lý chưa ghi. */
export const cropsText = (crops: string[]) => (crops.includes(ALL_CROPS) ? "Cây nào cũng dùng được" : crops.length ? crops.map(cropName).join(", ") : null);

export const daysOld = (iso: string) => Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 86_400_000));
export function priceAge(iso: string) {
  const d = daysOld(iso);
  return d === 0 ? "ghi hôm nay" : d === 1 ? "ghi hôm qua" : `ghi ${d} ngày trước`;
}

const DRUG_WORDS = /\bthuoc (tru|tri|diet|bao ve thuc vat|bvtv|sau|benh|co|ray|oc|nam)\b|\btru (sau|benh|co|ray|oc|nam|nhen)\b|\bdiet co\b/;
const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase();

/** Món này là thuốc hay phân nào trong danh mục của app, để tìm theo tên gọi khác và nhận ra thuốc. */
export function matchItem(name: string): InputItem | null {
  const f = fold(name);
  const drug = DRUGS.find((d) => f.includes(fold(d.brand)) || (fold(brandName(d)).length >= 4 && f.startsWith(fold(brandName(d)))));
  if (drug) return INPUT_ITEMS.find((i) => i.key === drug.key) ?? null;
  const words = plain(name).replace(/[^a-z0-9]+/g, " ").trim();
  const npk = words.match(/\bnpk\b.*?\b(\d{1,2}) (\d{1,2}) (\d{1,2})\b/);
  const key = npk
    ? `npk-${npk[1]}-${npk[2]}-${npk[3]}`
    : /\b(ure|u re)\b/.test(words) ? "ure"
    : /\bdap\b/.test(words) ? "dap"
    : /^(phan )?kali\b/.test(words) ? "kali"
    : /\b(super lan|lan super|supe lan)\b/.test(words) ? "lan"
    : /^voi\b/.test(words) ? "voi"
    : "";
  return FERTS.some((x) => x.key === key) ? (INPUT_ITEMS.find((i) => i.key === key) ?? null) : null;
}

/** Thuốc bảo vệ thực vật mà để nhầm loại khác thì phải xếp lại là thuốc (cần giấy mới được bày). */
export function looksLikeDrug(name: string, uses: string | null) {
  if (INPUT_ITEMS.some((i) => i.kind === "thuoc" && i.key === matchItem(name)?.key)) return true;
  return DRUG_WORDS.test(plain(name).replace(/[^a-z0-9]+/g, " ")) || /^\s*thuoc (tru|diet)/.test(plain(uses ?? ""));
}

const KIND_WORDS: [SupplyKind, RegExp][] = [
  ["bao_ho", /bao ho|khau trang|gang tay|\bung\b|ao mua|kinh che|mat na/],
  ["thuoc", /^thuoc|bvtv/],
  ["phan", /^phan|\bnpk\b|\bdap\b|\bure\b|\bkali\b|^dam\b|^lan\b/],
  ["giong", /giong|\bcay con\b/],
  ["nong_cu", /nong cu|dung cu|binh phun|\bmay\b|cuoc|leng|liem|\bkeo\b|ong tuoi|bec tuoi|\bbat\b/],
];
/** Đọc cột "Loại": "Phân bón", "thuốc BVTV", "Dụng cụ"... */
export function readKind(raw: string): SupplyKind | null {
  const s = plain(raw).trim();
  if (!s) return null;
  const exact = SUPPLY_KINDS.find((k) => plain(k.label) === s || plain(k.short) === s || k.value === s);
  if (exact) return exact.value;
  return KIND_WORDS.find(([, re]) => re.test(s))?.[0] ?? (/khac/.test(s) ? "khac" : null);
}

/** Đọc cột "Dùng cho cây": "Lúa, xoài; sầu riêng". "Tất cả" là cây nào cũng dùng. */
export function readCrops(raw: string): string[] {
  const out: string[] = [];
  for (const part of raw.split(/[,;/\n+]|\s+và\s+/i)) {
    const name = part.replace(/^\s*(cây|trái)\s+/i, "").trim();
    if (!name) continue;
    if (/^(tat ca|moi|cac loai|moi loai|cay nao cung|tat ca cac)\b/.test(plain(name))) return [ALL_CROPS];
    const key = findPriceCropByName(name)?.value ?? customPriceKey(name);
    if (key && !out.includes(key)) out.push(key);
  }
  return out.slice(0, LIMITS.crops);
}

/** Đọc cột giá. Số dưới 1.000 hiểu là ngàn đồng (610 là 610.000đ). null = để trống; "hoi" = gọi hỏi giá. */
export function readSheetPrice(raw: string): number | null | "hoi" | "invalid" {
  const s = raw.trim().toLowerCase();
  if (!s) return null;
  if (/^(goi|hoi|lien he)/.test(plain(s))) return "hoi";
  const m = s.replace(/\s/g, "").match(/^([\d.,]+)(đồng|đ|d|vnđ|vnd|ngàn|ngan|nghìn|k|triệu|trieu|tr)?$/);
  if (!m) return "invalid";
  const unit = m[2] ?? "";
  // "1.150.000" và "1,150,000" là dấu ngăn hàng ngàn; "1,5 triệu" là số lẻ
  const grouped = /^\d{1,3}([.,]\d{3})+$/.test(m[1]);
  const n = Number(grouped ? m[1].replace(/[.,]/g, "") : m[1].replace(",", "."));
  if (!Number.isFinite(n) || n <= 0) return "invalid";
  const mul = /^tr/.test(unit) ? 1e6 : /^(ng|k)/.test(unit) ? 1e3 : unit ? 1 : n < 1000 ? 1e3 : 1;
  const v = Math.round(n * mul);
  return v >= 500 && v <= 2_000_000_000 ? v : "invalid";
}

export function readStock(raw: string): boolean | null {
  const s = plain(raw).trim();
  if (!s) return null;
  if (/^(het|khong|0$|no|false|ngung)/.test(s)) return false;
  return true;
}

export type SupplyInput = { kind: string; grp?: string | null; code: string | null; name: string; pack: string | null; price: number | null; uses: string | null; crops: string[]; in_stock: boolean };
export type CleanSupply = Omit<SupplyInput, "kind" | "grp"> & { kind: SupplyKind; grp: string | null };

const cut = (s: unknown, max: number) => (typeof s === "string" ? s.replace(/[ \t]+/g, " ").trim().slice(0, max) || null : null);

/** Kiểm tra một món trước khi lưu. Trả về món đã sửa gọn, hoặc câu báo lỗi. */
export function cleanSupply(x: Partial<SupplyInput>): { ok: CleanSupply; moved: boolean } | { error: string } {
  const name = cut(x.name, LIMITS.name);
  if (!name || name.length < 2) return { error: "Thiếu tên hàng." };
  let kind = supplyKind(x.kind)?.value;
  if (!kind) return { error: "Chưa chọn loại hàng." };
  const uses = cut(x.uses, LIMITS.uses);
  const banned = kind === "nong_cu" || kind === "bao_ho" ? null : bannedIn(`${name} ${uses ?? ""}`);
  if (banned) return { error: `Có chất ${banned} đã bị cấm, không đăng được.` };
  const moved = kind !== "thuoc" && (kind === "phan" || kind === "giong" || kind === "khac") && looksLikeDrug(name, uses);
  if (moved) kind = "thuoc";
  const price = x.price ?? null;
  if (price != null && (!Number.isInteger(price) || price < 500 || price > 2_000_000_000)) return { error: "Giá chưa đúng." };
  const crops = [...new Set((Array.isArray(x.crops) ? x.crops : []).filter((c): c is string => typeof c === "string" && (c === ALL_CROPS || !!priceCrop(c))))].slice(0, LIMITS.crops);
  const grp = groupsOf(kind).some((g) => g.value === x.grp) ? x.grp! : guessGroup(kind, name, uses, matchItem(name)?.key);
  return { ok: { kind, grp, code: cut(x.code, LIMITS.code), name, pack: cut(x.pack, LIMITS.pack), price, uses, crops, in_stock: x.in_stock !== false }, moved };
}

/** Đợt bón sắp tới trong `ahead` ngày của một thửa, theo lịch bón gợi ý. */
export function nextFert(crop: string, age: number, ahead = 7) {
  return (FERT_PLANS[crop] ?? []).find((s) => s.day >= age && s.day <= age + ahead) ?? null;
}
/** "2 bao Urê, 1 bao DAP" cho số công của thửa. */
export const fertNeed = (items: [string, number][], cong: number) =>
  items.map(([k, kg]) => {
    const f = findFert(k);
    const total = kg * cong;
    return f && total >= f.kg ? `${Math.ceil(total / f.kg)} bao ${f.name}` : `${String(Math.round(total * 10) / 10).replace(".", ",")} ký ${f?.name ?? k}`;
  }).join(", ");

/** Tồn kho của một món. Không có dòng nào nghĩa là món đó chưa theo dõi kho. */
export type Stock = { product_id: string; qty: number; cost: number | null; last_qty: number | null; last_on: string | null };
