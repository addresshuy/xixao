import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { skillLabel, todayVN } from "./constants";
import { dealItem, dealKg, dealTotal, kgExact } from "./deal";
import { ENTRY_COLUMNS, MACHINE_JOB_KIND, type LedgerEntry } from "./ledger";
import { formatQty } from "./market";
import { formatMoneyShort } from "./money";
import { WAGE_UNITS } from "./wage";

/** Đơn vị tính được thành tiền ngay (1 người làm 1 ngày / buổi / trọn gói). */
const COUNTABLE = new Set(["ngay", "buoi", "tron_goi"]);

/** Một lô hàng (thương lái), một việc (người làm), một việc máy (đội máy) trong sổ thu chi. */
export type LedgerItem = {
  id: string; // = ref của các khoản gắn vào
  title: string;
  sub: string;
  /** Khoản gốc: tiền mua lô hàng, tiền công, tiền làm máy. amount null = chưa rõ (thoả thuận, trả theo giờ...). */
  base: { dir: "thu" | "chi"; label: string; amount: number | null; note?: string };
  /** Đã chốt / đã làm: tính vào lời lỗ. Đang thương lượng, đang chờ chọn: chỉ để xem. */
  counted: boolean;
  /** Ghi thêm khoản được (đang thương lượng thì chưa). */
  open: boolean;
  /** Khoản gốc là 1 dòng trong sổ (việc máy): xoá được. */
  baseEntryId?: string;
  entries: LedgerEntry[];
};
export type LedgerGroup = { key: string; title: string; empty: string; items: LedgerItem[] };
export type LedgerData = {
  month: string;
  groups: LedgerGroup[];
  general: LedgerEntry[];
  totals: { thu: number; chi: number; loi: number };
};

const dm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;

