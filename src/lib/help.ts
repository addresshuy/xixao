import type { SupabaseClient } from "@supabase/supabase-js";

/** Đăng giúp: mỗi người lo giùm tối đa 5 cô chú; tổ trưởng (quản trị cho) tới 30. */
export const HELP_LIMIT = 5;
export const LEADER_LIMIT = 30;

export type HelpedPerson = {
  id: string;
  full_name: string;
  relation: string | null;
  phone: string | null;
  commune: string | null;
  lat: number | null;
  lng: number | null;
  created_at: string;
};
export const HELPED_COLUMNS = "id, full_name, relation, phone, commune, lat, lng, created_at";

export type ForPerson = { id: string; name: string; phone: string | null };

/** ?cho=<id> trên trang đăng việc / đăng bán: người nhờ phải nằm trong danh sách của mình. */
export async function loadForPerson(supabase: SupabaseClient, raw: string | undefined) {
  if (!raw || !/^[0-9a-f-]{36}$/.test(raw)) return null;
  const { data } = await supabase.from("helped_people").select(HELPED_COLUMNS).eq("id", raw).maybeSingle();
  return (data as HelpedPerson | null) ?? null;
}

/** Đọc người nhờ từ form: for_person + for_contact ("person" = gọi số cô chú). */
export function readForPerson(formData: FormData) {
  const id = String(formData.get("for_person") ?? "");
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  return { for_person: id, for_phone: formData.get("for_contact") === "person" ? "person" : null };
}

/** Dòng tên trên card: "Cô Sáu · Huy đăng giúp". */
export function postedByLine(ownerName: string | null | undefined, forName: string | null | undefined) {
  if (!forName) return ownerName ?? null;
  return ownerName ? `${forName} (${ownerName} đăng giúp)` : `${forName} (đăng giúp)`;
}

/** Số để gọi: số cô chú nếu người đăng chọn, không thì số người đăng. */
export const contactPhone = (forPhone: string | null | undefined, ownerPhone: string | null | undefined) => forPhone ?? ownerPhone ?? null;

export const HELP_ERRORS: Record<string, string> = {
  full: "Bạn đã lo giùm đủ số người rồi. Muốn thêm, nhờ quản trị cho làm tổ trưởng nhé.",
  bad: "Bạn ghi tên cô chú nhé.",
  bad_phone: "Số điện thoại chưa đúng (10 số, bắt đầu bằng 0).",
  not_allowed: "Bạn cần điền tên trong hồ sơ trước.",
  far: "Người này không ở gần bạn.",
  too_many: "Hôm nay bạn đã nhờ 5 lần rồi, mai nhờ tiếp nhé.",
};

export const HELP_KINDS = [
  { value: "viec", icon: "👷", label: "Tìm người làm" },
  { value: "ban", icon: "🧺", label: "Bán nông sản" },
  { value: "khac", icon: "💬", label: "Chuyện khác" },
] as const;
