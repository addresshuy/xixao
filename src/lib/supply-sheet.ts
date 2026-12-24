/** Bảng hàng của đại lý: cột nào nghĩa gì, dòng nào là món mới, dòng nào đổi giá. */
import { dayMonth } from "./constants";
import { fold } from "./drug-search";
import type { SheetData, SheetOut } from "./sheet";
import { cleanSupply, cropName, readCrops, readKind, readSheetPrice, readStock, SUPPLY_KINDS, supplyKind, type CleanSupply, type Stock, type Supply } from "./supplies";
import { groupLabel, groupsOf, joinPack, num2, packKg, qtyText, readGroup, readQty, splitPack, unitOf, UNITS } from "./supply-groups";

export const SHEET_COLUMNS = [
  { key: "code", label: "Mã hàng", width: 12, names: ["mahang", "ma", "mahh", "masp", "masanpham", "mavattu", "sku", "code"] },
  { key: "name", label: "Tên hàng", width: 30, names: ["tenhang", "ten", "tensanpham", "tensp", "tenhanghoa", "sanpham", "mathang", "hanghoa", "tenvattu", "name"] },
  { key: "kind", label: "Loại hàng", width: 16, names: ["loaihang", "loai", "danhmuc", "phanloai"] },
  { key: "grp", label: "Nhóm", width: 20, names: ["nhom", "nhomhang"] },
  { key: "unit", label: "Đơn vị", width: 10, names: ["donvi", "donvitinh", "dvt"] },
  { key: "pack", label: "Mỗi bao, chai (ký, ml)", width: 16, names: ["moibaochai", "moibao", "moichai", "quycach", "donggoi", "khoiluong", "trongluong", "dungtich"] },
  { key: "price", label: "Giá bán (đồng)", width: 16, names: ["giaban", "gia", "dongia", "giabanle", "giale", "price", "giabandong", "giadong", "giabanvnd"] },
  { key: "uses", label: "Công dụng", width: 44, names: ["congdung", "tacdung", "mota", "dungdelamgi"] },
  { key: "crops", label: "Dùng cho cây", width: 26, names: ["dungchocay", "dungcho", "cay", "caytrong", "nongsan", "dungchonongsan", "loaicay", "loainongsan"] },
  { key: "stock", label: "Còn hàng", width: 11, names: ["conhang", "tinhtrang", "trangthai"] },
  { key: "add", label: "Số lượng nhập", width: 14, names: ["soluongnhap", "nhapthem", "nhap", "slnhap", "nhapkho"] },
  { key: "cost", label: "Giá nhập (đồng)", width: 16, names: ["gianhap", "giavon", "giamua", "gianhapdong"] },
  { key: "now", label: "Đang tồn (chỉ xem)", width: 14, names: ["dangton"] },
  { key: "count", label: "Đếm lại kho", width: 14, names: ["demlaikho", "demlai", "kiemke", "tonkho", "ton", "soluongton", "slton", "toncuoi"] },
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
  /** Nhập, đếm kho theo dòng này. `again`: giống hệt lần nhập gần nhất nên mặc định không cộng nữa. */
  stock: { add: number; cost: number | null; count: number | null; again: string | null } | null;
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
export function planSheet(sheets: SheetData[], current: Supply[], stock: Map<string, Stock> = new Map()): SheetPlan | null {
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
    const bad = (note: string) => rows.push({ line, title: name || code || `Dòng ${line}`, state: "loi", id: null, data: null, notes: [note], warn: null, image: null, stock: null });

    // Đơn vị: cột riêng, hoặc chữ ghi kèm số lượng ("200 chai"); phân chỉ ghi số ký thì hiểu là bao
    const said = unitOf(get("add").replace(/^[\d.,\s]+/, ""));
    const size = get("pack");
    const isFert = [get("kind"), get("grp"), name].some((x) => readKind(x) === "phan");
    const unit = get("unit") || (said && said !== "ký" ? said : "") || (isFert && /^\d+([.,]\d+)?\s*(kg|ký|ky)?$/i.test(size) ? "Bao" : "");
    const typed = joinPack(unit, size);
    const old = (code && byCode.get(code.toLowerCase())) || byName.get(nameKey(name, typed)) || null;
    if (!name && !old) { bad("Thiếu tên hàng."); continue; }
    const dup = [code ? `m:${code.toLowerCase()}` : null, `t:${nameKey(name || old!.name, typed || old?.pack || null)}`].filter((x): x is string => !!x);
    const twice = dup.map((k) => seen.get(k)).find((x) => x);
    if (twice || (old && used.has(old.id))) { bad(`Trùng với dòng ${twice ?? "ở trên"}.`); continue; }
    const price = readSheetPrice(get("price"));
    if (price === "invalid") { bad(`Không đọc được giá “${get("price")}”.`); continue; }
    const kindText = get("kind"), grpText = get("grp");
    // Bảng của phần mềm bán hàng hay chỉ có cột nhóm ("Phân đạm"), nên loại và nhóm đọc bù cho nhau
    const kind = readKind(kindText) ?? (kindText ? (readGroup(kindText, null)?.kind ?? null) : (readKind(grpText) ?? readGroup(grpText, null)?.kind ?? old?.kind ?? readKind(name)));
    if (!kind) { bad(kindText ? `Chưa hiểu loại “${kindText}”. Ghi: ${SUPPLY_KINDS.map((k) => k.label).join("; ")}.` : "Thiếu loại hàng."); continue; }
    const cropText = get("crops");
    // Chỉ ghi đơn vị, bỏ trống cỡ thì giữ cỡ cũ; khác nhau chữ hoa thường thì coi như cũ
    const was = splitPack(old?.pack);
    const full = typed && !size && was.size && (!was.unit || fold(was.unit) === fold(unit)) ? joinPack(unit, was.size) : typed;
    const pack = !full || (old?.pack && fold(full) === fold(old.pack)) ? (old?.pack ?? null) : full;
    const add = readQty(get("add"), pack);
    if (add === "invalid") { bad(`Không đọc được số nhập “${get("add")}”. Ghi 200 hoặc 10 tấn.`); continue; }
    if (add === "no_pack") { bad(`Chưa ghi mỗi bao mấy ký nên không đổi được ${get("add")} ra số bao. Ghi 50 ký vào cột Mỗi bao, chai.`); continue; }
    const cost = readSheetPrice(get("cost"));
    if (cost === "invalid") { bad(`Không đọc được giá nhập “${get("cost")}”.`); continue; }
    // Cột "Tồn kho" của bảng khác có khi ghi chữ Còn / Hết
    const counted = readQty(get("count"), pack);
    if (counted === "no_pack" || (counted === "invalid" && /\d/.test(get("count")))) { bad(`Không đọc được tồn kho “${get("count")}”.`); continue; }
    const count = typeof counted === "number" ? counted : null;
    const stockText = get("stock") || (counted === "invalid" ? get("count") : "");
    const grp = readGroup(grpText, kind)?.grp ?? readGroup(kindText, kind)?.grp ?? (old?.kind === kind && old.name === (name || old.name) ? old.grp : null);
    const res = cleanSupply({
      kind,
      grp,
      code: code ?? old?.code ?? null,
      name: name || old!.name,
      pack,
      price: price === "hoi" ? null : (price ?? old?.price ?? null),
      uses: get("uses") || old?.uses || null,
      crops: cropText ? readCrops(cropText) : (old?.crops ?? []),
      in_stock: readStock(stockText) ?? old?.in_stock ?? true,
    });
    if ("error" in res) { bad(res.error); continue; }
    dup.forEach((k) => seen.set(k, line));
    if (old) used.add(old.id);
    const d = res.ok;
    const have = old ? stock.get(old.id) : undefined;
    const costNum = typeof cost === "number" ? cost : null;
    const again = add && have?.last_on && have.last_qty === add && (costNum == null || have.cost === costNum) ? have.last_on : null;
    const move = add || (count != null && count !== have?.qty) ? { add: add ?? 0, cost: costNum, count: count !== have?.qty ? count : null, again } : null;
    const before = have?.qty ?? 0;
    const after = move ? (move.count ?? before) + (again ? 0 : move.add) : before;
    // Có theo dõi kho thì còn hay hết đi theo số trong kho, bảng cũ ghi "Còn" không làm sai
    if ((have || move) && after <= 0) d.in_stock = false;
    else if (move && before <= 0) d.in_stock = true;
    const notes: string[] = [];
    if (old) {
      if (old.price !== d.price) notes.push(`Giá ${money(old.price)} thành ${money(d.price)}`);
      if (old.in_stock !== d.in_stock) notes.push(d.in_stock ? "Có hàng lại" : "Hết hàng");
      if (old.name !== d.name) notes.push(`Đổi tên, trước là ${old.name}`);
      if (old.kind !== d.kind) notes.push(`Đổi sang ${supplyKind(d.kind)!.label.toLowerCase()}`);
      if (old.kind === d.kind && old.grp !== d.grp && d.grp) notes.push(`Nhóm ${groupLabel(d.kind, d.grp)}`);
      if (old.pack !== d.pack) notes.push(`Quy cách ${d.pack}`);
      if (old.uses !== d.uses) notes.push("Sửa công dụng");
      if (old.crops.join() !== d.crops.join()) notes.push(`Dùng cho cây: ${d.crops.map(cropName).join(", ")}`);
      if (old.code !== d.code) notes.push(`Mã hàng ${d.code}`);
    } else notes.push([supplyKind(d.kind)!.label, groupLabel(d.kind, d.grp), d.pack, money(d.price)].filter(Boolean).join(", "));
    if (move) {
      if (move.count != null) notes.push(have ? `Đếm lại: ${num2(before)} thành ${qtyText(move.count, d.pack)}` : `Trong kho có ${qtyText(move.count, d.pack, true)}`);
      if (move.add) notes.push(again ? `Đã nhập ${qtyText(move.add, d.pack)} hôm ${dayMonth(again)}` : `Nhập ${qtyText(move.add, d.pack, true)}${costNum ? ` giá ${money(costNum)}` : ""}, kho thành ${qtyText(after, d.pack, true)}`);
    }
    const jump = old?.price && d.price ? d.price / old.price : 1;
    const warn = res.moved
      ? "Đây là thuốc nên xếp vào mục Thuốc."
      : d.price != null && d.price < 3000
        ? `Giá chỉ ${money(d.price)}, coi lại có thiếu số 0 không.`
        : jump >= 3 || jump <= 1 / 3
          ? "Giá lệch nhiều so với giá cũ, bạn coi lại."
          : costNum && d.price && costNum > d.price
            ? "Giá nhập cao hơn giá bán, bạn coi lại."
            : move && d.kind === "phan" && unitOf(d.pack) === "bao" && !packKg(d.pack)
              ? "Chưa ghi mỗi bao mấy ký nên app chưa tính ra tấn được."
              : null;
    rows.push({ line, title: d.name, state: old ? (notes.length ? "doi" : "cu") : "moi", id: old?.id ?? null, data: d, notes, warn, image, stock: move });
  }
  return { rows, missing: current.filter((p) => !used.has(p.id)) };
}

