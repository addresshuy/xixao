import type { SupabaseClient } from "@supabase/supabase-js";

/** Nhà mình: tối đa 6 người nhà nối với một chủ ruộng. */
export const FAMILY_MAX = 6;

export type FamilyPerson = { id: string; full_name: string | null; phone: string | null; commune: string | null; district: string | null; lat: number | null; lng: number | null };
export type FamilyLink = { parent_id: string; child_id: string; can_edit: boolean; created_at: string };
const PERSON = "id, full_name, phone, commune, district, lat, lng";

/** Ai là con cháu của tôi (tôi là ba mẹ), tôi là con cháu của nhà nào. */
export async function loadFamily(supabase: SupabaseClient, userId: string) {
  const { data } = await supabase.from("family_links").select("parent_id, child_id, can_edit, created_at").or(`parent_id.eq.${userId},child_id.eq.${userId}`);
  const links = (data ?? []) as FamilyLink[];
  const ids = [...new Set(links.flatMap((l) => [l.parent_id, l.child_id]).filter((x) => x !== userId))];
  const { data: people } = ids.length ? await supabase.from("profiles").select(PERSON).in("id", ids) : { data: [] };
  const who = (id: string) => ((people ?? []) as FamilyPerson[]).find((p) => p.id === id) ?? null;
  return {
    children: links.filter((l) => l.parent_id === userId).map((l) => ({ ...l, person: who(l.child_id) })),
    parents: links.filter((l) => l.child_id === userId).map((l) => ({ ...l, person: who(l.parent_id) })),
  };
}

export const FAMILY_ERRORS: Record<string, string> = {
  gone: "Link mời đã hết hạn. Nhờ ba mẹ gửi link mới nhé.",
  own: "Đây là link mời của chính bạn. Gửi link này cho con cháu nhé.",
  full: "Nhà mình đã đủ 6 người.",
  already: "Bạn đã ở trong Nhà mình này rồi.",
  not_allowed: "Bạn điền tên trong hồ sơ trước nhé.",
  bad: "Số tiền chưa đúng.",
  bad_date: "Ngày gửi xe phải từ hôm nay tới 60 ngày nữa.",
  items: "Chọn ít nhất 1 món (tối đa 8), mỗi món có giá từ 1.000đ.",
  closed: "Đợt này đã đóng đơn rồi.",
  too_many: "Số này đã đặt 3 lần rồi. Nhắn người bán nếu muốn đổi nhé.",
};

export type ShopItem = { id: string; name: string; unit: string; price: number; seller: string | null; plot: Record<string, unknown> | null };
export type OrderLine = { item: string; name: string; unit: string; qty: number; price: number };
export const SHOP_STATUS: Record<string, string> = { open: "Đang nhận đơn", closed: "Đã đóng đơn", sent: "Đã gửi xe" };

/** "140.000đ" */
export const dong = (n: number) => `${Math.round(n).toLocaleString("vi-VN")}đ`;
