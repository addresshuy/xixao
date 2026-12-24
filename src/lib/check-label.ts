import { bannedIn, readLabel } from "./drug-search";
import { norm } from "./pests";
import { DRUGS } from "./thuoc";

/**
 * Coi chữ máy đọc được trên nhãn thuốc, bao phân: chỗ nào có, chỗ nào thiếu để bà con hỏi lại người bán.
 * Không bao giờ kết luận "hàng thật": hàng giả có thể in nhãn giống hệt.
 */

export type LabelKind = "thuoc" | "phan";
export type CheckKey = "chat" | "so" | "han" | "lo" | "cong-ty";
export type CheckRow = {
  key: CheckKey;
  /** co: đã thấy trên nhãn. thieu: máy chưa thấy. xau: có vấn đề rõ (hết hạn). */
  state: "co" | "thieu" | "xau";
  title: string;
  note: string;
};
export type LabelCheck = { name: string | null; banned: string | null; foreign: boolean; rows: CheckRow[] };

const MONTH = String.raw`(?:(\d{1,2})\s*[/.-]\s*)?(\d{1,2})\s*[/.-]\s*(20\d{2}|\d{2})(?!\d)`;
const MADE = String.raw`(?:\bnsx\b|ngay san xuat|\bmfg\b)`;
const EXPIRES = String.raw`(?:\bhsd\b|han su dung|han dung|\bexp\b)`;

type Ymd = { y: number; m: number; d: number };

/** Ngày đứng ngay sau từ khoá: "HSD: 15/08/2028" hoặc "HSD 08/2028" (hết tháng 8). */
function dateAfter(t: string, word: string): Ymd | null {
  const x = t.match(new RegExp(`${word}[^0-9]{0,12}${MONTH}`));
  if (!x) return null;
  const y = Number(x[3]) + (x[3].length === 2 ? 2000 : 0);
  const m = Number(x[2]);
  const d = x[1] ? Number(x[1]) : 31;
  return m >= 1 && m <= 12 && d >= 1 && d <= 31 ? { y, m, d } : null;
}

/** Hạn dùng ghi bằng ngày, hoặc "3 năm kể từ ngày sản xuất" khi có ngày sản xuất. */
export function expiryOf(text: string): Ymd | null {
  const t = flat(text);
  const made = dateAfter(t, MADE);
  const span = t.match(new RegExp(`${EXPIRES}[^0-9]{0,12}(\\d{1,2})\\s*(nam|thang)`));
  if (span) {
    if (!made) return null;
    const months = made.y * 12 + made.m - 1 + Number(span[1]) * (span[2] === "nam" ? 12 : 1);
    return { y: Math.floor(months / 12), m: (months % 12) + 1, d: made.d };
  }
  return dateAfter(t, EXPIRES);
}

const flat = (s: string) => norm(s).replace(/đ/g, "d").replace(/\s+/g, " ");
const num = (x: Ymd) => x.y * 10000 + x.m * 100 + x.d;

/** Nhãn ghi rõ là thuốc hay phân; không rõ thì null. */
export function kindOf(text: string): LabelKind | null {
  const t = flat(text);
  const drug = /thuoc (?:tr[ui]|bao ve|di?et|sau|benh|co\b)|cndkt|\bbvtv\b|hoat chat/.test(t);
  const fert = /ph[ao]n bon|\bnpk\b|\bhumic\b|fertili[sz]er|p2o5|k2o/.test(t);
  return drug === fert ? null : drug ? "thuoc" : "phan";
}

