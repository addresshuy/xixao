/** Bảng hàng của đại lý: cột nào nghĩa gì, dòng nào là món mới, dòng nào đổi giá. */
import { fold } from "./drug-search";
import type { SheetData, SheetOut } from "./sheet";
import { cleanSupply, cropName, readCrops, readKind, readSheetPrice, readStock, SUPPLY_KINDS, supplyKind, type CleanSupply, type Supply } from "./supplies";

export const SHEET_COLUMNS = [
  { key: "code", label: "Mã hàng", width: 12, names: ["mahang", "ma", "mahh", "masp", "masanpham", "mavattu", "sku", "code"] },
  { key: "name", label: "Tên hàng", width: 30, names: ["tenhang", "ten", "tensanpham", "tensp", "tenhanghoa", "sanpham", "mathang", "hanghoa", "tenvattu", "name"] },
  { key: "kind", label: "Loại hàng", width: 16, names: ["loaihang", "loai", "nhomhang", "nhom", "danhmuc", "phanloai"] },
  { key: "pack", label: "Quy cách", width: 16, names: ["quycach", "donvi", "donvitinh", "dvt", "donggoi", "khoiluong", "dungtich"] },
  { key: "price", label: "Giá bán (đồng)", width: 16, names: ["giaban", "gia", "dongia", "giabanle", "giale", "price", "giabandong", "giadong", "giabanvnd"] },
  { key: "uses", label: "Công dụng", width: 44, names: ["congdung", "tacdung", "mota", "dungdelamgi"] },
  { key: "crops", label: "Dùng cho cây", width: 26, names: ["dungchocay", "dungcho", "cay", "caytrong", "nongsan", "dungchonongsan", "loaicay", "loainongsan"] },
  { key: "stock", label: "Còn hàng", width: 11, names: ["conhang", "tinhtrang", "tonkho", "ton", "trangthai", "soluongton"] },
  { key: "photo", label: "Hình", width: 16, names: ["hinh", "hinhanh", "anh", "photo"] },
] as const;
type Key = (typeof SHEET_COLUMNS)[number]["key"];

export type RowPlan = {
  /** Số dòng trong file, đếm từ 1 như Excel. */
  line: number;
  title: string;
  state: "moi" | "doi" | "cu" | "loi";
  id: string | null;
  data: CleanSupply | null;
  /** Có gì đổi, hoặc lỗi gì. */
  notes: string[];
  /** Nên coi lại, vẫn lưu được. */
  warn: string | null;
  image: Blob | null;
};
export type SheetPlan = { rows: RowPlan[]; missing: Supply[] };

const nameKey = (name: string, pack: string | null) => `${fold(name)}|${fold(pack ?? "")}`;
const money = (n: number | null) => (n == null ? "Gọi hỏi" : `${n.toLocaleString("vi-VN")}đ`);

function findHeader(rows: string[][]) {
  for (let r = 0; r < Math.min(rows.length, 15); r++) {
    const cols = new Map<Key, number>();
    rows[r].forEach((cell, i) => {
      const f = fold(cell.replace(/\(.*?\)/g, ""));
      const c = f && SHEET_COLUMNS.find((x) => !cols.has(x.key) && (x.names as readonly string[]).includes(f));
      if (c) cols.set(c.key, i);
    });
    if (cols.has("name") && cols.size >= 2) return { r, cols };
  }
  return null;
}

