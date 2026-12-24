import { parsePriceInput } from "./money";

/** Giống cây của một thửa, chủ ruộng tự ghi. */
export type Variety = {
  name: string;
  company: string | null;
  traits: string[];
  dishes: string[];
  seed_price: number | null; // đồng
  seed_qty: string | null; // ví dụ "100 gram", "1 kg", "1 bao"
};

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Tách danh sách người dùng gõ: "giòn, ngọt; cay nhiều" -> ["Giòn","Ngọt","Cay nhiều"] */
export function splitList(...parts: (string | string[] | null | undefined)[]) {
  const out: string[] = [];
  for (const p of parts.flat()) {
    for (const raw of String(p ?? "").split(/[,;\n]/)) {
      const t = raw.trim().slice(0, 30);
      if (!t) continue;
      const cap = t[0].toLocaleUpperCase("vi") + t.slice(1);
      if (!out.some((x) => x.toLocaleLowerCase("vi") === cap.toLocaleLowerCase("vi"))) out.push(cap);
    }
  }
  return out.slice(0, 12);
}

export function readVariety(v: unknown): Variety | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const name = clean(o.name, 60);
  if (!name) return null;
  return {
    name,
    company: clean(o.company, 80) || null,
    traits: Array.isArray(o.traits) ? splitList(o.traits.map(String)) : [],
    dishes: Array.isArray(o.dishes) ? splitList(o.dishes.map(String)) : [],
    seed_price: typeof o.seed_price === "number" && o.seed_price >= 0 ? o.seed_price : null,
    seed_qty: clean(o.seed_qty, 30) || null,
  };
}

export type VarietyErrors = Partial<Record<"v_name" | "seed_price" | "seed_qty", string>>;

/** Đọc form ghi giống. Dùng chung cho điện thoại (báo ngay) và máy chủ (kiểm lại). */
export function parseVarietyForm(fd: FormData): { variety: Variety; errors: null } | { variety: null; errors: VarietyErrors } {
  const text = (k: string, max: number) => clean(fd.get(k), max);
  const errors: VarietyErrors = {};
  const name = text("v_name", 60);
  if (!name) errors.v_name = "Bạn chưa ghi tên giống.";
  const price = parsePriceInput(String(fd.get("seed_price") ?? ""));
  const qty = text("seed_qty", 30);
  if (price === "invalid") errors.seed_price = "Giá chỉ gõ số thôi. Ví dụ gõ 30 là 30 ngàn.";
  else if (price != null && !qty) errors.seed_qty = "Bạn ghi thêm giá này mua được bao nhiêu, ví dụ 100 gram.";
  else if (price == null && qty) errors.seed_price = "Bạn ghi thêm giá tiền, hoặc xoá ô bên cạnh.";
  if (Object.keys(errors).length || price === "invalid") return { variety: null, errors };
  return {
    variety: {
      name,
      company: text("v_company", 80) || null,
      traits: splitList(fd.getAll("trait").map(String), String(fd.get("traits_extra") ?? "")),
      dishes: splitList(fd.getAll("dish").map(String), String(fd.get("dishes_extra") ?? "")),
      seed_price: price,
      seed_qty: qty || null,
    },
    errors: null,
  };
}
