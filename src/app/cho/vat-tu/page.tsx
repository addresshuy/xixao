import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { SupplyThumb } from "@/components/supply-thumb";
import { nextStepFor, todayVN } from "@/lib/constants";
import { CROPS, daysBetween, findCrop } from "@/lib/crops";
import { searchDrugs } from "@/lib/drug-search";
import { MARKET_KM, readKm } from "@/lib/market-crops";
import { CONG_PER_UNIT } from "@/lib/money";
import { norm } from "@/lib/pests";
import { vnd } from "@/lib/prices";
import { getCurrentProfile } from "@/lib/supabase/server";
import { ALL_CROPS, cropName, cropsText, fertNeed, matchItem, nextFert, sameKey, SUPPLY_KINDS, supplyKind, type Supply } from "@/lib/supplies";
import { loadShopsNear, loadSupplies } from "@/lib/supplies-load";
import { MarketTop } from "../market-top";
import { ShopCard } from "./shop-card";

type Search = { loai?: string; cay?: string; q?: string; km?: string; xem?: string };
type PlotRow = { name: string; crop: string; start_date: string; area: number | null; area_unit: keyof typeof CONG_PER_UNIT };
const PAGE = 20;

/** Vật tư trong Chợ: phân, thuốc, nông cụ, đồ bảo hộ của các đại lý gần đây. Cùng một món thì gom lại để so giá. */
async function Supplies({ searchParams }: { searchParams: Promise<Search> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const next = nextStepFor(profile);
  if (next !== "/trang-chu") redirect(next);
  const p = profile!;
  const sp = await searchParams;
  const kind = supplyKind(sp.loai);
  const q = (sp.q ?? "").trim().slice(0, 40);
  const km = readKm(sp.km, 30);
  const today = todayVN();
  const [shops, { data: plotRows }] = await Promise.all([
    loadShopsNear(supabase, p, today, { km }),
    p.role === "farmer" ? supabase.from("plots").select("name, crop, start_date, area, area_unit").eq("owner_id", userId).eq("status", "growing") : Promise.resolve({ data: [] }),
  ]);
  const products = await loadSupplies(supabase, shops.map((s) => s.id));
  const shopOf = new Map(shops.map((s) => [s.id, s]));

  // Cây để lọc: cây đang trồng lên đầu, rồi các cây có món ghi dùng cho
  const plots = (plotRows ?? []) as PlotRow[];
  const mine = [...new Set(plots.map((x) => x.crop).filter((c) => findCrop(c)))];
  const cropKeys = [...new Set([...mine, ...CROPS.map((c) => c.value), ...products.flatMap((x) => x.crops)])].filter((c) => c !== ALL_CROPS && products.some((x) => x.crops.includes(c)));
  const crop = sp.cay && cropKeys.includes(sp.cay) ? sp.cay : null;
  const drugKeys = new Set(q ? searchDrugs(q) : []);
  const hit = (x: Supply) => {
    if (!q) return true;
    if (norm(`${x.name} ${x.uses ?? ""} ${x.pack ?? ""}`).includes(norm(q))) return true;
    return x.kind === "thuoc" && drugKeys.has(matchItem(x.name)?.key ?? "-");
  };
  const list = products.filter((x) => (!kind || x.kind === kind.value) && (!crop || x.crops.includes(crop) || x.crops.includes(ALL_CROPS)) && hit(x));

  // Gom cùng một món ở nhiều đại lý; đại diện là chỗ còn hàng và rẻ nhất
  const groups = new Map<string, Supply[]>();
  for (const x of list) {
    const k = sameKey(x);
    groups.set(k, [...(groups.get(k) ?? []), x]);
  }
  const rank = (x: Supply) => [x.in_stock ? 0 : 1, x.price ?? Number.MAX_SAFE_INTEGER, shopOf.get(x.owner_id)?.km ?? 9999] as const;
  const cards = [...groups.values()].map((g) => {
    const s = [...g].sort((a, b) => rank(a)[0] - rank(b)[0] || rank(a)[1] - rank(b)[1] || rank(a)[2] - rank(b)[2]);
    return { top: s[0], photo: s.find((x) => x.photo) ?? s[0], shops: new Set(g.map((x) => x.owner_id)).size };
  }).sort((a, b) => Number(b.top.in_stock) - Number(a.top.in_stock) || b.shops - a.shops || a.top.name.localeCompare(b.top.name, "vi"));
  const pages = Math.max(1, Math.min(50, Number.parseInt(sp.xem ?? "1", 10) || 1));
  const filtering = !!(kind || q || crop);

  // Thửa sắp tới đợt bón
  const soon = plots.map((x) => {
    const age = daysBetween(x.start_date, today);
    const step = nextFert(x.crop, age, 10);
    return step ? { ...x, step, left: step.day - age } : null;
  }).filter((x) => !!x).sort((a, b) => a.left - b.left)[0];

  const kmParam = (k: number | null) => (k == null ? "moi-noi" : String(k));
  const href = (o: Partial<Search>) => {
    const s = { loai: kind?.value, cay: crop ?? undefined, q: q || undefined, km: km === 30 ? undefined : kmParam(km), ...o };
    const qs = new URLSearchParams(Object.entries(s).filter((e): e is [string, string] => !!e[1]));
    return `/cho/vat-tu${qs.size ? `?${qs}` : ""}`;
  };
  const kinds = SUPPLY_KINDS.filter((k) => k.value !== "khac" || products.some((x) => x.kind === "khac"));
  const chip = (on: boolean) => `chip px-4! whitespace-nowrap ${on ? "bg-brand! text-white!" : ""}`;

  return (
    <div className="flex flex-col gap-4">
      <MarketTop role={p.role} tab="vattu" />
      {p.role === "dealer" && <Link href="/cua-hang" className="btn-soft"><Ico e="🏪" /> Về cửa hàng của tôi</Link>}
      <form action="/cho/vat-tu" className="flex gap-2" role="search">
        {kind && <input type="hidden" name="loai" value={kind.value} />}
        {crop && <input type="hidden" name="cay" value={crop} />}
        {km !== 30 && <input type="hidden" name="km" value={kmParam(km)} />}
        <input name="q" defaultValue={q} className="input flex-1" placeholder="Tìm urê, Chess, bình phun" aria-label="Tìm vật tư" />
        <button className="btn-soft shrink-0 px-4">Tìm</button>
      </form>

      <nav className={`grid gap-2 ${kinds.length === 4 ? "grid-cols-2" : "grid-cols-3"}`} aria-label="Loại hàng">
        {kinds.map((k) => (
          <Link key={k.value} href={href({ loai: kind?.value === k.value ? undefined : k.value })} scroll={false} aria-current={kind?.value === k.value ? "true" : undefined}
            className="flex min-h-20 flex-col items-center justify-center gap-1 rounded-2xl border border-stone-200 bg-white p-2 text-center leading-tight font-semibold aria-[current=true]:border-2 aria-[current=true]:border-brand aria-[current=true]:bg-mint">
            <span className="text-3xl text-brand"><Ico e={k.icon} /></span>
            {k.label}
          </Link>
        ))}
      </nav>

      {soon && !q && (
        <section className="flex flex-col gap-2 rounded-3xl bg-mint p-4" data-testid="fert-soon">
          <h2 className="text-xl font-bold"><Ico e="🌱" /> {soon.name}</h2>
          <p>
            {soon.left === 0 ? "Hôm nay tới đợt" : `Còn ${soon.left} ngày tới đợt`} {soon.step.name.toLowerCase()}.
            {soon.area != null && <> Cần chừng {fertNeed(soon.step.items, soon.area * CONG_PER_UNIT[soon.area_unit])}.</>}
          </p>
          {!(kind?.value === "phan" && crop === soon.crop) && <Link href={href({ loai: "phan", cay: cropKeys.includes(soon.crop) ? soon.crop : undefined })} className="btn-line" scroll={false}>Coi giá phân quanh đây</Link>}
        </section>
      )}

      {cropKeys.length > 0 && (kind?.value === "phan" || kind?.value === "thuoc" || crop) && (
        <nav className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]" aria-label="Dùng cho cây">
          <Link href={href({ cay: undefined })} scroll={false} aria-current={!crop ? "true" : undefined} className={chip(!crop)}>Mọi cây</Link>
          {cropKeys.map((c) => <Link key={c} href={href({ cay: c })} scroll={false} aria-current={crop === c ? "true" : undefined} className={chip(crop === c)}>{cropName(c)}</Link>)}
        </nav>
      )}

      {!filtering && shops.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-bold">Đại lý gần bạn</h2>
          {shops.slice(0, 5).map((s) => <ShopCard key={s.id} s={s} count={products.filter((x) => x.owner_id === s.id).length} />)}
        </section>
      )}

      {cards.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-bold">{kind ? kind.label : "Món đang bán"}{crop ? ` cho ${cropName(crop).toLowerCase()}` : ""}</h2>
          <ul className="flex flex-col gap-3">
            {cards.slice(0, pages * PAGE).map(({ top, photo, shops: n }) => (
              <li key={top.id}>
                <Link href={`/cho/vat-tu/${top.id}${km === 30 ? "" : `?km=${kmParam(km)}`}`} className="card flex items-center gap-3" data-testid="supply-card">
                  <SupplyThumb p={photo} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <b className="text-lg leading-tight">{top.name}</b>
                    {top.pack && <span className="text-stone-700">{top.pack}</span>}
                    <span className="text-xl font-extrabold text-brand">{n > 1 && top.price != null ? "Từ " : ""}{top.price != null ? vnd(top.price) : "Gọi hỏi giá"}</span>
                    {cropsText(top.crops) && <span className="line-clamp-1 text-stone-700">{cropsText(top.crops)}</span>}
                    <span className="text-stone-700">{top.in_stock ? (n > 1 ? `${n} đại lý bán` : shopOf.get(top.owner_id)?.name) : "Đang hết hàng"}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {cards.length > pages * PAGE && <Link href={href({ xem: String(pages + 1) })} scroll={false} className="btn-line">Xem thêm</Link>}
        </section>
      ) : (
        <p className="rounded-2xl bg-stone-50 p-4 text-lg" data-testid="supply-empty">
          {q ? `Chưa có đại lý nào quanh đây ghi bán “${q}”.` : filtering ? "Chưa có món nào hợp." : "Chưa có đại lý nào quanh đây đăng hàng."}{" "}
          {km != null && <Link href={href({ km: "moi-noi" })} className="font-semibold text-brand underline">Xem mọi nơi</Link>}
        </p>
      )}

      <nav className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]" aria-label="Khoảng cách">
        {[...MARKET_KM, null].map((k) => <Link key={String(k)} href={href({ km: k === 30 ? undefined : kmParam(k) })} scroll={false} aria-current={km === k ? "true" : undefined} className={chip(km === k)}>{k == null ? "Mọi nơi" : `${k} cây số`}</Link>)}
      </nav>
      <Link href="/thuoc/kiem-tra" className="btn-line"><Ico e="🛡" /> Kiểm tra nhãn trước khi mua</Link>
      <p className="text-stone-600">Giá và công dụng do đại lý ghi. App không bán hàng, không giữ tiền: bạn gọi đại lý, coi hàng rồi mới trả tiền.</p>
    </div>
  );
}

export default function SuppliesPage({ searchParams }: PageProps<"/cho/vat-tu">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <Supplies searchParams={searchParams as Promise<Search>} />
      </Suspense>
      <AppNav />
    </>
  );
}
