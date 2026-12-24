/**
 * Bảng tin xóm: loại bài, kiểu dữ liệu, tìm bài sổ tay giống câu hỏi.
 * Chỉ đăng ảnh, chưa có video.
 */
import { findCrop } from "./crops";
import { PESTS, norm, type Pest } from "./pests";
import { ARTICLES, type Article } from "./wiki";

export const POST_KINDS = [
  { value: "hoi", icon: "🙋", label: "Hỏi bà con", hint: "Cây bị gì, hỏi cách làm..." },
  { value: "kinh_nghiem", icon: "💡", label: "Kinh nghiệm", hint: "Mẹo hay mình đã làm thành công" },
  { value: "khoe_mua", icon: "🌾", label: "Khoe mùa", hint: "Mùa này được bao nhiêu, khoe hình" },
  { value: "rao_vat", icon: "📢", label: "Rao vặt", hint: "Cho thuê máy, bán con giống, tìm đồ..." },
] as const;
export type PostKind = (typeof POST_KINDS)[number]["value"];
export const postKind = (v: string) => POST_KINDS.find((k) => k.value === v) ?? POST_KINDS[0];

export const MAX_POST_PHOTOS = 4;
export const NEAR_KM = 20;

export type Author = {
  id: string;
  full_name: string | null;
  commune: string | null;
  expert: boolean;
  expert_note: string | null;
  rating_avg: number | null;
  rating_count: number | null;
};
export const AUTHOR_COLUMNS = "id, full_name, commune, expert, expert_note, rating_avg, rating_count";

export type Post = {
  id: string;
  author_id: string;
  kind: PostKind;
  body: string;
  photos: string[];
  crop: string | null;
  crop_label: string | null;
  pest_key: string | null;
  district: string | null;
  commune: string | null;
  lat: number | null;
  lng: number | null;
  status: "open" | "solved" | "hidden";
  like_count: number;
  comment_count: number;
  created_at: string;
};
export const POST_COLUMNS =
  "id, author_id, kind, body, photos, crop, crop_label, pest_key, district, commune, lat, lng, status, like_count, comment_count, created_at";

export type Comment = {
  id: number;
  post_id: string;
  author_id: string;
  body: string;
  photo: string | null;
  is_solution: boolean;
  status: "ok" | "hidden";
  created_at: string;
};
export const COMMENT_COLUMNS = "id, post_id, author_id, body, photo, is_solution, status, created_at";

export type Tip = {
  id: string;
  post_id: string | null;
  crop: string | null;
  crop_label: string | null;
  pest_key: string | null;
  title: string;
  question: string;
  answer: string;
  photos: string[];
  answer_photo: string | null;
  answer_by: string | null;
  helped_count: number;
  created_at: string;
};
export const TIP_COLUMNS = "id, post_id, crop, crop_label, pest_key, title, question, answer, photos, answer_photo, answer_by, helped_count, created_at";

/** Đường dẫn công khai của ảnh trong bucket 'posts'. */
export function postPhotoUrl(path: string) {
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/posts/${path}`;
}

/** "5 phút trước", "Hôm qua", "12/12". */
export function timeAgo(iso: string, now = Date.now()) {
  const m = Math.floor((now - new Date(iso).getTime()) / 60000);
  if (m < 1) return "Vừa xong";
  if (m < 60) return `${m} phút trước`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} giờ trước`;
  const d = Math.floor(h / 24);
  if (d === 1) return "Hôm qua";
  if (d < 7) return `${d} ngày trước`;
  const dt = new Date(iso);
  // vi-VN in ra "07-12"; bà con quen viết "07/12".
  return dt.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", timeZone: "Asia/Ho_Chi_Minh" }).replace(/-/g, "/");
}

export const cropLabelOf = (p: { crop: string | null; crop_label: string | null }) =>
  p.crop ? `${findCrop(p.crop)?.icon ?? "🌱"} ${p.crop_label ?? findCrop(p.crop)?.label ?? ""}` : null;

// ───────── Tìm bài giống câu hỏi ─────────

/** Từ quá chung, bỏ khi so câu hỏi. */
const STOP = new Set(
  "bi la gi cua co khong lam sao the nao cach nay nao duoc va voi cho minh toi em anh chi ba con nha ai biet giup hoi oi a nhe vay roi thi ma nhu mot nhung cac nhieu it qua rat cung de dang".split(" "),
);

/** Tách câu thành từ (bỏ dấu, bỏ từ chung). Ghép cả cặp 2 từ vì tiếng Việt hay ghép ("vang la", "dao on"). */
export function keywords(text: string) {
  const words = norm(text)
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2);
  const out = new Set<string>();
  words.forEach((w, i) => {
    if (!STOP.has(w)) out.add(w);
    if (i + 1 < words.length) out.add(`${w} ${words[i + 1]}`);
  });
  return out;
}

function overlap(q: Set<string>, text: string) {
  const t = keywords(text);
  let s = 0;
  for (const k of q) if (t.has(k)) s += k.includes(" ") ? 2 : 1;
  return s;
}

export type Suggestion =
  | { type: "tip"; score: number; tip: Pick<Tip, "id" | "title" | "crop" | "crop_label" | "helped_count"> }
  | { type: "pest"; score: number; pest: Pest }
  | { type: "article"; score: number; article: Article };

/**
 * Bài trong sổ tay (kinh nghiệm bà con, sâu bệnh, bài viết) giống câu hỏi nhất.
 * Cùng loại cây được cộng điểm; cần ít nhất 2 điểm mới gợi ý.
 */
