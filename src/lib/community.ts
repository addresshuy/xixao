import type { SupabaseClient } from "@supabase/supabase-js";

/** Việc chung của xóm: các loại việc cả xóm cùng ra tay. */
export const COMMUNITY_KINDS = [
  { value: "nao_vet", icon: "🛶", label: "Nạo vét kênh", bring: "Cuốc, xẻng, xuồng" },
  { value: "bo_bao", icon: "🧱", label: "Đắp bờ bao", bring: "Cuốc, bao cát" },
  { value: "bom_nuoc", icon: "💧", label: "Lịch bơm nước", bring: "" },
  { value: "sua_duong", icon: "🌉", label: "Sửa đường, cầu", bring: "Búa, đinh, cây" },
  { value: "dam_tiec", icon: "🎉", label: "Đám tiệc cần phụ", bring: "Bàn ghế, nồi niêu" },
  { value: "dam_tang", icon: "🕯️", label: "Đám tang cần phụ", bring: "" },
  { value: "khac", icon: "🤝", label: "Việc chung khác", bring: "" },
] as const;
export type CommunityKind = (typeof COMMUNITY_KINDS)[number]["value"];
export const communityKind = (v: string | null | undefined) => COMMUNITY_KINDS.find((k) => k.value === v) ?? null;

export type CommunityTask = {
  id: string;
  author_id: string;
  hamlet_id: string;
  kind: CommunityKind;
  title: string;
  note: string | null;
  work_date: string;
  work_time: string | null;
  place: string | null;
  people_needed: number | null;
  bring: string | null;
  fee: number | null;
  status: "open" | "done" | "cancelled";
  created_at: string;
};
export const TASK_COLUMNS = "id, author_id, hamlet_id, kind, title, note, work_date, work_time, place, people_needed, bring, fee, status, created_at";
export type Member = { task_id: string; user_id: string; role: "join" | "give"; note: string | null; area: number | null; credited: boolean };

export const COMMUNITY_ERRORS: Record<string, string> = {
  no_hamlet: "Bạn chọn ấp của mình trước, để báo cho đúng bà con trong ấp.",
  bad_date: "Ngày làm phải từ hôm nay tới 90 ngày nữa.",
  too_many: "Bạn đã rủ 5 việc trong 24 giờ. Mai rủ tiếp nhé.",
  not_allowed: "Bạn điền tên trong hồ sơ trước nhé.",
  closed: "Việc này đã xong hoặc đã hoãn.",
  bad: "Thông tin chưa đúng.",
};

/** "07:00" từ "07:00:00" */
export const hhmm = (t: string | null) => (t ? t.slice(0, 5) : null);

/** Chia phí bơm theo diện tích (công). Chỉ để tính, app không thu tiền. */
export function pumpShares(fee: number | null, members: Pick<Member, "user_id" | "area">[]) {
  const total = members.reduce((s, m) => s + Number(m.area ?? 0), 0);
  return {
    total,
    shareOf: (area: number | null) => (fee && total > 0 && area ? Math.round(((fee * Number(area)) / total) / 1000) * 1000 : null),
  };
}

/** Việc chung sắp tới mà người xem thấy được (RLS lo phần ai thấy). */
export async function loadUpcoming(supabase: SupabaseClient, from: string, limit = 20) {
  const { data } = await supabase.from("community_tasks").select(TASK_COLUMNS).eq("status", "open").gte("work_date", from).order("work_date").limit(limit);
  return (data ?? []) as CommunityTask[];
}