const KEYS = SHEET_COLUMNS.map((c) => c.key);
const line = (cells: Partial<Record<Key, string | number | null>>) => KEYS.map((k) => cells[k] ?? null);
const row = (p: Supply, s: Stock | undefined) => line({
  code: p.code, name: p.name, kind: supplyKind(p.kind)!.label, grp: groupLabel(p.kind, p.grp), unit: splitPack(p.pack).unit, pack: splitPack(p.pack).size, price: p.price ?? "Gọi hỏi", uses: p.uses,
  crops: p.crops.map(cropName).join(", "), stock: p.in_stock ? "Còn" : "Hết", now: s ? s.qty : null,
});
const GROUP_NAMES = [...new Set(["phan", "thuoc", "giong"].flatMap((k) => groupsOf(k).map((g) => g.label)))];

const GUIDE = [
  ["Cột", "Ghi gì"],
  ["Mã hàng", "Mã riêng của cửa hàng, ví dụ P01. Lần sau cập nhật, app dò theo mã này. Không có mã thì app dò theo tên và cỡ bao, chai."],
  ["Tên hàng", "Bắt buộc."],
  ["Loại hàng", `Bắt buộc. Chọn một: ${SUPPLY_KINDS.map((k) => k.label).join("; ")}.`],
  ["Nhóm", `Ghi: ${GROUP_NAMES.join("; ")}. Để trống thì app tự đoán theo tên hàng.`],
  ["Đơn vị", "Đếm hàng theo gì: Bao, Chai, Gói, Can, Cái, Đôi... Phân thường là Bao, thuốc là Chai hoặc Gói."],
  ["Mỗi bao, chai (ký, ml)", "Một bao mấy ký, một chai bao nhiêu ml: 50 ký, 100 ml, 15 g. Cái, đôi thì để trống."],
  ["Giá bán (đồng)", "Ghi đủ số: 610000. Ghi “Gọi hỏi” nếu không muốn hiện giá."],
  ["Công dụng", "Ghi đúng như trên nhãn."],
  ["Dùng cho cây", "Nhiều cây thì cách nhau dấu phẩy: Lúa, Xoài. Cây nào cũng dùng được thì ghi: Tất cả."],
  ["Còn hàng", "Còn hoặc Hết. Món có theo dõi kho thì app tự đổi theo số trong kho."],
  ["Số lượng nhập", "Đợt này nhập bao nhiêu bao, bao nhiêu chai: ghi 200. App cộng vào kho, phân thì tính luôn ra tấn. Quen tính tấn thì ghi 10 tấn, app đổi ra bao."],
  ["Giá nhập (đồng)", "Giá mua vào của một bao, một chai. Chỉ bạn thấy."],
  ["Đang tồn (chỉ xem)", "App điền sẵn số đang có trong kho lúc tải bảng. Sửa cột này không có tác dụng."],
  ["Đếm lại kho", "Chỉ ghi khi bạn vừa đếm kho, hoặc lần đầu dùng app. App lấy đúng số này làm số tồn."],
  ["Hình", "Dán một hình vào đúng dòng của món đó."],
  ["Lưu ý", "Ô để trống thì app giữ như cũ. Xoá một dòng khỏi bảng không làm mất món đó trên app."],
];

