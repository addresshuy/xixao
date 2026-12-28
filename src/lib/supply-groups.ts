/** Nhóm hàng của đại lý (đạm, lân, kali, trừ sâu, trừ bệnh...) và cách đổi "10 tấn" ra số bao. */
import type { SupplyKind } from "./supplies";

type Group = { value: string; label: string; test: RegExp };
const unaccent = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase();
const plain = (s: string) => unaccent(s).replace(/[^a-z0-9]+/g, " ").trim();

/** Thứ tự quan trọng: tên khớp nhóm nào trước thì xếp vào nhóm đó ("NPK bón lá" là bón lá, "DAP" trước "đạm"). */
const GROUPS: Partial<Record<SupplyKind, Group[]>> = {
  phan: [
    { value: "bon_la", label: "Bón lá, vi lượng", test: /\b(bon la|phun la|qua la|vi luong|trung luong|canxi|bo kem|amino)\b/ },
    { value: "huu_co", label: "Hữu cơ, vi sinh", test: /\b(huu co|vi sinh|phan (ga|bo|ca|chuong|trun)|humic|compost|tricho\w*)\b/ },
    { value: "npk", label: "NPK", test: /\bnpk\b|\b\d{1,2} \d{1,2} \d{1,2}\b/ },
    { value: "dap", label: "DAP", test: /\bdap\b|\b18 46\b/ },
    { value: "lan", label: "Lân", test: /\b(lan|super lan|supe|photphat|phosphate)\b/ },
    { value: "kali", label: "Kali", test: /\b(kali|kcl|mop|k2so4)\b/ },
    { value: "dam", label: "Đạm, urê", test: /\b(ure|urea|u re|dam|sa|nitrat|n46)\b/ },
    { value: "voi", label: "Vôi, cải tạo đất", test: /^(phan )?voi\b|\bvoi (bot|nong)\b|\b(dolomite?|cai tao dat|thach cao|ha phen)\b/ },
  ],
  thuoc: [
    { value: "co", label: "Trừ cỏ", test: /\b(tru|diet) co\b|\bdiet mam\b|\bco dai\b|^co$/ },
    { value: "oc", label: "Trừ ốc", test: /\b(tru|diet|bay|ba) oc\b|\boc (buou|sen)\b|^oc$/ },
    { value: "chuot", label: "Trừ chuột", test: /\bchuot\b/ },
    { value: "sau", label: "Trừ sâu, rầy", test: /\b(tru|diet|tri) sau\b|\bsau (duc|cuon|to|xanh|khoang|ve|an|ray|benh)\b|^sau$|\b(ray|nhen|bo (tri|xit|ha|nhay)|rep|ruoi|tuyen trung)\b/ },
    { value: "benh", label: "Trừ bệnh", test: /\b(benh|(tru|tri|diet) nam|nam benh|dao on|thoi|chay la|kho van|than thu|vi khuan|lem lep|xi mu|dom la|gi sat)\b/ },
    { value: "kich", label: "Kích thích, dưỡng cây", test: /\b(kich thich|duong|dieu hoa|ra re|ra hoa|dau trai|tang truong|sinh truong)\b/ },
  ],
  giong: [
    { value: "lua", label: "Lúa", test: /\b(lua|nep|om ?\d+|dai thom|st ?2[45]|ir ?\d+)\b/ },
    { value: "rau", label: "Rau, đậu, bắp", test: /\b(rau|cai|dau|bap|ngo|dua (leo|hau|gang)|bau|bi|muop|ot|ca (chua|tim|phao)|kho qua|hanh|xa lach|khoai)\b/ },
    { value: "cay", label: "Cây ăn trái", test: /\b(sau rieng|xoai|mit|buoi|cam|quyt|chanh|nhan|oi|thanh long|dua|chuoi|bo|chom chom|vu sua|mang cau|cay con)\b/ },
  ],
};
const OTHER = { value: "khac", label: "Khác" };

