/** Đơn mua bán sau khi chốt giá: cân hàng, trả tiền, hai bên cùng xác nhận (migration 0031). */
import { formatVND } from "./money";
import { placeName } from "./retail";

export type WeighMode = "bao" | "nhieu" | "xe";
export type WeighState = "dang" | "cho" | "xong" | "xin_sua" | null;

export type DealPerson = {
  id: string;
  full_name: string | null;
  phone: string | null;
  commune: string | null;
  rating_avg: number | null;
  rating_count: number | null;
  vehicles: string[];
  buy_kind?: string | null; haul_on: boolean;
  buy_truck: boolean | null;
  receive_place: string | null;
  receive_hours: string | null;
};

export type DealPayment = {
  id: string;
  offer_id: string;
  amount: number;
  claimed_amount: number | null;
  method: "tien_mat" | "chuyen_khoan";
  deposit: boolean;
  paid_on: string;
  photos: string[];
  by_id: string | null;
  confirmed_at: string | null;
  rejected_at: string | null;
  created_at: string;
};

type Item = { crop: string; crop_label: string; variety: string | null } | null;

export type Deal = {
  id: string;
  listing_id: string | null;
  request_id: string | null;
  from_id: string;
  to_id: string | null;
  buyer_id: string;
  farmer_id: string | null;
  price_per_kg: number;
  quantity_kg: number;
  pickup_date: string;
  terms: string | null;
  status: string;
  created_at: string;
  updated_at: string;
  decided_at: string | null;
  done_at: string | null;
  via: "app" | "goi" | "ngoai";
  confirm_by: string | null;
  truck: "buyer" | "farmer" | null;
  crop: string | null;
  crop_label: string | null;
  off_name: string | null;
  off_phone: string | null;
  track_pay: boolean;
  pay_due: string | null;
  weigh_mode: WeighMode | null;
  tare_per: number | null;
  weigh_state: WeighState;
  weigh_confirm_by: string | null;
  weigh_note: string | null;
  weighed_kg: number | null;
  deduct_kg: number | null;
  final_amount: number | null;
  delivery_id: string | null;
  picked_at: string | null;
  check_state: "hen" | "dat" | "khong" | null;
  check_miss: string[];
  check_note: string | null;
  ask_price: number | null;
  ask_kg: number | null;
  listing: Item;
  request: Item;
  buyer: DealPerson | null;
  farmer: DealPerson | null;
  payments: DealPayment[];
};

const PERSON = "id, full_name, buy_kind, phone, commune, rating_avg, rating_count, vehicles, haul_on, buy_truck, receive_place, receive_hours";
export const PAYMENT_COLUMNS = "id, offer_id, amount, claimed_amount, method, deposit, paid_on, photos, by_id, confirmed_at, rejected_at, created_at";
export const DEAL_COLUMNS = `id, listing_id, request_id, from_id, to_id, buyer_id, farmer_id, price_per_kg, quantity_kg, pickup_date, terms, status, created_at, updated_at,
 decided_at, done_at, via, confirm_by, truck, crop, crop_label, off_name, off_phone, track_pay, pay_due, weigh_mode, tare_per, weigh_state, weigh_confirm_by, weigh_note, weighed_kg, deduct_kg, final_amount, delivery_id, picked_at, check_state, check_miss, check_note, ask_price, ask_kg,
 listing:produce_listings(crop, crop_label, variety), request:buy_requests(crop, crop_label, variety),
 buyer:profiles!produce_offers_buyer_id_fkey(${PERSON}), farmer:profiles!produce_offers_farmer_id_fkey(${PERSON}),
 payments:deal_payments(${PAYMENT_COLUMNS})`;

export const PAY_METHOD = { tien_mat: "tiền mặt", chuyen_khoan: "chuyển khoản" } as const;

/** Thương lái có xe tới ruộng lấy không: theo lời khai, chưa khai thì theo loại xe trong hồ sơ. */
export const buyerHasTruck = (b: { vehicles?: string[] | null; haul_on?: boolean | null; buy_truck?: boolean | null } | null | undefined) =>
  b?.buy_truck ?? ((b?.vehicles?.length ?? 0) > 0 || !!b?.haul_on);