/** Bảng để tải về: các món đang có, hoặc bảng trống nếu chưa có món nào. Dòng ví dụ để trang riêng, khỏi đăng nhầm. */
export function sheetFor(products: Supply[], stock: Map<string, Stock> = new Map()): SheetOut[] {
  const sample = [
    line({ code: "P01", name: "Phân NPK 16-16-8", kind: "Phân bón", grp: "NPK", unit: "Bao", pack: "50 ký", price: 850000, uses: "Bón thúc, giúp cây ra lá, ra rễ", crops: "Lúa, Bắp", stock: "Còn", add: 200, cost: 780000 }),
    line({ code: "T01", name: "Thuốc trừ sâu cuốn lá", kind: "Thuốc", grp: "Trừ sâu, rầy", unit: "Chai", pack: "100 ml", price: 45000, uses: "Ghi đúng như trên nhãn", crops: "Lúa", stock: "Còn", add: 100, cost: 36000 }),
    line({ code: "N01", name: "Bình phun đeo vai", kind: "Nông cụ", unit: "Cái", pack: "20 lít", price: 950000, uses: "Phun thuốc, phun phân bón lá", crops: "Tất cả", stock: "Còn", add: 5, cost: 800000 }),
    line({ code: "B01", name: "Găng tay cao su dài", kind: "Đồ bảo hộ", unit: "Đôi", price: 45000, uses: "Che tay khi pha thuốc", crops: "Tất cả", stock: "Còn", count: 60 }),
  ];
  const widths = SHEET_COLUMNS.map((c) => c.width), head = SHEET_COLUMNS.map((c) => c.label);
  const at = (k: Key) => KEYS.indexOf(k);
  return [
    { name: "Bảng hàng", widths, rows: [head, ...products.map((p) => row(p, stock.get(p.id))), ...Array.from({ length: 40 }, () => head.map(() => null))], choices: { [at("unit")]: [...new Set(Object.values(UNITS).flat())], [at("kind")]: SUPPLY_KINDS.map((k) => k.label), [at("stock")]: ["Còn", "Hết"] }, tall: true },
    { name: "Ví dụ", widths, rows: [head, ...sample], tall: true },
    { name: "Hướng dẫn", widths: [24, 96], rows: GUIDE },
  ];
}
