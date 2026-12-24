import type { Stage } from "./crops";
import { norm } from "./pests";

/**
 * Ảnh nông sản theo giai đoạn (public/nong-san/<loại>/<1|2|3>.webp):
 * 1 = mới trồng, 2 = đang lớn, 3 = có nông sản. Ảnh do chủ app cung cấp.
 */
const BY_CROP: Record<string, string> = { lua: "lua", bap: "bap", khoai_lang: "khoai_lang", cai: "cai_xanh", rau_muong: "rau_muong", xoai: "xoai", mit: "mit" };

/** Cây tự thêm: so theo tên (bỏ dấu). */
const BY_NAME: Record<string, string> = {
  "lua": "lua",
  "bap": "bap",
  "ngo bap": "bap",
  "khoai lang": "khoai_lang",
  "khoai mon": "khoai_mon",
  "hanh la": "hanh_la",
  "cai xanh": "cai_xanh",
  "cai be xanh": "cai_xanh",
  "cai ngot": "cai_ngot",
  "tia to": "tia_to",
  "que": "que",
  "ngo ri": "ngo_ri",
  "rau mui": "ngo_ri",
  "tan o": "tan_o",
  "ca chua": "ca_chua",
  "rau muong": "rau_muong",
  "bi do": "bi_do",
  "bi ngo": "bi_do",
  "ot": "ot",
  "ot hiem": "ot",
  "ot chi thien": "ot",
  "ot chuong": "ot_chuong",
  "hung que": "hung_que",
  "dua leo": "dua_leo",
  "ca rot": "ca_rot",
  "sau rieng": "sau_rieng",
  "xoai": "xoai",
  "mit": "mit",
  "dua chuot": "dua_leo",
  "rau que": "hung_que",
  "rau hung que": "hung_que",
  "cai cuc": "tan_o",
  "rau tan o": "tan_o",
};

export function cropPhoto(p: { crop: string; crop_name?: string | null }, artStage: number): string | null {
  const slug = p.crop === "khac" ? (p.crop_name ? BY_NAME[norm(p.crop_name).replace(/\s+/g, " ")] : undefined) : BY_CROP[p.crop];
  if (!slug) return null;
  return `/nong-san/${slug}/${Math.min(2, Math.max(0, artStage)) + 1}.webp`;
}

/** Ảnh cho từng giai đoạn trong STAGES: Chuẩn bị chưa có cây nên null; Ra hoa trái và Thu hoạch cùng ảnh đã có nông sản. */
export function stagePhotos(p: { crop: string; crop_name?: string | null }): Partial<Record<Stage, string>> {
  const [young, mid, ripe] = [0, 1, 2].map((i) => cropPhoto(p, i) ?? undefined);
  return { tr: young, cs: mid, rh: ripe, th: ripe };
}

/**
 * Ảnh nông sản (giai đoạn có nông sản) theo khoá cây trong crops.ts, khoá giá ("dua_hau", "x:Sa pô")
 * hoặc tên gõ tay. Null khi chưa có ảnh: chỗ gọi giữ biểu tượng.
 */
export function produceImage(keyOrName: string | null | undefined, stage: 1 | 2 | 3 = 3): string | null {
  if (!keyOrName) return null;
  const name = keyOrName.startsWith("x:") ? keyOrName.slice(2) : keyOrName;
  const slug = BY_CROP[name] ?? BY_NAME[norm(name).replace(/[_\s]+/g, " ").trim()];
  return slug ? `/nong-san/${slug}/${stage}.webp` : null;
}
