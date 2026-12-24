import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { nextStepFor, todayVN } from "@/lib/constants";
import { daysBetween } from "@/lib/crops";
import { searchDrugs } from "@/lib/drug-search";
import { MARKET_KM, readKm } from "@/lib/market-crops";
import { CONG_PER_UNIT } from "@/lib/money";
import { norm } from "@/lib/pests";
import { groupLabel } from "@/lib/supply-groups";
import { getCurrentProfile } from "@/lib/supabase/server";
import { fertNeed, matchItem, nextFert, SUPPLY_KINDS, supplyKind, type Supply } from "@/lib/supplies";
import { loadShopsNear, loadSupplies } from "@/lib/supplies-load";
import { MarketTop } from "../market-top";
import { ShopCard } from "./shop-card";

type Search = { loai?: string; q?: string; km?: string; xem?: string };
type PlotRow = { name: string; crop: string; start_date: string; area: number | null; area_unit: keyof typeof CONG_PER_UNIT };
const PAGE = 15;

/** Vật tư trong Chợ: chọn đại lý trước, rồi xem hàng và giá trong trang của đại lý đó. Không đặt giá các đại lý cạnh nhau. */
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
  const plots = (plotRows ?? []) as PlotRow[];
  const drugKeys = new Set(q ? searchDrugs(q) : []);
  const hit = (x: Supply) => {
    if (!q) return true;
    if (norm(`${x.name} ${groupLabel(x.kind, x.grp) ?? ""} ${x.uses ?? ""} ${x.pack ?? ""}`).includes(norm(q))) return true;
    return x.kind === "thuoc" && drugKeys.has(matchItem(x.name)?.key ?? "-");
  };
  const filtering = !!(kind || q);
  const found = shops
    .map((s) => ({ s, items: products.filter((x) => x.owner_id === s.id && (!kind || x.kind === kind.value) && hit(x)) }))
    .filter((r) => r.items.length > 0 || !filtering);
  const pages = Math.max(1, Math.min(50, Number.parseInt(sp.xem ?? "1", 10) || 1));

  // Thửa sắp tới đợt bón
  const soon = plots.map((x) => {
    const age = daysBetween(x.start_date, today);
    const step = nextFert(x.crop, age, 10);
    return step ? { ...x, step, left: step.day - age } : null;
  }).filter((x) => !!x).sort((a, b) => a.left - b.left)[0];

  const kmParam = (k: number | null) => (k == null ? "moi-noi" : String(k));
  const href = (o: Partial<Search>) => {
    const s = { loai: kind?.value, q: q || undefined, km: km === 30 ? undefined : kmParam(km), ...o };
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
          {kind?.value !== "phan" && <Link href={href({ loai: "phan" })} className="btn-line" scroll={false}>Tìm đại lý bán phân bón</Link>}
        </section>
      )}

      {found.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-bold">{q ? `Đại lý có bán “${q}”` : kind ? `Đại lý bán ${kind.label.toLowerCase()}` : "Đại lý gần bạn"}</h2>
          {found.slice(0, pages * PAGE).map(({ s, items }) => (
            <ShopCard key={s.id} s={s} count={items.length} names={q ? items.map((x) => x.name) : []} query={{ loai: kind?.value, q: q || undefined }} />
          ))}
          {found.length > pages * PAGE && <Link href={href({ xem: String(pages + 1) })} scroll={false} className="btn-line">Xem thêm</Link>}
        </section>
      ) : (
        <p className="rounded-2xl bg-stone-50 p-4 text-lg" data-testid="supply-empty">
          {q ? `Chưa có đại lý nào quanh đây ghi bán “${q}”.` : kind ? `Chưa có đại lý nào quanh đây bán ${kind.label.toLowerCase()}.` : "Chưa có đại lý nào quanh đây."}{" "}
          {km != null && <Link href={href({ km: "moi-noi" })} className="font-semibold text-brand underline">Xem mọi nơi</Link>}
        </p>
      )}

      <nav className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]" aria-label="Khoảng cách">
        {[...MARKET_KM, null].map((k) => <Link key={String(k)} href={href({ km: k === 30 ? undefined : kmParam(k) })} scroll={false} aria-current={km === k ? "true" : undefined} className={chip(km === k)}>{k == null ? "Mọi nơi" : `${k} cây số`}</Link>)}
      </nav>
      <Link href="/thuoc/kiem-tra" className="btn-line"><Ico e="🛡" /> Kiểm tra nhãn trước khi mua</Link>
      <p className="text-stone-600">Chạm vào đại lý để xem hàng và giá. App không bán hàng, không giữ tiền: bạn gọi đại lý, coi hàng rồi mới trả tiền.</p>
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
