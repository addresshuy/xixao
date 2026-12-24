import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { formatDistance, rankByProximity, type Place } from "./geo";
import { SUPPLY_COLUMNS, type Stock, type Supply } from "./supplies";

export type Shop = Place & {
  id: string;
  name: string;
  phone: string | null;
  bio: string | null;
  address: string | null;
  hours: string | null;
  delivers: boolean;
  credit: boolean;
  /** Giấy bán thuốc còn hạn tới ngày này; null = chưa có. */
  licensed: string | null;
  km: number | null;
  distance: string | null;
  stats: { bought: number; good: number; invoice: number };
};

type Row = Place & {
  id: string;
  full_name: string | null;
  phone: string | null;
  bio: string | null;
  shop: { address: string | null; hours: string | null; delivers: boolean; credit: boolean; licensed_until: string | null } | null;
};

/** Các đại lý, gần trước. `km`: bán kính, null = mọi nơi. `ids`: chỉ lấy mấy đại lý này. */
export async function loadShopsNear(supabase: SupabaseClient, viewer: Place, today: string, o: { km?: number | null; ids?: string[] } = {}): Promise<Shop[]> {
  let q = supabase
    .from("profiles")
    .select("id, full_name, phone, bio, commune, district, lat, lng, shop:shops(address, hours, delivers, credit, licensed_until)")
    .eq("role", "dealer")
    .eq("is_banned", false)
    .not("full_name", "is", null)
    .limit(500);
  if (o.ids) q = q.in("id", o.ids);
  const { data } = await q;
  const near = rankByProximity(viewer, (data ?? []) as unknown as Row[]).filter((r) => o.km == null || (r.km != null ? r.km <= o.km : r.tier <= 2));
  if (!near.length) return [];
  const { data: stats } = await supabase.rpc("shop_stats", { p_shops: near.map((r) => r.item.id) });
  return near.map(({ item: p, km, sameCommune }) => ({
    id: p.id,
    name: p.full_name!,
    phone: p.phone,
    bio: p.bio,
    commune: p.commune,
    district: p.district,
    lat: p.lat,
    lng: p.lng,
    address: p.shop?.address ?? null,
    hours: p.shop?.hours ?? null,
    delivers: !!p.shop?.delivers,
    credit: !!p.shop?.credit,
    licensed: p.shop?.licensed_until && p.shop.licensed_until >= today ? p.shop.licensed_until : null,
    km,
    distance: formatDistance(km, sameCommune),
    stats: (stats as Record<string, Shop["stats"]> | null)?.[p.id] ?? { bought: 0, good: 0, invoice: 0 },
  }));
}

/** Món của các đại lý này. Supabase trả tối đa 1.000 dòng mỗi lần, nên lấy nhiều lượt. */
export async function loadSupplies(supabase: SupabaseClient, owners: string[], kind?: string | null): Promise<Supply[]> {
  if (!owners.length) return [];
  const out: Supply[] = [];
  for (let from = 0; from < 5000; from += 1000) {
    let q = supabase.from("supply_products").select(SUPPLY_COLUMNS).in("owner_id", owners).order("name").order("id").range(from, from + 999);
    if (kind) q = q.eq("kind", kind);
    const { data } = await q;
    out.push(...((data ?? []) as Supply[]));
    if ((data?.length ?? 0) < 1000) break;
  }
  return out;
}

/** Tồn kho các món của chính đại lý, theo mã món. */
export async function loadStock(supabase: SupabaseClient, owner: string): Promise<Map<string, Stock>> {
  const { data } = await supabase.from("supply_stock").select("product_id, qty, cost, last_qty, last_on").eq("owner_id", owner).limit(1000);
  return new Map((data ?? []).map((s) => [s.product_id as string, { ...s, qty: Number(s.qty), cost: s.cost == null ? null : Number(s.cost), last_qty: s.last_qty == null ? null : Number(s.last_qty) } as Stock]));
}