export const groupsOf = (kind: string | null | undefined): { value: string; label: string }[] => {
  const g = GROUPS[kind as SupplyKind];
  return g ? [...g, OTHER] : [];
};
export const groupLabel = (kind: string, grp: string | null | undefined) => groupsOf(kind).find((g) => g.value === grp)?.label ?? null;

/** Các nhóm đang có trong mấy món này, theo thứ tự quen, kèm số món. */
export function groupsIn(items: { kind: string; grp: string | null }[]) {
  const kind = items[0]?.kind;
  return groupsOf(kind).map((g) => ({ ...g, n: items.filter((p) => p.grp === g.value).length })).filter((g) => g.n > 0);
}

const DRUG_GROUP: Record<string, string> = {
  tricyclazole: "benh", isoprothiolane: "benh", hexaconazole: "benh", validamycin: "benh", copper: "benh", azoxystrobin: "benh", difenoconazole: "benh",
  "difeno-propi": "benh", mancozeb: "benh", metalaxyl: "benh", fosetyl: "benh", niclosamide: "oc", metaldehyde: "oc",
};

/** Đoán nhóm: chữ trong tên trước, rồi tới thuốc có trong danh mục (`drugKey`), rồi công dụng. Phân, giống chỉ coi tên vì công dụng hay nhắc nhiều nhóm. Không rõ thì để "Khác". */
export function guessGroup(kind: string, name: string, uses: string | null, drugKey?: string | null): string | null {
  const g = GROUPS[kind as SupplyKind];
  if (!g) return null;
  const find = (s: string) => g.find((x) => x.test.test(plain(s)))?.value;
  return find(name) ?? (kind === "thuoc" && drugKey ? (DRUG_GROUP[drugKey] ?? "sau") : null) ?? (kind === "thuoc" ? find(uses ?? "") : null) ?? OTHER.value;
}

/** Đọc cột "Nhóm": "Phân đạm", "Thuốc trừ sâu"... Trả về loại hàng và nhóm; null = không hiểu. */
export function readGroup(raw: string, kind: string | null): { kind: SupplyKind; grp: string } | null {
  const s = plain(raw);
  if (!s) return null;
  const kinds = (kind ? [kind] : /thuoc/.test(s) ? ["thuoc"] : /giong/.test(s) ? ["giong"] : /phan/.test(s) ? ["phan"] : ["phan", "thuoc", "giong"]) as SupplyKind[];
  for (const k of kinds) {
    const g = GROUPS[k]?.find((x) => plain(x.label) === s) ?? GROUPS[k]?.find((x) => x.test.test(s));
    if (g) return { kind: k, grp: g.value };
  }
  return null;
}

const num = (s: string) => Number(/^\d{1,3}([.,]\d{3})+$/.test(s) ? s.replace(/[.,]/g, "") : s.replace(",", "."));

/** "Bao 50 ký" là 50. null = quy cách không ghi ký. */
export function packKg(pack: string | null | undefined): number | null {
  const m = unaccent(pack ?? "").match(/(\d+(?:[.,]\d+)?)\s*(kg|ky|ki|kilo|tan)\b/);
  if (!m) return null;
  const n = num(m[1]) * (m[2] === "tan" ? 1000 : 1);
  return n > 0 ? n : null;
}

/** "200", "200 bao", "10 tấn", "500 ký" ra số bao. */
export function readQty(raw: string, pack: string | null): number | null | "invalid" | "no_pack" {
  const s = unaccent(raw).trim();
  if (!s) return null;
  const m = s.match(/^(\d[\d.,]*)\s*([a-z]*)$/);
  if (!m) return "invalid";
  const n = num(m[1]);
  if (!Number.isFinite(n) || n < 0) return "invalid";
  const kg = /^tan$/.test(m[2]) ? n * 1000 : /^(kg|ky|ki|kilo)$/.test(m[2]) ? n : null;
  if (kg == null) return n > 1_000_000 ? "invalid" : Math.round(n * 100) / 100;
  const per = packKg(pack);
  return per ? Math.round((kg / per) * 100) / 100 : "no_pack";
}

