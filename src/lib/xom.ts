/** Kết nối xóm làng: ấp, sổ vần công (đổi công), bà con biết nhà. */
import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

export type Hamlet = { id: string; name: string; commune: string; district: string | null };
export const HAMLET_COLUMNS = "id, name, commune, district";

/** Cách trả công trên tin việc. */
export const PAY_KINDS = [
  { value: "tien", label: "Tiền", sub: "trả theo ngày" },
  { value: "doi_cong", label: "Đổi công", sub: "giúp qua lại" },
  { value: "ca_hai", label: "Cả hai", sub: "tiền + công" },
] as const;
export type PayKind = (typeof PAY_KINDS)[number]["value"];
export const isPayKind = (v: string): v is PayKind => PAY_KINDS.some((k) => k.value === v);
export const isSwap = (v: string | null | undefined) => v === "doi_cong" || v === "ca_hai";
/** Ai thấy nút "Nhận việc": người làm với mọi tin; chủ ruộng, đội máy với tin đổi công (cùng ấp, RLS đã lọc). */
export const canApply = (role: string | null | undefined, payKind: string | null | undefined) =>
  role === "worker" || (isSwap(payKind) && (role === "farmer" || role === "service"));
/** Nút "Bạn được chọn" dẫn tới đâu: người làm sang Việc tôi nhận, người khác sang Sổ vần công. */
export const mineHrefFor = (role: string | null | undefined) => (role === "worker" ? "/viec-toi-nhan" : "/van-cong");

/** Quan hệ khi bấm "Tôi biết nhà này". */
export const RELATIONS = [
  { value: "hang_xom", label: "Hàng xóm" },
  { value: "ba_con", label: "Bà con họ hàng" },
  { value: "lam_chung", label: "Từng làm chung" },
  { value: "mua_ban", label: "Từng mua bán với nhau" },
] as const;
export const relationLabel = (v: string) => RELATIONS.find((r) => r.value === v)?.label ?? v;
export const VOUCH_LIMIT = 30;

/** Chữ cái đầu của tên gọi (chữ cuối trong tên), để vẽ ảnh đại diện tròn. */
export function initial(name: string | null | undefined) {
  // Bỏ phần trong ngoặc: "Minh (con chú Bảy)" → M, "Ba Tân (vựa trái cây)" → T.
  const w = (name ?? "").replace(/\([^)]*\)?/g, " ").trim().split(/\s+/).filter(Boolean);
  return (w[w.length - 1]?.[0] ?? "?").toUpperCase();
}

/** "1", "1,5" */
export const fmtDays = (d: number) => (Math.round(d * 10) / 10).toLocaleString("vi-VN");

export async function loadHamlet(supabase: Supabase, id: string | null | undefined) {
  if (!id) return null;
  const { data } = await supabase.from("hamlets").select(HAMLET_COLUMNS).eq("id", id).maybeSingle();
  return (data as Hamlet | null) ?? null;
}

/** Id các nhà trong ấp (để lọc bảng tin "Trong ấp"). */
export async function hamletMemberIds(supabase: Supabase, hamletId: string) {
  const { data } = await supabase.from("profiles").select("id").eq("hamlet_id", hamletId).eq("is_banned", false).limit(1000);
  return new Set((data ?? []).map((r) => r.id as string));
}

export type SwapEntry = {
  id: string;
  debtor_id: string;
  creditor_id: string;
  kind: "lam" | "tra_tien";
  days: number;
  amount: number | null;
  task: string | null;
  job_id: string | null;
  worked_on: string;
  created_by: string;
  status: "pending" | "ok" | "rejected";
  created_at: string;
};
export const SWAP_COLUMNS = "id, debtor_id, creditor_id, kind, days, amount, task, job_id, worked_on, created_by, status, created_at";

/**
 * Cộng sổ theo từng người: số dương = người đó nợ mình, số âm = mình nợ người đó.
 * Chỉ tính dòng đã xác nhận. "Làm" thì tăng nợ, "trả tiền" thì trừ nợ.
 */
export function balances(me: string, entries: SwapEntry[]) {
  const by = new Map<string, { other: string; net: number; last: SwapEntry }>();
  for (const e of entries) {
    if (e.status !== "ok") continue;
    const other = e.debtor_id === me ? e.creditor_id : e.debtor_id;
    // e.debtor nợ e.creditor; trả tiền thì giảm
    const sign = (e.creditor_id === me ? 1 : -1) * (e.kind === "lam" ? 1 : -1);
    const cur = by.get(other) ?? { other, net: 0, last: e };
    cur.net += sign * Number(e.days);
    if (e.worked_on >= cur.last.worked_on) cur.last = e;
    by.set(other, cur);
  }
  const rows = [...by.values()].map((r) => ({ ...r, net: Math.round(r.net * 10) / 10 }));
  const owedToMe = rows.filter((r) => r.net > 0).reduce((s, r) => s + r.net, 0);
  const iOwe = rows.filter((r) => r.net < 0).reduce((s, r) => s - r.net, 0);
  // Còn nợ lên trước, hết nợ xuống cuối
  rows.sort((a, b) => Number(a.net === 0) - Number(b.net === 0) || Math.abs(b.net) - Math.abs(a.net));
  return { rows, owedToMe: Math.round(owedToMe * 10) / 10, iOwe: Math.round(iOwe * 10) / 10 };
}
