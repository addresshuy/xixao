/** Các khoản chi cho một thửa. "Công nhà" là sức nhà tự làm: tính riêng để biết lời thật. */
export const COST_KINDS = [
  { value: "thue_nguoi", icon: "👥", label: "Thuê người", hint: "trồng, cấy, gặt, làm cỏ" },
  { value: "thue_may", icon: "🚜", label: "Thuê máy", hint: "cày, gặt, drone" },
  { value: "giong", icon: "🌱", label: "Giống cây", hint: "hạt, cây con" },
  { value: "phan", icon: "🧪", label: "Phân bón", hint: "" },
  { value: "thuoc", icon: "💧", label: "Thuốc", hint: "trừ sâu, bệnh, cỏ" },
  { value: "xang_nuoc", icon: "⛽", label: "Xăng, điện bơm nước", hint: "" },
  { value: "cong_nha", icon: "🏠", label: "Công nhà", hint: "sức nhà tự làm" },
  { value: "khac", icon: "📦", label: "Chi phí khác", hint: "" },
] as const;

export type CostKind = (typeof COST_KINDS)[number]["value"];
export type Cost = { id: string; plot_id: string; kind: CostKind; amount: number; note: string | null; spent_on: string };
export const COST_COLUMNS = "id, plot_id, kind, amount, note, spent_on";

export const findCostKind = (v: string) => COST_KINDS.find((k) => k.value === v);

/** Tổng chi, tách công nhà ra riêng. */
export function sumCosts(costs: { kind: string; amount: number }[]) {
  let cash = 0;
  let family = 0;
  for (const c of costs) {
    if (c.kind === "cong_nha") family += Number(c.amount);
    else cash += Number(c.amount);
  }
  return { cash, family, all: cash + family };
}

export function byKind(costs: { kind: string; amount: number }[]) {
  return COST_KINDS.map((k) => ({ ...k, total: costs.filter((c) => c.kind === k.value).reduce((s, c) => s + Number(c.amount), 0) })).filter(
    (k) => k.total > 0,
  );
}
