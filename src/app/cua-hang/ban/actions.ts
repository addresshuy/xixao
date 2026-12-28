"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { normalizeVnPhone } from "@/lib/constants";
import { parseMoneyInput } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

export type SaleState = { ok?: number; error?: string } | null;

const ERRORS: Record<string, string> = {
  not_dealer: "Chỉ tài khoản đại lý mới ghi bán được.",
  bad: "Thông tin chưa đúng. Bạn coi lại nhé.",
  bad_row: "Số lượng hoặc giá chưa đúng.",
  gone: "Có món không còn trong cửa hàng. Bạn chọn lại nhé.",
  no_contact: "Giao hàng thì cần chỗ giao và số điện thoại khách.",
  paid_more: "Khách đã trả nhiều hơn tổng tiền mới. Bạn coi lại tiền chở.",
  too_much: "Số tiền nhiều hơn phần còn thiếu.",
  too_many: "Hôm nay đã ghi 500 đơn. Để mai ghi tiếp nhé.",
  has_trip: "Đơn này đang tìm xe hoặc đã có xe trên app. Bạn huỷ chuyến xe trước nhé.",
  none: "Không tìm thấy đơn này.",
};
const FAIL = "Chưa lưu được. Bạn thử lại nhé.";
/** Lỗi do máy chủ ném ra là đúng một chữ khoá trong ERRORS; lỗi khác thì báo chung. */
const why = (data: unknown, error: { message: string } | null) => (error ? (ERRORS[error.message] ?? FAIL) : (ERRORS[String(data)] ?? FAIL));
const isUuid = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/.test(v);
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

async function client() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) redirect("/dang-nhap");
  return supabase;
}

/** Số điện thoại gõ tay: trống = null, sai = "invalid". Lưu dạng 84... như hồ sơ. */
function phoneOf(v: unknown): string | null | "invalid" {
  const s = str(v, 20);
  if (!s) return null;
  return normalizeVnPhone(s)?.slice(1) ?? "invalid";
}

/** Phần giao hàng trong form (ShipFields). */
function readShip(fd: FormData): { ship: Record<string, unknown> } | { error: string } {
  const way = str(fd.get("ship"), 10) || "lay";
  if (way === "lay") return { ship: { ship: "lay" } };
  const carrier = phoneOf(fd.get("carrier_phone"));
  if (carrier === "invalid") return { error: "Số điện thoại người chở chưa đúng." };
  const fee = parseMoneyInput(str(fd.get("ship_fee"), 30));
  if (fee === "invalid" || (fee != null && fee !== 0 && fee < 1000)) return { error: "Tiền chở chưa đúng." };
  const on = str(fd.get("ship_on"), 10);
  if (str(fd.get("ship_to"), 120).length < 2) return { error: "Bạn ghi chỗ giao hàng nhé." };
  return {
    ship: {
      ship: way, to: str(fd.get("ship_to"), 120), on: /^\d{4}-\d{2}-\d{2}$/.test(on) ? on : "", fee: fee ? fee : "",
      payer: fd.get("ship_payer") === "shop" ? "shop" : "khach", carrier_name: str(fd.get("carrier_name"), 60), carrier_phone: carrier ?? "",
    },
  };
}

/** Ghi bán: các món, khách, tiền đã trả, giao hàng. Trừ kho và ghi sổ thu trong một lượt trên máy chủ. */
export async function addSale(_prev: SaleState, fd: FormData): Promise<SaleState> {
  const supabase = await client();
  const id = fd.get("id");
  let items: { id: string; qty: number; price: number }[] = [];
  try {
    const raw: unknown = JSON.parse(String(fd.get("items") ?? "[]"));
    if (Array.isArray(raw)) items = raw.slice(0, 40).map((x) => ({ id: String(x?.id), qty: Number(x?.qty), price: Math.round(Number(x?.price)) }));
  } catch {}
  if (!isUuid(id) || !items.length) return { error: "Bạn chọn món đã bán nhé." };
  if (items.some((x) => !isUuid(x.id) || !(x.qty >= 0.01 && x.qty <= 100_000) || !(x.price >= 0 && x.price <= 2_000_000_000))) return { error: ERRORS.bad_row };
  const phone = phoneOf(fd.get("buyer_phone"));
  if (phone === "invalid") return { error: "Số điện thoại khách chưa đúng." };
  const name = str(fd.get("buyer_name"), 60);
  const ship = readShip(fd);
  if ("error" in ship) return ship;
  if (ship.ship.ship !== "lay" && !phone) return { error: ERRORS.no_contact };
  const paid = parseMoneyInput(str(fd.get("paid"), 30));
  if (paid === "invalid") return { error: "Số tiền khách trả chưa đúng." };
  const on = str(fd.get("sold_on"), 10);
  if (fd.get("pay") !== "du" && !name) return { error: "Khách còn thiếu tiền thì bạn ghi tên khách nhé." };
  const { data, error } = await supabase.rpc("add_sale", {
    p: { id, name, phone: phone ?? "", on: /^\d{4}-\d{2}-\d{2}$/.test(on) ? on : "", paid: paid ?? 0, items, ship: ship.ship },
  });
  if (error || (data !== "ok" && data !== "done")) return { error: why(data, error) };
  redirect(`/cua-hang/ban/${id}?moi=1`);
}

async function call(fn: string, args: Record<string, unknown>): Promise<SaleState> {
  const supabase = await client();
  const { data, error } = await supabase.rpc(fn, args);
  if (error || data !== "ok") return { error: why(data, error) };
  refresh();
  return { ok: Date.now() };
}

/** Khách trả thêm tiền. */
export async function paySale(_prev: SaleState, fd: FormData): Promise<SaleState> {
  const id = fd.get("sale");
  const amount = parseMoneyInput(str(fd.get("amount"), 30));
  if (!isUuid(id)) return { error: ERRORS.none };
  if (amount == null || amount === "invalid" || amount <= 0) return { error: "Số tiền chưa đúng." };
  const on = str(fd.get("on"), 10);
  return call("pay_sale", { p_sale: id, p_amount: amount, p_on: /^\d{4}-\d{2}-\d{2}$/.test(on) ? on : null });
}

/** Sửa cách giao, chỗ giao, người chở. */
export async function saveShip(_prev: SaleState, fd: FormData): Promise<SaleState> {
  const id = fd.get("sale");
  if (!isUuid(id)) return { error: ERRORS.none };
  const phone = phoneOf(fd.get("buyer_phone"));
  if (phone === "invalid") return { error: "Số điện thoại khách chưa đúng." };
  const ship = readShip(fd);
  if ("error" in ship) return ship;
  return call("sale_ship", { p_sale: id, p: { ...ship.ship, phone: phone ?? "" } });
}

export async function setShipState(fd: FormData) {
  const id = fd.get("sale");
  if (isUuid(id)) await call("ship_state", { p_sale: id, p_state: str(fd.get("state"), 10) });
}

/** Ghi nhầm hoặc khách trả hàng: hàng về kho, bỏ khoản thu. */
export async function cancelSale(fd: FormData) {
  const id = fd.get("sale");
  if (isUuid(id)) await call("cancel_sale", { p_sale: id });
}