/** So bảng với các món đang có: khớp theo mã hàng, không có mã thì theo tên và quy cách. Ô trống là giữ như cũ. */
export function planSheet(sheets: SheetData[], current: Supply[]): SheetPlan | null {
  const sheet = sheets.map((s) => ({ s, h: findHeader(s.rows) })).find((x) => x.h);
  if (!sheet?.h) return null;
  const { s, h } = { s: sheet.s, h: sheet.h };
  const byCode = new Map(current.filter((p) => p.code).map((p) => [p.code!.toLowerCase(), p]));
  const byName = new Map(current.map((p) => [nameKey(p.name, p.pack), p]));
  const used = new Set<string>();
  const seen = new Map<string, number>();
  const rows: RowPlan[] = [];

  for (let r = h.r + 1; r < s.rows.length; r++) {
    const get = (k: Key) => (h.cols.has(k) ? (s.rows[r][h.cols.get(k)!] ?? "").trim() : "");
    const name = get("name"), code = get("code") || null;
    if (![...h.cols.keys()].some((k) => k !== "photo" && get(k))) continue;
    const line = r + 1;
    const image = s.images.get(r) ?? null;
    const bad = (note: string) => rows.push({ line, title: name || code || `Dòng ${line}`, state: "loi", id: null, data: null, notes: [note], warn: null, image: null });

    const old = (code && byCode.get(code.toLowerCase())) || byName.get(nameKey(name, get("pack") || null)) || null;
    if (!name && !old) { bad("Thiếu tên hàng."); continue; }
    const dup = [code ? `m:${code.toLowerCase()}` : null, `t:${nameKey(name || old!.name, get("pack") || old?.pack || null)}`].filter((x): x is string => !!x);
    const twice = dup.map((k) => seen.get(k)).find((x) => x);
    if (twice || (old && used.has(old.id))) { bad(`Trùng với dòng ${twice ?? "ở trên"}.`); continue; }
    const price = readSheetPrice(get("price"));
    if (price === "invalid") { bad(`Không đọc được giá “${get("price")}”.`); continue; }
    const kindText = get("kind");
    const kind = readKind(kindText) ?? (kindText ? null : (old?.kind ?? readKind(name)));
    if (!kind) { bad(kindText ? `Chưa hiểu loại “${kindText}”. Ghi: ${SUPPLY_KINDS.map((k) => k.label).join("; ")}.` : "Thiếu loại hàng."); continue; }
    const cropText = get("crops");
    const res = cleanSupply({
      kind,
      code: code ?? old?.code ?? null,
      name: name || old!.name,
      pack: get("pack") || old?.pack || null,
      price: price === "hoi" ? null : (price ?? old?.price ?? null),
      uses: get("uses") || old?.uses || null,
      crops: cropText ? readCrops(cropText) : (old?.crops ?? []),
      in_stock: readStock(get("stock")) ?? old?.in_stock ?? true,
    });
    if ("error" in res) { bad(res.error); continue; }
    dup.forEach((k) => seen.set(k, line));
    if (old) used.add(old.id);
    const d = res.ok;
    const notes: string[] = [];
    if (old) {
      if (old.price !== d.price) notes.push(`Giá ${money(old.price)} thành ${money(d.price)}`);
      if (old.in_stock !== d.in_stock) notes.push(d.in_stock ? "Có hàng lại" : "Hết hàng");
      if (old.name !== d.name) notes.push(`Đổi tên, trước là ${old.name}`);
      if (old.kind !== d.kind) notes.push(`Đổi sang ${supplyKind(d.kind)!.label.toLowerCase()}`);
      if (old.pack !== d.pack) notes.push(`Quy cách ${d.pack}`);
      if (old.uses !== d.uses) notes.push("Sửa công dụng");
      if (old.crops.join() !== d.crops.join()) notes.push(`Dùng cho cây: ${d.crops.map(cropName).join(", ")}`);
      if (old.code !== d.code) notes.push(`Mã hàng ${d.code}`);
    } else notes.push([supplyKind(d.kind)!.label, d.pack, money(d.price)].filter(Boolean).join(", "));
    const jump = old?.price && d.price ? d.price / old.price : 1;
    const warn = res.moved
      ? "Đây là thuốc nên xếp vào mục Thuốc."
      : d.price != null && d.price < 3000
        ? `Giá chỉ ${money(d.price)}, coi lại có thiếu số 0 không.`
        : jump >= 3 || jump <= 1 / 3
          ? "Giá lệch nhiều so với giá cũ, bạn coi lại."
          : null;
    rows.push({ line, title: d.name, state: old ? (notes.length ? "doi" : "cu") : "moi", id: old?.id ?? null, data: d, notes, warn, image });
  }
  return { rows, missing: current.filter((p) => !used.has(p.id)) };
}

const row = (p: Pick<Supply, "code" | "name" | "kind" | "pack" | "price" | "uses" | "crops" | "in_stock">) => [
  p.code, p.name, supplyKind(p.kind)!.label, p.pack, p.price ?? "Gọi hỏi", p.uses, p.crops.map(cropName).join(", "), p.in_stock ? "Còn" : "Hết", null,
];

const GUIDE = [
  ["Cột", "Ghi gì"],
  ["Mã hàng", "Mã riêng của cửa hàng, ví dụ P01. Lần sau cập nhật, app dò theo mã này. Không có mã thì app dò theo tên và quy cách."],
  ["Tên hàng", "Bắt buộc."],
  ["Loại hàng", `Bắt buộc. Chọn một: ${SUPPLY_KINDS.map((k) => k.label).join("; ")}.`],
  ["Quy cách", "Bao 50 ký, chai 100 ml, cái, đôi..."],
  ["Giá bán (đồng)", "Ghi đủ số: 610000. Ghi “Gọi hỏi” nếu không muốn hiện giá."],
  ["Công dụng", "Ghi đúng như trên nhãn."],
  ["Dùng cho cây", "Nhiều cây thì cách nhau dấu phẩy: Lúa, Xoài. Cây nào cũng dùng được thì ghi: Tất cả."],
  ["Còn hàng", "Còn hoặc Hết."],
  ["Hình", "Dán một hình vào đúng dòng của món đó."],
  ["Lưu ý", "Ô để trống thì app giữ như cũ. Xoá một dòng khỏi bảng không làm mất món đó trên app."],
];

/** Bảng để tải về: các món đang có, hoặc bảng trống nếu chưa có món nào. Dòng ví dụ để trang riêng, khỏi đăng nhầm. */
export function sheetFor(products: Supply[]): SheetOut[] {
  const sample = [
    ["P01", "Phân NPK 16-16-8", "Phân bón", "Bao 50 ký", 850000, "Bón thúc, giúp cây ra lá, ra rễ", "Lúa, Bắp", "Còn", null],
    ["N01", "Bình phun đeo vai", "Nông cụ", "20 lít", 950000, "Phun thuốc, phun phân bón lá", "Tất cả", "Còn", null],
    ["B01", "Găng tay cao su dài", "Đồ bảo hộ", "Đôi", 45000, "Che tay khi pha thuốc", "Tất cả", "Còn", null],
  ];
  return [
    { name: "Bảng hàng", widths: SHEET_COLUMNS.map((c) => c.width), rows: [SHEET_COLUMNS.map((c) => c.label), ...products.map(row), ...Array.from({ length: 40 }, () => SHEET_COLUMNS.map(() => null))], choices: { 2: SUPPLY_KINDS.map((k) => k.label), 7: ["Còn", "Hết"] }, tall: true },
    { name: "Ví dụ", widths: SHEET_COLUMNS.map((c) => c.width), rows: [SHEET_COLUMNS.map((c) => c.label), ...sample], tall: true },
    { name: "Hướng dẫn", widths: [22, 90], rows: GUIDE },
  ];
}