/** Số ký ghi đủ một số lẻ: "4.678,6 ký". */
export const kgExact = (n: number | string) => `${kgNum(n)} ký`;
export const kgNum = (n: number | string) => (Math.round(Number(n) * 10) / 10).toLocaleString("vi-VN", { maximumFractionDigits: 1 });
/** Số ký của một bao, luôn có một số lẻ: "48,0". */
export const bagKg = (n: number | string) => Number(n).toLocaleString("vi-VN", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

type Money = Pick<Deal, "price_per_kg" | "quantity_kg" | "final_amount">;
/** Tiền hàng: cân xong thì số thật, chưa cân thì tính theo số hẹn. */
export const dealTotal = (d: Money) => (d.final_amount != null ? Number(d.final_amount) : Math.round(d.price_per_kg * Number(d.quantity_kg)));
export const dealKg = (d: Pick<Deal, "weighed_kg" | "deduct_kg" | "quantity_kg">) => (d.weighed_kg != null ? Number(d.weighed_kg) - Number(d.deduct_kg ?? 0) : Number(d.quantity_kg));
export const dealPaid = (d: Pick<Deal, "payments">) => d.payments.filter((p) => p.confirmed_at).reduce((s, p) => s + Number(p.amount), 0);
export const dealOwed = (d: Money & Pick<Deal, "payments">) => Math.max(0, dealTotal(d) - dealPaid(d));

export type DealTab = "chua" | "dang" | "du";
/** Đơn nằm ở mục nào: Chưa đủ (giao rồi, còn thiếu tiền), Đang bán / mua, Đã đủ. Null: đã huỷ, bị từ chối. */
export function dealTab(d: Money & Pick<Deal, "status" | "payments" | "track_pay">): DealTab | null {
  if (d.status === "accepted" || d.status === "pending") return "dang";
  if (d.status !== "done") return null;
  return d.track_pay && dealOwed(d) > 0 ? "chua" : "du";
}

export const dealItem = (d: Pick<Deal, "listing" | "request" | "crop_label" | "crop">) => {
  const it = d.listing ?? d.request;
  return { crop: it?.crop ?? d.crop ?? "khac", label: it?.crop_label ?? d.crop_label ?? "Nông sản", variety: it?.variety ?? null };
};
/** "Lúa OM18", "Khoai lang Tím Nhật" */
export const dealTitle = (d: Pick<Deal, "listing" | "request" | "crop_label" | "crop">) => {
  const it = dealItem(d);
  return it.variety && !it.variety.toLowerCase().startsWith(it.label.toLowerCase()) ? `${it.label} ${it.variety}` : (it.variety ?? it.label);
};

/** Người bên kia của đơn, nhìn từ phía mình. */
export function dealOther(d: Deal, me: string) {
  const buying = d.buyer_id === me;
  const p = buying ? d.farmer : d.buyer;
  return { id: p?.id ?? null, name: (!buying && p?.buy_kind ? placeName({ buy_kind: p.buy_kind, full_name: p.full_name }) : p?.full_name) ?? d.off_name ?? (buying ? "Chủ ruộng" : "Người mua"), phone: p?.phone ?? (buying ? d.off_phone : null), person: p, buying };
}

/** "Bao" khi cân từng bao, "Lần" khi cân nhiều bao một lần, "Xe" khi cân cả xe. */
export const weighUnit = (m: WeighMode | null) => (m === "xe" ? "Xe" : m === "nhieu" ? "Lần" : "Bao");

/** Phiếu gửi qua Zalo: đủ số ký, giá, tiền, còn thiếu. */
export function receiptText(d: Deal, me: string) {
  const o = dealOther(d, me);
  const owed = dealOwed(d);
  const mine = o.buying ? d.buyer?.full_name : d.farmer?.full_name;
  return [
    `Phiếu mua bán ${dealTitle(d)}`,
    `Người bán: ${o.buying ? o.name : mine}`,
    `Người mua: ${o.buying ? mine : o.name}`,
    `Số ký: ${kgExact(dealKg(d))}`,
    `Giá một ký: ${formatVND(d.price_per_kg)}`,
    `Tiền hàng: ${formatVND(dealTotal(d))}`,
    d.track_pay ? (owed ? `Đã trả: ${formatVND(dealPaid(d))}. Còn thiếu: ${formatVND(owed)}` : "Đã trả đủ") : null,
  ]
    .filter(Boolean)
    .join("\n");
}

export const DEAL_ERRORS: Record<string, string> = {
  banned: "Tài khoản đang bị khoá.",
  bad: "Có số chưa đúng. Bạn xem lại giúp mình nhé.",
  not_open: "Tin này không còn nữa.",
  not_buyer: "Một bên phải là Chợ, bách hoá mới ghi đơn được.",
  no_call: "Bạn bấm Gọi hoặc Zalo cho người này trước, rồi mới ghi giá.",
  limit: "Bạn ghi nhiều quá trong một ngày. Mai ghi tiếp nhé.",
  not_yours: "Đơn này không phải của bạn.",
  not_allowed: "Đơn đang ở bước khác, không làm được việc này.",
  locked: "Bảng cân đã khoá, chờ bên kia xác nhận.",
  empty: "Chưa cân lần nào.",
};
export const dealError = (code: unknown) => DEAL_ERRORS[String(code)] ?? "Chưa lưu được. Bạn thử lại nhé.";