/** `texts`: chữ đọc được của từng ảnh (mặt trước, mặt sau). `today`: "2026-12-24". */
export function checkLabel(texts: string[], kind: LabelKind, today: string): LabelCheck {
  const text = texts.join("\n");
  const t = flat(text);
  const rows: CheckRow[] = [];
  const add = (key: CheckKey, found: boolean, yes: [string, string], no: [string, string]) =>
    rows.push({ key, state: found ? "co" : "thieu", title: (found ? yes : no)[0], note: (found ? yes : no)[1] });

  let name: string | null = null;
  if (kind === "thuoc") {
    const read = readLabel(text), m = read.matches[0];
    const drug = m && DRUGS.find((d) => d.key === m.key);
    if (read.other) name = `Thuốc có chất ${read.other}`;
    if (drug) name = m.by === "ten" ? drug.brand : `Thuốc có chất ${drug.active}`;
    const amount = /\d\s*(?:g ?\/ ?(?:kg|l|lit)\b|% ?w ?\/ ?[wv]\b)/.test(t);
    if (drug) add("chat", true, [`Hoạt chất: ${drug.active}`, "Có trong danh sách của app"], ["", ""]);
    else if (read.other) add("chat", true, [`Hoạt chất: ${read.other}`, "App chưa có hướng dẫn cho chất này. Coi kỹ liều pha và ngày cách ly trên nhãn."], ["", ""]);
    else add("chat", amount, ["Có ghi hoạt chất", "Chất này chưa có trong danh sách của app"], ["Hoạt chất", "Tìm dòng tên chất kèm số g/kg, g/l hoặc %"]);
    add("so", /so dang k[yi]|\bs[do]dk\b|\bsdk\b|\d+ ?\/ ?cndkt|cndkt ?- ?bvtv/.test(t), ["Số đăng ký", "Có ghi trên nhãn"], ["Số đăng ký", "Tìm chữ “Số đăng ký” hoặc “SĐK”"]);
  } else {
    const parts = /\b(?:nts|n|p2o5(?:hh)?|k2o(?:hh)?|dam|lan|kali)\b[^0-9%]{0,24}\d{1,2}(?:[.,]\d+)? ?%/.test(t) || /thanh ph[a-z]{1,2}\b|\b(?:axit|acid) humic|\bhuu co\b[^0-9%]{0,12}\d{1,2} ?%/.test(t);
    const npk = t.match(/npk[^0-9]{0,6}(\d{1,2}) ?- ?(\d{1,2}) ?- ?(\d{1,2})/);
    if (npk) name = `NPK ${npk[1]}-${npk[2]}-${npk[3]}`;
    add("chat", parts, ["Thành phần", "Có ghi trên bao"], ["Thành phần", "Tìm dòng ghi đạm, lân, kali hay hữu cơ bao nhiêu %"]);
    add("so", /luu hanh|ma so phan bon|\bmspb\b/.test(t), ["Số quyết định lưu hành", "Có ghi trên bao"], ["Số quyết định lưu hành", "Tìm chữ “lưu hành”, “Mã số phân bón” hoặc “MSPB”"]);
  }

  const until = expiryOf(text);
  const [y, m, d] = today.split("-").map(Number);
  if (until) {
    const old = num(until) < num({ y, m, d });
    const shown = `${String(until.m).padStart(2, "0")}/${until.y}`;
    rows.push({ key: "han", state: old ? "xau" : "co", title: `Hạn dùng: ${shown}`, note: old ? "Máy đọc thấy đã hết hạn. Coi lại trên gói, đúng vậy thì đừng mua." : "Còn hạn. Coi lại trên gói cho chắc." });
  } else rows.push({ key: "han", state: "thieu", title: "Hạn dùng", note: "Thường in ở đáy, nắp hoặc mép gói. Coi còn hạn không." });
  add("lo", /\bso lo\b|\blo (?:sx|san xuat)\b|\blot\b|\bbatch\b/.test(t), ["Số lô sản xuất", "Có ghi trên nhãn"], ["Số lô sản xuất", "Thường in gần hạn dùng"]);
  add("cong-ty", /cong ty|\bcty\b|nha may|co\.? ?, ?ltd/.test(t), ["Công ty sản xuất", "Có ghi trên nhãn"], ["Công ty sản xuất", "Tìm tên công ty và địa chỉ rõ ràng"]);

  return {
    name,
    banned: kind === "thuoc" ? bannedIn(text) : null,
    foreign: kind === "phan" && /cong nghe (?:my|nhat|duc|chau au|han quoc|nuoc ngoai|israel|hoa ky)|nguyen lieu nhap khau/.test(t),
    rows,
  };
}
