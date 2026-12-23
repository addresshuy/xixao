import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { findCostKind } from "./costs";
import { dealKg, dealTotal, kgExact } from "./deal";
import { findKind } from "./ledger";
import { marketCropInfo, marketKey } from "./market-crops";
import { formatQty } from "./market";
import { formatMoneyShort } from "./money";

/** Khoá của các khoản không thuộc cây nào. */
export const GENERAL = "chung";

/** Một dòng thu hoặc chi của chủ ruộng. `entryId`: dòng tự ghi trong sổ, xoá được. */
export type FarmLine = { id: string; crop: string; dir: "thu" | "chi"; label: string; amount: number; date: string; entryId?: string };
export type FarmCrop = { key: string; label: string; icon: string; plots: string[]; thu: number; chi: number; lines: FarmLine[] };
export type FarmLedger = { crops: FarmCrop[]; general: FarmCrop; thu: number; chi: number; family: number };

/**
 * Sổ thu chi của chủ ruộng trong tháng, chia theo nông sản:
 * tiền bán trên chợ (đơn đã giao), chi phí ghi ở từng thửa, và các khoản tự ghi trong sổ.
 * Công nhà tự làm không phải tiền mặt nên để riêng, không trừ vào lời.
 */
export async function loadFarmLedger(supabase: SupabaseClient, userId: string, month: string): Promise<FarmLedger> {
  const [from, to] = [`${month}-01`, `${month}-31`];
  const until = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5, 7), 0)).toISOString().slice(0, 10);
  const last = until < to ? until : to;
  const [{ data: plots }, { data: entries }, { data: sales }] = await Promise.all([
    supabase.from("plots").select("id, name, crop, crop_name, status").eq("owner_id", userId).order("harvest_date"),
    supabase.from("money_entries").select("id, dir, kind, amount, note, spent_on, crop").eq("owner_id", userId).gte("spent_on", from).lte("spent_on", last),
    supabase
      .from("produce_offers")
      .select("id, price_per_kg, quantity_kg, pickup_date, weighed_kg, deduct_kg, final_amount, track_pay, payments:deal_payments(amount, confirmed_at), buyer:profiles!produce_offers_buyer_id_fkey(full_name), listing:produce_listings(crop, crop_label), request:buy_requests(crop, crop_label)")
      .eq("farmer_id", userId)
      .eq("status", "done")
      .gte("pickup_date", from)
      .lte("pickup_date", last),
  ]);
  type Plot = { id: string; name: string; crop: string; crop_name: string | null; status: string };
  const list = (plots ?? []) as Plot[];
  const { data: costs } = list.length
    ? await supabase.from("plot_costs").select("id, plot_id, kind, amount, note, spent_on").in("plot_id", list.map((p) => p.id)).gte("spent_on", from).lte("spent_on", last)
    : { data: [] };

  const lines: FarmLine[] = [];
  let family = 0;
  for (const c of (costs ?? []) as { id: string; plot_id: string; kind: string; amount: number; note: string | null; spent_on: string }[]) {
    if (c.kind === "cong_nha") {
      family += Number(c.amount);
      continue;
    }
    const p = list.find((x) => x.id === c.plot_id)!;
    const kind = findCostKind(c.kind)?.label ?? "Chi phí khác";
    lines.push({ id: `c${c.id}`, crop: marketKey(p.crop, p.crop_name), dir: "chi", label: c.note ? `${kind}: ${c.note}` : kind, amount: Number(c.amount), date: c.spent_on });
  }
  type Sale = { id: string; price_per_kg: number; quantity_kg: number; pickup_date: string; weighed_kg: number | null; deduct_kg: number | null; final_amount: number | null; track_pay: boolean; payments: { amount: number; confirmed_at: string | null }[]; buyer: { full_name: string | null } | null; listing: { crop: string; crop_label: string } | null; request: { crop: string; crop_label: string } | null };
  for (const s of (sales ?? []) as unknown as Sale[]) {
    const it = s.listing ?? s.request;
    const total = dealTotal(s);
    const owed = s.track_pay ? Math.max(0, total - s.payments.filter((p) => p.confirmed_at).reduce((n, p) => n + Number(p.amount), 0)) : 0;
    lines.push({
      id: `s${s.id}`,
      crop: it ? marketKey(it.crop, it.crop_label) : GENERAL,
      dir: "thu",
      label: `Bán ${s.weighed_kg != null ? kgExact(dealKg(s)) : formatQty(s.quantity_kg)} cho ${s.buyer?.full_name ?? "thương lái"}${owed ? `, còn thiếu ${formatMoneyShort(owed)}` : ""}`,
      amount: total,
      date: s.pickup_date,
    });
  }
  type Entry = { id: string; dir: "thu" | "chi"; kind: string; amount: number; note: string | null; spent_on: string; crop: string | null };
  for (const e of (entries ?? []) as Entry[]) {
    const kind = findKind("farmer", e.dir, e.kind)?.label ?? (e.dir === "thu" ? "Khoản thu khác" : "Khoản chi khác");
    lines.push({ id: `e${e.id}`, crop: e.crop ?? GENERAL, dir: e.dir, label: e.note ? `${kind}: ${e.note}` : kind, amount: Number(e.amount), date: e.spent_on, entryId: e.id });
  }
  lines.sort((a, b) => b.date.localeCompare(a.date));

  const make = (key: string, label: string, icon: string): FarmCrop => {
    const mine = lines.filter((l) => l.crop === key);
    const sum = (d: "thu" | "chi") => mine.filter((l) => l.dir === d).reduce((s, l) => s + l.amount, 0);
    return { key, label, icon, plots: list.filter((p) => marketKey(p.crop, p.crop_name) === key).map((p) => p.name), thu: sum("thu"), chi: sum("chi"), lines: mine };
  };
  const keys = [...new Set([...list.filter((p) => p.status === "growing").map((p) => marketKey(p.crop, p.crop_name)), ...lines.map((l) => l.crop)])].filter((k) => k !== GENERAL);
  const crops = keys
    .map((k) => {
      const info = marketCropInfo(k);
      return make(k, info.label, info.icon);
    })
    .sort((a, b) => Number(b.thu > 0) - Number(a.thu > 0) || b.thu - b.chi - (a.thu - a.chi) || b.chi - a.chi);
  const general = make(GENERAL, "Khoản chung", "💰");
  const all = [...crops, general];
  return { crops, general, thu: all.reduce((s, c) => s + c.thu, 0), chi: all.reduce((s, c) => s + c.chi, 0), family };
}