/** Sổ thu chi tháng `month` (YYYY-MM): tổng, các lô / việc theo trạng thái, khoản chung. */
export async function loadLedger(supabase: SupabaseClient, userId: string, role: string, month = todayVN().slice(0, 7)): Promise<LedgerData> {
  const today = todayVN();
  const nextMonth = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5, 7), 1)).toISOString().slice(0, 10);
  const inMonth = (d: string) => d.startsWith(month);
  const { data: monthRows } = await supabase
    .from("money_entries")
    .select(ENTRY_COLUMNS)
    .eq("owner_id", userId)
    .gte("spent_on", `${month}-01`)
    .lt("spent_on", nextMonth)
    .order("spent_on", { ascending: false })
    .order("created_at", { ascending: false });
  const monthEntries = (monthRows ?? []) as LedgerEntry[];

  let groups: LedgerGroup[] = [];
  if (role === "buyer") {
    const { data } = await supabase
      .from("produce_offers")
      .select(
        "id, status, price_per_kg, quantity_kg, pickup_date, crop, crop_label, off_name, weighed_kg, deduct_kg, final_amount, farmer:profiles!produce_offers_farmer_id_fkey(full_name), listing:produce_listings(crop, crop_label, variety), request:buy_requests(crop, crop_label, variety)",
      )
      .eq("buyer_id", userId)
      .in("status", ["pending", "accepted", "done"])
      .order("pickup_date", { ascending: false })
      .limit(200);
    type Row = {
      id: string;
      status: string;
      price_per_kg: number;
      quantity_kg: number;
      pickup_date: string;
      crop: string | null;
      crop_label: string | null;
      off_name: string | null;
      weighed_kg: number | null;
      deduct_kg: number | null;
      final_amount: number | null;
      farmer: { full_name: string | null } | null;
      listing: { crop: string; crop_label: string; variety: string | null } | null;
      request: { crop: string; crop_label: string; variety: string | null } | null;
    };
    const rows = ((data ?? []) as unknown as Row[]).filter((o) => o.status === "pending" || inMonth(o.pickup_date));
    const item = (o: Row): LedgerItem => {
      const it = dealItem(o);
      return {
        id: o.id,
        title: `${it.label}${it.variety ? `, ${it.variety}` : ""}`,
        sub: `${o.farmer?.full_name ?? o.off_name ?? "Chủ ruộng"}, ${o.weighed_kg != null ? kgExact(dealKg(o)) : formatQty(o.quantity_kg)}, ${o.price_per_kg.toLocaleString("vi-VN")}đ một ký, ${o.status === "pending" ? "hẹn" : "lấy"} ${dm(o.pickup_date)}`,
        base: { dir: "chi", label: o.status === "pending" ? "Giá đang hỏi mua" : "Tiền mua lô hàng", amount: dealTotal(o) },
        counted: o.status !== "pending",
        open: o.status !== "pending",
        entries: [],
      };
    };
    groups = [
      { key: "done", title: "✅ Đã thu hàng", empty: "Chưa có lô nào giao xong trong tháng.", items: rows.filter((o) => o.status === "done").map(item) },
      { key: "accepted", title: "🚚 Đã chốt, đang chờ thu", empty: "Không có lô nào đang chờ giao.", items: rows.filter((o) => o.status === "accepted").map(item) },
      { key: "pending", title: "🤝 Đang thương lượng", empty: "Không có giá nào đang chờ trả lời.", items: rows.filter((o) => o.status === "pending").map(item) },
    ];
  } else if (role === "service") {
    const jobs = monthEntries.filter((e) => e.dir === "thu" && e.kind === MACHINE_JOB_KIND);
    groups = [
      {
        key: "may",
        title: "🚜 Việc máy đã làm",
        empty: "Chưa ghi việc máy nào tháng này. Làm máy cho ai, bạn ghi “Tiền làm máy” ở trên.",
        items: jobs.map((e) => ({
          id: e.id,
          title: e.note || "Việc máy",
          sub: `Ngày ${dm(e.spent_on)}`,
          base: { dir: "thu" as const, label: "Tiền làm máy", amount: Number(e.amount) },
          counted: false, // khoản gốc đã nằm trong sổ, không cộng lần nữa
          open: true,
          baseEntryId: e.id,
          entries: [],
        })),
      },
    ];
  } else {
    const [{ data }, { data: ownRows }] = await Promise.all([supabase
      .from("applications")
      .select("status, worker_booked_at, job:jobs(id, job_type, work_date, status, wage_amount, wage_unit, commune, owner:profiles!jobs_owner_id_fkey(full_name))")
      .eq("worker_id", userId)
      .in("status", ["pending", "later", "chosen"])
      .limit(200),
      supabase.from("own_jobs").select("id, work_date, title, who, place, amount").eq("owner_id", userId).gte("work_date", `${month}-01`).order("work_date", { ascending: false }).limit(200),
    ]);
    type Row = {
      status: string;
      worker_booked_at: string | null;
      job: { id: string; job_type: string; work_date: string; status: string; wage_amount: number | null; wage_unit: string | null; commune: string | null; owner: { full_name: string | null } | null } | null;
    };
    const rows = ((data ?? []) as unknown as Row[]).filter((r) => r.job).sort((a, b) => b.job!.work_date.localeCompare(a.job!.work_date));
    const item = (r: Row, counted: boolean): LedgerItem => {
      const j = r.job!;
      const countable = j.wage_amount != null && COUNTABLE.has(j.wage_unit ?? "");
      const unit = WAGE_UNITS.find((u) => u.value === j.wage_unit)?.label ?? "";
      return {
        id: j.id,
        title: skillLabel(j.job_type),
        sub: `${j.owner?.full_name ?? "Chủ ruộng"}, ngày ${dm(j.work_date)}${j.commune ? `, ${j.commune}` : ""}`,
        base: {
          dir: "thu",
          label: "Tiền công",
          amount: countable ? j.wage_amount : null,
          note: j.wage_amount == null ? "Thoả thuận" : countable ? undefined : `${formatMoneyShort(j.wage_amount)} / ${unit}: ghi số tiền thật ở “Tiền thưởng, bồi dưỡng” hoặc khoản thu chung`,
        },
        counted,
        open: counted,
        entries: [],
      };
    };
    // Đã hẹn: bên thuê ghi, hoặc mình tự ghi trong Lịch làm
    const sure = (r: Row) => r.status === "chosen" || !!r.worker_booked_at;
    const chosen = rows.filter(sure);
    // Việc hẹn ngoài app tự ghi trong Lịch làm
    const own = ((ownRows ?? []) as { id: string; work_date: string; title: string; who: string | null; place: string | null; amount: number | null }[]).map((o) => ({
      date: o.work_date,
      item: (counted: boolean): LedgerItem => ({
        id: o.id,
        title: o.title,
        sub: [o.who, `ngày ${dm(o.work_date)}`, o.place].filter(Boolean).join(", "),
        base: { dir: "thu", label: "Tiền công", amount: o.amount == null ? null : Number(o.amount), note: o.amount == null ? "Chưa ghi tiền công" : undefined },
        counted,
        open: counted,
        entries: [],
      }),
    }));
    groups = [
      { key: "done", title: "✅ Đã làm", empty: "Tháng này chưa có việc nào đã làm.", items: chosen.filter((r) => r.job!.work_date <= today && inMonth(r.job!.work_date)).map((r) => item(r, true)).concat(own.filter((o) => o.date <= today && inMonth(o.date)).map((o) => o.item(true))) },
      { key: "next", title: "📅 Đã hẹn làm", empty: "Chưa hẹn việc nào.", items: chosen.filter((r) => r.job!.work_date > today).map((r) => item(r, false)).concat(own.filter((o) => o.date > today).map((o) => o.item(false))) },
      {
        key: "wait",
        title: "📞 Đã gọi, chưa chốt",
        empty: "Không có việc nào chưa chốt.",
        items: rows.filter((r) => !sure(r) && r.job!.status === "open" && r.job!.work_date >= today).map((r) => item(r, false)),
      },
    ];
  }

  // Khoản gắn vào từng lô / việc (mọi tháng, để lời lỗ của lô đủ)
  const ids = groups.flatMap((g) => g.items.map((i) => i.id));
  if (ids.length) {
    const { data } = await supabase.from("money_entries").select(ENTRY_COLUMNS).eq("owner_id", userId).in("ref", ids).order("spent_on", { ascending: false });
    const linked = (data ?? []) as LedgerEntry[];
    for (const g of groups) for (const it of g.items) it.entries = linked.filter((e) => e.ref === it.id);
  }

  const itemIds = new Set(ids);
  const general = monthEntries.filter((e) => !(e.ref && itemIds.has(e.ref)) && !(role === "service" && e.kind === MACHINE_JOB_KIND && e.dir === "thu"));
  // Tổng tháng: khoản gốc của lô / việc đã chốt trong tháng + mọi khoản ghi trong tháng
  let thu = 0;
  let chi = 0;
  for (const g of groups)
    for (const it of g.items)
      if (it.counted && it.base.amount != null) {
        if (it.base.dir === "thu") thu += it.base.amount;
        else chi += it.base.amount;
      }
  for (const e of monthEntries) {
    if (e.dir === "thu") thu += Number(e.amount);
    else chi += Number(e.amount);
  }
  return { month, groups, general, totals: { thu, chi, loi: thu - chi } };
}
