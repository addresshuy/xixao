import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { AppNav } from "@/components/app-nav";
import { GroupChips } from "@/components/group-chips";
import { Loading } from "@/components/loading";
import { formatDateVN, todayVN } from "@/lib/constants";
import { norm } from "@/lib/pests";
import { daysOld, priceAge, SUPPLY_KINDS, supplyKind } from "@/lib/supplies";
import { groupsIn } from "@/lib/supply-groups";
import { loadStock, loadSupplies } from "@/lib/supplies-load";
import { confirmPrices } from "./actions";
import { requireDealer } from "./guard";
import { ProductRow } from "./product-row";

const DONE: Record<string, string> = {
  them: "Đã thêm món mới.",
  sua: "Đã lưu.",
  xoa: "Đã xoá món đó.",
  thuoc: "Đã lưu. Đây là thuốc nên app xếp vào mục Thuốc.",
};
const PAGE = 40;

/** Cửa hàng của đại lý: các món đang bán, sửa giá, còn hay hết. */
async function MyShop({ searchParams }: { searchParams: Promise<{ loai?: string; nhom?: string; q?: string; xong?: string; xem?: string }> }) {
  const { supabase, userId, profile } = await requireDealer();
  const sp = await searchParams;
  const [all, stock, { data: shop }, { data: papers }, { count: toShip }] = await Promise.all([
    loadSupplies(supabase, [userId]),
    loadStock(supabase, userId),
    supabase.from("shops").select("licensed_until").eq("owner_id", userId).maybeSingle(),
    supabase.from("shop_papers").select("state").eq("owner_id", userId).maybeSingle(),
    supabase.from("shop_sales").select("id", { count: "exact", head: true }).eq("owner_id", userId).neq("ship", "lay").neq("ship_state", "xong").is("cancelled_at", null),
  ]);
  const licensed = !!shop?.licensed_until && shop.licensed_until >= todayVN();
  const count = (k: string) => all.filter((p) => p.kind === k).length;
  const kind = supplyKind(sp.loai)?.value ?? null;
  const q = (sp.q ?? "").trim().slice(0, 40);
  const groups = kind ? groupsIn(all.filter((p) => p.kind === kind)) : [];
  const grp = groups.find((g) => g.value === sp.nhom)?.value ?? null;
  const list = all.filter((p) => (!kind || p.kind === kind) && (!grp || p.grp === grp) && (!q || norm(`${p.name} ${p.code ?? ""}`).includes(norm(q))));
  const pages = Math.max(1, Math.min(25, Number.parseInt(sp.xem ?? "1", 10) || 1));
  const oldest = all.length ? all.reduce((a, p) => (p.price_at < a ? p.price_at : a), all[0].price_at) : null;
  const drugs = count("thuoc");
  const href = (o: { loai?: string | null; nhom?: string | null; xem?: number }) => {
    const s = new URLSearchParams();
    const l = o.loai === undefined ? kind : o.loai;
    if (l) s.set("loai", l);
    const g = o.nhom === undefined && o.loai === undefined ? grp : o.nhom;
    if (g) s.set("nhom", g);
    if (q) s.set("q", q);
    if (o.xem) s.set("xem", String(o.xem));
    return `/cua-hang${s.size ? `?${s}` : ""}`;
  };

  return (
    <div className="flex flex-col gap-4 pt-4">
      <header>
        <h1 className="text-3xl font-extrabold text-brand">Cửa hàng của tôi</h1>
        <p className="text-stone-600">
          {profile.full_name}. {all.length ? `${all.length} món đang đăng.` : "Chưa có món nào."}
        </p>
      </header>
      {sp.xong && DONE[sp.xong] && <p className="rounded-2xl bg-mint p-4 text-lg font-semibold text-brand-dark" role="status"><Ico e="✅" /> {DONE[sp.xong]}</p>}
      {profile.lat == null && (
        <Link href="/ho-so#sua" className="rounded-2xl bg-amber-50 p-4 text-amber-950">
          <b className="block text-lg">Cửa hàng chưa có vị trí</b>
          Bà con gần đây khó thấy bạn. <span className="font-semibold underline">Chọn vị trí</span>
        </Link>
      )}

      <Link href="/cua-hang/ban/moi" className="btn-primary"><Ico e="🧾" /> Ghi bán hàng</Link>
      <nav className="grid grid-cols-2 gap-2" aria-label="Việc của cửa hàng">
        {[
          { href: "/cua-hang/kho", icon: "📦", label: "Kho hàng", n: 0 },
          { href: "/cua-hang/giao-hang", icon: "🚚", label: "Giao hàng", n: toShip ?? 0 },
          { href: "/cua-hang/ban", icon: "📒", label: "Sổ bán hàng", n: 0 },
          { href: "/cua-hang/thu-chi", icon: "💰", label: "Sổ thu chi", n: 0 },
        ].map((x) => (
          <Link key={x.href} href={x.href} className="card flex min-h-24 flex-col items-center justify-center gap-1 p-3! text-center text-lg leading-tight font-semibold">
            <span className="text-3xl text-brand"><Ico e={x.icon} /></span>
            {x.label}{x.n > 0 && <span className="rounded-full bg-red-700 px-2.5 text-sm font-bold text-white">{x.n} cần giao</span>}
          </Link>
        ))}
      </nav>
      <div className="grid grid-cols-2 gap-2">
        <Link href="/cua-hang/bang-hang" className="btn-soft px-2!"><Ico e="📋" /> Nhập Excel</Link>
        <Link href="/cua-hang/them" className="btn-line px-2!"><Ico e="➕" /> Thêm món</Link>
      </div>

      {drugs > 0 && !licensed && (
        <Link href="/cua-hang/thong-tin#giay" className="rounded-2xl bg-amber-50 p-4 text-amber-950" data-testid="license-warning">
          <b className="block text-lg">Bà con chưa thấy {drugs} món thuốc</b>
          {papers?.state === "cho" ? "Giấy bán thuốc của bạn đang chờ quản trị viên coi." : <>Bán thuốc bảo vệ thực vật phải có giấy đủ điều kiện buôn bán. <span className="font-semibold underline">Gửi ảnh giấy</span></>}
        </Link>
      )}
      {licensed && drugs > 0 && shop!.licensed_until! <= todayVN(30) && (
        <Link href="/cua-hang/thong-tin#giay" className="rounded-2xl bg-amber-50 p-4 text-amber-950">Giấy bán thuốc hết hạn {formatDateVN(shop!.licensed_until!).toLowerCase()}. <span className="font-semibold underline">Gửi giấy mới</span></Link>
      )}

      {oldest && daysOld(oldest) >= 1 && (
        <form action={confirmPrices} className="card flex flex-col gap-2">
          <p>Có món giá {priceAge(oldest)}. Giá không đổi thì bấm một cái cho bà con yên tâm.</p>
          <button className="btn-soft w-full"><Ico e="✔" /> Giá vẫn như cũ</button>
        </form>
      )}

      {all.length > 0 && (
        <>
          {all.length > 10 && (
            <form action="/cua-hang" className="flex gap-2" role="search">
              {kind && <input type="hidden" name="loai" value={kind} />}
              <input name="q" defaultValue={q} className="input flex-1" placeholder="Tìm tên hoặc mã hàng" aria-label="Tìm món" />
              <button className="btn-soft shrink-0">Tìm</button>
            </form>
          )}
          <nav className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]" aria-label="Loại hàng">
            {[{ value: null, label: "Tất cả", n: all.length }, ...SUPPLY_KINDS.map((k) => ({ value: k.value, label: k.label, n: count(k.value) }))].filter((k) => k.n > 0).map((k) => (
              <Link key={k.label} href={href({ loai: k.value })} scroll={false} aria-current={kind === k.value ? "true" : undefined} className={`chip px-4! whitespace-nowrap ${kind === k.value ? "bg-brand! text-white!" : ""}`}>
                {k.label} ({k.n})
              </Link>
            ))}
          </nav>
          {groups.length > 1 && <GroupChips groups={groups} active={grp} href={(g) => href({ nhom: g })} />}
          <ul className="flex flex-col gap-3">
            {list.slice(0, pages * PAGE).map((p) => <ProductRow key={`${p.id}${p.price}${p.in_stock}`} p={p} have={stock.get(p.id)?.qty ?? null} />)}
          </ul>
          {!list.length && <p className="rounded-2xl bg-stone-50 p-4 text-lg">Không có món nào.</p>}
          {list.length > pages * PAGE && <Link href={href({ xem: pages + 1 })} scroll={false} className="btn-line">Xem thêm</Link>}
        </>
      )}
      {all.length === 0 && (
        <p className="rounded-2xl bg-stone-50 p-4 text-lg">Ít món thì bấm <b>Thêm món</b>. Nhiều món thì tải bảng mẫu, điền rồi gửi lên một lần ở <b>Nhập Excel</b>.</p>
      )}
      <div className="flex flex-col gap-2">
        <Link href={`/cho/dai-ly/${userId}`} className="btn-line"><Ico e="👀" /> Xem như bà con thấy</Link>
        <Link href="/cua-hang/thong-tin" className="btn-line"><Ico e="🕘" /> Giờ mở cửa, giao hàng, giấy phép</Link>
      </div>
    </div>
  );
}

export default function MyShopPage({ searchParams }: PageProps<"/cua-hang">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <MyShop searchParams={searchParams as Promise<{ loai?: string; nhom?: string; q?: string; xong?: string; xem?: string }>} />
      </Suspense>
      <AppNav />
    </>
  );
}