/** Đơn vị bán hay gặp, theo loại hàng: phân tính bao, thuốc tính chai. Cái đầu là mặc định. */
export const UNITS: Record<string, string[]> = {
  phan: ["Bao", "Gói", "Can", "Chai", "Xô"],
  thuoc: ["Chai", "Gói", "Can", "Hộp", "Bao"],
  giong: ["Bao", "Gói", "Cây", "Bầu"],
  khac: ["Cái", "Đôi", "Bộ", "Cuộn", "Hộp"],
};
export const unitsFor = (kind: string) => UNITS[kind] ?? UNITS.khac;

/** Ghép đơn vị với cỡ: "Bao" và "50" ra "Bao 50 ký", "Chai" và "100 ml" ra "Chai 100 ml". Bao chỉ ghi số thì hiểu là ký. */
export function joinPack(unit: string, size: string): string | null {
  const u = unit.trim().toLowerCase();
  let z = size.trim();
  if (unitOf(z) && /\s/.test(z)) return z; // cột quy cách đã ghi đủ "Bao 50 ký"
  if (/^\d+([.,]\d+)?$/.test(z)) {
    if (u === "bao") z += " ký";
    else if (num(z) >= 10 && u === "chai") z += " ml";
    else if (num(z) >= 10 && u === "gói") z += " g";
  }
  const name = u === z.toLowerCase() ? "" : u;
  return [name && name.charAt(0).toUpperCase() + name.slice(1), z].filter(Boolean).join(" ") || null;
}
/** Tách "Bao 50 ký" thành "Bao" và "50 ký". */
export function splitPack(pack: string | null | undefined): { unit: string; size: string } {
  const s = (pack ?? "").trim();
  if (!unitOf(s)) return { unit: "", size: s };
  const [w, ...rest] = s.split(/\s+/);
  return { unit: w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(), size: rest.join(" ") };
}

/** Chữ đứng sau số lượng: "Bao 50 ký" là "bao", "chai 100 ml" là "chai"; không rõ thì để trống. */
export function unitOf(pack: string | null | undefined) {
  const w = (pack ?? "").trim().split(/\s+/)[0]?.toLowerCase() ?? "";
  return /^(bao|chai|gói|can|thùng|hộp|lon|túi|bịch|cái|cây|đôi|bộ|cuộn|xô|phuy|kg|ký|lít|tấm|hũ|lọ|bầu|khay)$/.test(w) ? (w === "kg" ? "ký" : w) : "";
}
export const num2 = (n: number) => (Math.round(n * 100) / 100).toLocaleString("vi-VN", { maximumFractionDigits: 2 });
const weight = (kg: number) => (Math.abs(kg) >= 1000 ? `${num2(kg / 1000)} tấn` : `${num2(kg)} ký`);
/** "200 bao", kèm "(10 tấn)" khi `kg` và quy cách có ghi ký. */
export function qtyText(n: number, pack: string | null | undefined, kg = false) {
  const per = kg ? packKg(pack) : null;
  const w = per && n && unitOf(pack) !== "ký" ? ` (${weight(n * per)})` : "";
  return `${num2(n)}${unitOf(pack) ? ` ${unitOf(pack)}` : ""}${w}`;
}

/** Cộng nhiều món cùng nhóm: "200 chai, 50 gói", hoặc "240 bao (12 tấn)" khi món nào cũng ghi ký. */
export function sumText(items: { n: number; pack: string | null }[]) {
  const by = new Map<string, number>();
  for (const i of items) by.set(unitOf(i.pack), (by.get(unitOf(i.pack)) ?? 0) + i.n);
  const used = [...by].filter(([, n]) => n !== 0);
  const text = (used.length ? used : [...by].slice(0, 1)).map(([u, n]) => `${num2(n)}${u ? ` ${u}` : ""}`).join(", ");
  const kg = items.every((i) => packKg(i.pack)) ? items.reduce((t, i) => t + i.n * packKg(i.pack)!, 0) : 0;
  return kg ? `${text} (${weight(kg)})` : text;
}
