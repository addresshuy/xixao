/** Sổ thu chi cá nhân theo vai trò (người làm thuê, đội máy, thương lái). Số tiền tính bằng đồng. */
export type LedgerKind = { value: string; icon: string; label: string };
export type LedgerEntry = { id: string; dir: "thu" | "chi"; kind: string; amount: number; note: string | null; spent_on: string; ref: string | null };
/** Khoản app tự tính (tiền công việc được chọn, tiền mua hàng trên chợ). */
export type AutoLine = { dir: "thu" | "chi"; label: string; sub?: string; amount: number | null };

export const ENTRY_COLUMNS = "id, dir, kind, amount, note, spent_on, ref";

const KHAC_THU = { value: "khac_thu", icon: "➕", label: "Khoản thu khác" };
const KHAC_CHI = { value: "khac", icon: "➕", label: "Khoản chi khác" };

export const LEDGER_KINDS: Record<string, { thu: LedgerKind[]; chi: LedgerKind[] }> = {
  farmer: {
    thu: [{ value: "ban_ngoai", icon: "🧺", label: "Bán nông sản" }, KHAC_THU],
    chi: [
      { value: "thue_nguoi", icon: "👥", label: "Thuê người" },
      { value: "thue_may", icon: "🚜", label: "Thuê máy" },
      { value: "giong", icon: "🌱", label: "Giống cây" },
      { value: "phan", icon: "📦", label: "Phân bón" },
      { value: "thuoc", icon: "🧴", label: "Thuốc" },
      { value: "xang_nuoc", icon: "⛽", label: "Xăng, điện bơm nước" },
      { value: "xe_cho", icon: "🚚", label: "Tiền xe chở" },
      { value: "dung_cu", icon: "🧰", label: "Đồ nghề" },
      KHAC_CHI,
    ],
  },
  worker: {
    thu: [{ value: "cong_ngoai", icon: "🤝", label: "Tiền công ngoài app" }, KHAC_THU],
    chi: [
      { value: "xang", icon: "⛽", label: "Xăng xe" },
      { value: "an_uong", icon: "🍚", label: "Ăn uống" },
      { value: "dung_cu", icon: "🧰", label: "Dụng cụ, đồ bảo hộ" },
      KHAC_CHI,
    ],
  },
  service: {
    thu: [{ value: "lam_may", icon: "🚜", label: "Tiền làm máy" }, KHAC_THU],
    chi: [
      { value: "dau", icon: "⛽", label: "Dầu, xăng" },
      { value: "sua_may", icon: "🔧", label: "Sửa máy, phụ tùng" },
      { value: "tho_lai", icon: "👷", label: "Trả thợ lái, phụ" },
      { value: "cho_may", icon: "🚚", label: "Chở máy" },
      KHAC_CHI,
    ],
  },
  hauler: {
    thu: [KHAC_THU],
    chi: [
      { value: "xang", icon: "⛽", label: "Xăng dầu" },
      { value: "sua_xe", icon: "🔧", label: "Sửa xe, thay nhớt" },
      { value: "phi_duong", icon: "🧾", label: "Phí đường, đăng kiểm" },
      { value: "tho_lai", icon: "👷", label: "Trả người phụ" },
      KHAC_CHI,
    ],
  },
  dealer: {
    thu: [{ value: "ban_hang", icon: "🏪", label: "Bán hàng" }, KHAC_THU],
    chi: [
      { value: "nhap_hang", icon: "📦", label: "Nhập hàng" },
      { value: "xe_cho", icon: "🚚", label: "Xe chở, giao hàng" },
      { value: "tra_cong", icon: "👷", label: "Trả người phụ" },
      { value: "mat_bang", icon: "🏪", label: "Mặt bằng, điện nước" },
      KHAC_CHI,
    ],
  },
  buyer: {
    thu: [{ value: "ban_lai", icon: "💰", label: "Bán lại hàng" }, KHAC_THU],
    chi: [
      { value: "mua_ngoai", icon: "🧺", label: "Mua hàng ngoài app" },
      { value: "xe_cho", icon: "🚚", label: "Xe chở" },
      { value: "boc_xep", icon: "💪", label: "Bốc xếp" },
      { value: "bao_bi", icon: "📦", label: "Bao bì, thùng" },
      KHAC_CHI,
    ],
  },
};

export const kindsFor = (role: string | null | undefined) => LEDGER_KINDS[role ?? ""] ?? LEDGER_KINDS.worker;

/** Khoản app tự ghi khi bà con trả tiền thay công (Sổ vần công). */
export const SWAP_KIND: LedgerKind = { value: "doi_cong", icon: "🤝", label: "Tiền thay công (đổi công)" };

/** Con cháu góp tiền cho nhà (Nhà mình), chuyển khoản bên ngoài app. */
export const FAMILY_KIND: LedgerKind = { value: "gop_nha", icon: "💚", label: "Góp cho nhà" };

export function findKind(role: string | null | undefined, dir: string, value: string) {
  if (value === SWAP_KIND.value) return SWAP_KIND;
  if (value === FAMILY_KIND.value) return FAMILY_KIND;
  const k = kindsFor(role);
  return (dir === "thu" ? k.thu : dir === "chi" ? k.chi : []).find((x) => x.value === value) ?? null;
}

/** Cộng thu, chi, lời tháng này từ khoản tự tính và khoản tự ghi. */
export function totals(auto: AutoLine[], entries: LedgerEntry[]) {
  const sum = (dir: "thu" | "chi") =>
    auto.filter((a) => a.dir === dir).reduce((s, a) => s + (a.amount ?? 0), 0) + entries.filter((e) => e.dir === dir).reduce((s, e) => s + Number(e.amount), 0);
  const thu = sum("thu");
  const chi = sum("chi");
  return { thu, chi, loi: thu - chi };
}

/** Khoản thu chính của một việc máy (đội máy ghi mỗi lần làm máy cho ai). */
export const MACHINE_JOB_KIND = "lam_may";

/** Khoản chi gắn được vào một lô / một việc (bỏ những loại không hợp). */
export function kindsForItem(role: string | null | undefined) {
  const k = kindsFor(role);
  if (role === "service") return { thu: k.thu.filter((x) => x.value !== MACHINE_JOB_KIND), chi: k.chi };
  if (role === "buyer") return { thu: k.thu, chi: k.chi.filter((x) => x.value !== "mua_ngoai") };
  return { thu: [{ value: "khac_thu", icon: "🎁", label: "Tiền thưởng, bồi dưỡng" }], chi: k.chi };
}

/** Lời lỗ của 1 lô / 1 việc: khoản gốc (mua hàng, tiền công, tiền làm máy) cộng các khoản gắn vào. */
export function itemTotals(base: { dir: "thu" | "chi"; amount: number | null } | null, entries: LedgerEntry[]) {
  let thu = entries.filter((e) => e.dir === "thu").reduce((s, e) => s + Number(e.amount), 0);
  let chi = entries.filter((e) => e.dir === "chi").reduce((s, e) => s + Number(e.amount), 0);
  if (base?.amount != null) {
    if (base.dir === "thu") thu += base.amount;
    else chi += base.amount;
  }
  return { thu, chi, loi: thu - chi };
}
