/** Vai trò "Chợ, bách hoá": chợ đầu mối, siêu thị, bách hoá, và thương lái lớn bán cho chợ đầu mối. Cần hàng đều, đủ số, về đúng chỗ đúng giờ (migration 0035). */
import { addDays, dayMonth } from "./constants";
import { dealItem, dealKg, type Deal } from "./deal";
import { formatQty, type BuyRequest } from "./market";
import { marketKey } from "./market-crops";

export const BUY_KINDS = [
  { value: "cho_dau_moi", icon: "🏪", label: "Chợ đầu mối", sub: "Sạp, kho trong chợ", place: "Ví dụ: Sạp B12, chợ đầu mối Bình Minh" },
  { value: "sieu_thi", icon: "🧺", label: "Siêu thị", sub: "Nhận hàng ở kho", place: "Ví dụ: Kho rau siêu thị An Phú, cổng số 2" },
  { value: "bach_hoa", icon: "🏠", label: "Bách hoá", sub: "Cửa hàng bán mỗi ngày", place: "Ví dụ: Bách hoá Cô Ba, 12 Lê Lợi" },
  { value: "thuong_lai", icon: "🚚", label: "Vựa lớn", sub: "Thương lái bán cho chợ đầu mối", place: "Ví dụ: Kho Ba Tâm, xã Phú Hòa" },
] as const;
export type BuyKind = (typeof BUY_KINDS)[number]["value"];

export const buyKind = (v: string | null | undefined) => BUY_KINDS.find((k) => k.value === v) ?? null;
/** Chợ, siêu thị, bách hoá mua trực tiếp của nông dân; khác với thương lái lớn bán lại cho chợ đầu mối. */
export const isRetail = (v: string | null | undefined) => !!v && v !== "thuong_lai" && !!buyKind(v);

const OWN_WORD: Record<string, string[]> = { cho_dau_moi: ["chợ"], sieu_thi: ["siêu thị"], bach_hoa: ["bách hoá", "bách hóa", "cửa hàng", "tạp hoá", "tạp hóa"], thuong_lai: ["vựa"] };
/** Tên cho bà con dễ nhận: loại, tên riêng, huyện. "Bách hoá Cô Ba, Cái Bè"; tên đã có chữ "Siêu thị" thì khỏi lặp. */
export function placeName(p: { buy_kind: string | null | undefined; full_name: string | null | undefined; district?: string | null }) {
  const k = buyKind(p.buy_kind);
  const name = p.full_name?.trim() || "Người mua";
  const full = !k || OWN_WORD[k.value].some((w) => name.toLowerCase().startsWith(w)) ? name : `${k.label} ${name}`;
  const district = p.district?.replace(/^(huyện|thị xã|thành phố|quận)\s+/i, "").trim();
  return district && !full.toLowerCase().includes(district.toLowerCase()) ? `${full}, ${district}` : full;
}

/** "Mua trực tiếp", hoặc thương lái lớn thì nói bán cho chợ nào. */
export const buysHow = (v: string | null | undefined, market?: string | null) => (!buyKind(v) ? null : isRetail(v) ? "Mua trực tiếp" : `Bán cho ${market ?? "chợ đầu mối"}`);

const PER: Record<string, string> = { hang_ngay: "mỗi ngày", hang_tuan: "mỗi tuần", hang_thang: "mỗi tháng", ca_vu: "cả vụ" };
/** "300 ký mỗi ngày"; mua một lần thì chỉ "300 ký". */
export const needQty = (r: Pick<BuyRequest, "quantity_kg" | "frequency">) => [formatQty(r.quantity_kg), PER[r.frequency]].filter(Boolean).join(" ");
export const qtyQuestion = (frequency: string) => (PER[frequency] ? `Cần bao nhiêu ${PER[frequency]}?` : "Cần mua bao nhiêu?");

/** Kỳ đang tính của tin cần mua. Mỗi ngày: tính cho ngày mai, vì hàng hôm nay đã về rồi. from, to: null là không giới hạn. */
export function needPeriod(r: Pick<BuyRequest, "frequency" | "need_from">, today: string): { from: string | null; to: string | null; label: string } {
  const next = addDays(today, 1);
  if (r.frequency === "hang_ngay") {
    const d = r.need_from > next ? r.need_from : next;
    return { from: d, to: d, label: d === next ? "Ngày mai" : `Ngày ${dayMonth(d)}` };
  }
  const at = r.need_from > today ? r.need_from : today;
  if (r.frequency === "hang_tuan") {
    const from = addDays(at, -((new Date(at + "T00:00:00Z").getUTCDay() + 6) % 7));
    return { from, to: addDays(from, 6), label: from <= today ? "Tuần này" : `Tuần từ ${dayMonth(from)}` };
  }
  if (r.frequency === "hang_thang") {
    const end = new Date(Date.UTC(Number(at.slice(0, 4)), Number(at.slice(5, 7)), 0)).toISOString().slice(0, 10);
    return { from: at.slice(0, 8) + "01", to: end, label: at.slice(0, 7) === today.slice(0, 7) ? "Tháng này" : `Tháng ${Number(at.slice(5, 7))}` };
  }
  return { from: null, to: null, label: "" };
}

export type Need = { r: BuyRequest; label: string; have: number; lack: number };

/**
 * Mỗi tin cần mua đã chốt được bao nhiêu, còn thiếu bao nhiêu trong kỳ.
 * Đơn chốt từ chính tin đó tính trước; đơn mua từ tin bán hoặc ngoài app thì bù vào tin cùng loại còn thiếu, không tính hai lần.
 */
export function needs(requests: BuyRequest[], deals: Deal[], today: string): Need[] {
  const live = deals.filter((d) => d.status === "accepted" || d.status === "done");
  const inside = (d: Deal, p: { from: string | null; to: string | null }) => (!p.from || d.pickup_date >= p.from) && (!p.to || d.pickup_date <= p.to);
  const list = requests.map((r) => {
    const p = needPeriod(r, today);
    return { r, p, key: marketKey(r.crop, r.crop_label), have: live.filter((d) => d.request_id === r.id && inside(d, p)).reduce((s, d) => s + dealKg(d), 0) };
  });
  for (const d of live) {
    if (d.request_id) continue;
    const it = dealItem(d);
    const key = marketKey(it.crop, it.label);
    let left = dealKg(d);
    const same = list.filter((x) => x.key === key && inside(d, x.p) && (x.p.from || d.created_at >= x.r.created_at));
    for (const x of same) {
      const take = Math.min(left, Math.max(0, Number(x.r.quantity_kg) - x.have));
      x.have += take;
      left -= take;
    }
  }
  return list.map(({ r, p, have }) => ({ r, label: p.label, have: Math.round(have * 10) / 10, lack: Math.max(0, Math.round((Number(r.quantity_kg) - have) * 10) / 10) }));
}
