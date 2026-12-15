/**
 * Sâu bệnh bà con gần đây đang gặp: lấy từ câu hỏi trên Bảng tin xóm có chọn loại cây + sâu bệnh.
 * Dùng cho trang thửa (🚨 gần bạn có người báo) và thông báo đầu ngày.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { distanceKm } from "./geo";
import { findPest, pestsOf, type Pest } from "./pests";

/** Bán kính và số ngày tính là "gần đây". */
export const OUTBREAK_KM = 15;
export const OUTBREAK_DAYS = 14;

export type Report = {
  id: string;
  crop: string | null;
  pest_key: string | null;
  lat: number | null;
  lng: number | null;
  district: string | null;
  commune: string | null;
  created_at: string;
  author_id: string;
  /** Tin báo nhanh thì mở trang báo nhanh, không thì bài trên bảng tin. */
  href?: string;
};
export const REPORT_COLUMNS = "id, author_id, crop, pest_key, lat, lng, district, commune, created_at";

/** count = số bà con (người đăng khác nhau) báo bệnh đó. */
export type Outbreak = { pest: Pest; count: number; latestHref: string };

type Where = { lat: number | null; lng: number | null; district: string | null; commune: string | null };
const same = (a: string | null, b: string | null) => !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();

/** Báo cáo có gần chỗ này không: có GPS thì trong OUTBREAK_KM, không thì cùng huyện (hoặc cùng xã). */
export function isNear(at: Where, r: Where, km = OUTBREAK_KM) {
  if (at.lat != null && at.lng != null && r.lat != null && r.lng != null)
    return distanceKm({ lat: at.lat, lng: at.lng }, { lat: r.lat, lng: r.lng }) <= km;
  return same(at.district, r.district) || same(at.commune, r.commune);
}

/** Gom báo cáo gần chỗ `at` theo sâu bệnh của loại cây `crop`, nhiều người báo lên trước. */
export function outbreaksFor(crop: string, at: Where, reports: Report[], excludeAuthor?: string | null): Outbreak[] {
  const by = new Map<string, { pest: Pest; authors: Set<string>; latestHref: string }>();
  for (const r of reports) {
    if (r.crop !== crop || !r.pest_key || r.author_id === excludeAuthor || !isNear(at, r)) continue;
    const pest = findPest(crop, r.pest_key);
    if (!pest) continue;
    const cur = by.get(pest.key);
    if (cur) cur.authors.add(r.author_id);
    else by.set(pest.key, { pest, authors: new Set([r.author_id]), latestHref: r.href ?? `/bang-tin/${r.id}` }); // reports sắp mới nhất trước
  }
  return [...by.values()]
    .map((o) => ({ pest: o.pest, count: o.authors.size, latestHref: o.latestHref }))
    .sort((a, b) => b.count - a.count);
}

/** Câu hỏi có gắn sâu bệnh + tin Báo nhanh sâu bệnh trong OUTBREAK_DAYS ngày qua (mới nhất trước). */
export async function loadReports(supabase: SupabaseClient, crops?: string[]) {
  const since = new Date(Date.now() - OUTBREAK_DAYS * 86400000).toISOString();
  let q = supabase
    .from("posts")
    .select(REPORT_COLUMNS)
    .eq("kind", "hoi")
    .not("pest_key", "is", null)
    .neq("status", "hidden")
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(2000);
  if (crops?.length) q = q.in("crop", crops);
  let qa = supabase
    .from("alerts")
    .select(REPORT_COLUMNS)
    .eq("kind", "sau")
    .not("pest_key", "is", null)
    .neq("status", "hidden")
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(500);
  if (crops?.length) qa = qa.in("crop", crops);
  const [{ data }, { data: alerts }] = await Promise.all([q, qa]);
  const fromAlerts = ((alerts ?? []) as Report[]).map((r) => ({ ...r, href: `/bao-nhanh/${r.id}` }));
  return [...((data ?? []) as Report[]), ...fromAlerts].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

/** Sâu bệnh bắt đầu tới giai đoạn hay gặp (3 ngày trước fromDay), để nhắc thăm đồng đúng lúc. */
export function pestsStarting(crop: string, day: number) {
  return pestsOf(crop).filter((p) => day === Math.max(0, p.fromDay - 3));
}