export function similar(
  text: string,
  crop: string | null,
  tips: Pick<Tip, "id" | "title" | "question" | "answer" | "crop" | "crop_label" | "pest_key" | "helped_count">[],
  pestKey?: string | null,
  limit = 4,
): Suggestion[] {
  const q = keywords(text);
  if (q.size === 0 && !pestKey) return [];
  const sameCrop = (c: string | null | undefined) => (crop && c === crop ? 2 : 0);
  const out: Suggestion[] = [];
  for (const t of tips) {
    const score =
      overlap(q, `${t.title} ${t.title} ${t.question} ${t.answer}`) + sameCrop(t.crop) + (pestKey && t.pest_key === pestKey ? 4 : 0) + Math.min(2, t.helped_count / 5);
    out.push({ type: "tip", score: score + 1, tip: t }); // kinh nghiệm thật của bà con được ưu tiên nhẹ
  }
  for (const p of PESTS) {
    if (crop && p.crop !== crop) continue;
    const score = overlap(q, [p.name, ...(p.aka ?? []), ...(p.signs ?? [])].join(" ")) + sameCrop(p.crop) + (pestKey === p.key ? 6 : 0);
    out.push({ type: "pest", score, pest: p });
  }
  for (const a of ARTICLES) {
    if (crop && a.crop && a.crop !== crop) continue;
    const score = overlap(q, [a.title, a.summary, ...(a.aka ?? [])].join(" ")) + sameCrop(a.crop);
    out.push({ type: "article", score, article: a });
  }
  return out
    .filter((s) => s.score >= 3)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export function suggestionHref(s: Suggestion) {
  if (s.type === "tip") return `/so-tay/kinh-nghiem/${s.tip.id}`;
  if (s.type === "pest") return `/so-tay/${s.pest.crop}/${s.pest.key}`;
  return `/so-tay/bai/${s.article.slug}`;
}

export function suggestionTitle(s: Suggestion) {
  if (s.type === "tip") return { icon: "🌟", title: s.tip.title, sub: `Kinh nghiệm bà con${s.tip.helped_count ? `, ${s.tip.helped_count} người thấy hữu ích` : ""}` };
  if (s.type === "pest") return { icon: s.pest.icon, title: s.pest.name, sub: `Sâu bệnh ${findCrop(s.pest.crop)?.label ?? ""}` };
  return { icon: s.article.icon, title: s.article.title, sub: "Sổ tay nhà nông" };
}

/** Quyền lợi của Nông dân giỏi, hiện ở trang huy hiệu. */
export const EXPERT_PERKS = [
  { icon: "🌟", title: "Huy hiệu cạnh tên", body: "Hiện ở bảng tin, bình luận, chợ và danh sách người làm. Bà con biết bạn là người có kinh nghiệm thật." },
  { icon: "📖", title: "Ghi tên trong Sổ tay", body: "Câu trả lời giải quyết được vấn đề được lưu vào Sổ tay nhà nông, ghi tên bạn, ai đọc cũng thấy." },
  { icon: "🙋", title: "Được hỏi trước", body: "Bà con gần bạn hỏi về loại cây bạn rành thì bạn nhận thông báo trước, trả lời của bạn hiện lên đầu." },
  { icon: "🧺", title: "Ưu tiên ở chợ", body: "Tin bán nông sản của bạn có huy hiệu và hiện lên trước ở gần đó, thương lái tin tưởng hơn." },
  { icon: "👷", title: "Ưu tiên khi tìm việc", body: "Nếu bạn nhận làm thuê, tên bạn hiện lên trước trong danh sách người làm." },
  { icon: "🎁", title: "Sắp có", body: "Mời làm người hướng dẫn có thù lao, ưu đãi vật tư từ đại lý đối tác, gặp mặt chia sẻ kinh nghiệm cuối vụ." },
] as const;

/** Cách được huy hiệu. */
export const EXPERT_WAYS = [
  "Trả lời câu hỏi của bà con: 3 câu được người hỏi chọn “Cách này đã giải quyết được” là tự có huy hiệu.",
  "Hoặc có thành quả thật (năng suất cao, hàng đạt chuẩn, được nhiều người khen) thì ban quản trị xem và trao huy hiệu.",
  "Chỉ sai, gây hại cho bà con thì có thể bị gỡ huy hiệu.",
] as const;

/**
 * Bài đăng cùng chủ đề trên bảng tin (cùng cây / sâu bệnh, giống chữ). Câu đã giải quyết lên trước.
 * Cần ít nhất 3 điểm mới tính là cùng chủ đề.
 */
export function similarPosts<P extends Pick<Post, "id" | "body" | "crop" | "pest_key" | "status" | "kind">>(
  me: Pick<Post, "id" | "body" | "crop" | "pest_key">,
  posts: P[],
  limit = 5,
) {
  const q = keywords(me.body);
  return posts
    .filter((p) => p.id !== me.id)
    .map((p) => ({
      p,
      score:
        overlap(q, p.body) +
        (me.crop && p.crop === me.crop ? 2 : 0) +
        (me.pest_key && p.pest_key === me.pest_key ? 4 : 0) +
        (p.status === "solved" ? 1 : 0),
    }))
    .filter((x) => x.score >= 3)
    .sort((a, b) => Number(b.p.status === "solved") - Number(a.p.status === "solved") || b.score - a.score)
    .slice(0, limit)
    .map((x) => x.p);
}
