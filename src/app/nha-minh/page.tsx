import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { ShareButton } from "@/components/share-button";
import { localPhone, nextStepFor, todayVN } from "@/lib/constants";
import { dong, FAMILY_ERRORS, FAMILY_MAX, loadFamily, SHOP_STATUS } from "@/lib/family";
import { timeAgo } from "@/lib/feed";
import { getCurrentProfile } from "@/lib/supabase/server";
import { initial } from "@/lib/xom";
import { leaveFamily, makeInvite, setEdit, setShopStatus } from "./actions";

/** Nhà mình: ba mẹ mời con cháu ở xa; con cháu thấy ruộng nhà, góp tiền, mở trang bán hàng quê. */
async function FamilyContent({ searchParams }: { searchParams: Promise<{ vao?: string; loi?: string }> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const next = nextStepFor(profile);
  if (next !== "/trang-chu") redirect(next);
  const sp = await searchParams;
  const { children, parents } = await loadFamily(supabase, userId);
  const farmer = profile!.role === "farmer";
  const [{ data: invite }, { data: gifts }, { data: shops }] = await Promise.all([
    supabase.from("family_invites").select("code, expires_at").eq("parent_id", userId).gt("expires_at", todayVN(2)).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("money_entries").select("id, amount, note, created_at").eq("owner_id", userId).eq("kind", "gop_nha").eq("dir", "thu").order("created_at", { ascending: false }).limit(5),
    supabase.from("family_shops").select("id, title, ship_date, status, owner_id, parent_id").or(`owner_id.eq.${userId},parent_id.eq.${userId}`).neq("status", "closed").order("created_at", { ascending: false }).limit(5),
  ]);
  const shopIds = (shops ?? []).map((s) => s.id);
  const { data: orders } = shopIds.length ? await supabase.from("family_orders").select("shop_id, total").in("shop_id", shopIds) : { data: [] };
  const sumOf = (id: string) => (orders ?? []).filter((o) => o.shop_id === id);

  return (
    <div className="flex flex-col gap-5">
      {sp.vao && <p className="rounded-2xl bg-mint p-3 font-semibold text-brand-dark" role="status"><Ico e="🏠" /> Xong rồi. Chạm vào nhà bên dưới để xem ruộng.</p>}
      {sp.loi && <p className="rounded-2xl bg-red-50 p-3 font-semibold text-red-800" role="alert">{FAMILY_ERRORS[sp.loi] ?? "Chưa vào được, bạn thử lại nhé."}</p>}

      {parents.length > 0 && (
        <section className="flex flex-col gap-2" data-testid="my-homes">
          <h2 className="text-xl font-bold">Nhà của tôi ở quê</h2>
          {parents.map((l) => (
            <Link key={l.parent_id} href={`/nha-minh/${l.parent_id}`} className="flex min-h-16 items-center gap-3 rounded-2xl border border-stone-200 bg-white p-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-mint text-2xl" aria-hidden><Ico e="🏡" /></span>
              <span className="min-w-0 flex-1">
                <b className="block text-lg">Ruộng nhà {l.person?.full_name ?? "ba mẹ"}</b>
                <span className="text-stone-600">{[l.person?.commune, l.can_edit ? "được sửa" : "chỉ xem"].filter(Boolean).join(", ")}</span>
              </span>
              <span aria-hidden>›</span>
            </Link>
          ))}
        </section>
      )}

      {(farmer || children.length > 0) && (
        <section className="flex flex-col gap-2" data-testid="my-children">
          <h2 className="text-xl font-bold">Con cháu đã vào <span className="font-normal text-stone-600">({children.length}/{FAMILY_MAX})</span></h2>
          {children.map((l) => (
            <div key={l.child_id} className="flex flex-col gap-2 rounded-2xl border border-stone-200 bg-white p-3" data-testid="child">
              <p className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-sky-100 font-bold text-sky-900">{initial(l.person?.full_name)}</span>
                <span className="flex-1">
                  <b className="text-lg">{l.person?.full_name ?? "Người nhà"}</b>
                  <br />
                  <span className="text-stone-600">{[l.person?.commune, `vào ${timeAgo(l.created_at)}`].filter(Boolean).join(", ")}</span>
                </span>
                {l.person?.phone && <a href={`tel:+84${localPhone(l.person.phone).slice(1)}`} className="btn-soft"><Ico e="📞" /></a>}
              </p>
              <form action={setEdit} className="flex items-center gap-3 rounded-xl bg-stone-50 p-2">
                <input type="hidden" name="child" value={l.child_id} />
                <input type="hidden" name="on" value={l.can_edit ? "0" : "1"} />
                <span className="flex-1">
                  <b>{l.can_edit ? <><Ico e="✅" /> Cho con sửa</> : "Chỉ xem"}</b>
                  <br />
                  <span className="text-sm text-stone-600">{l.can_edit ? "Con tick việc, ghi chi giùm được" : "Con xem ruộng, việc, chi phí"}</span>
                </span>
                <button className="min-h-11 rounded-xl border-2 border-brand px-3 font-bold text-brand">{l.can_edit ? "Tắt" : "Cho sửa"}</button>
              </form>
              <form action={leaveFamily} className="text-right">
                <input type="hidden" name="parent" value={userId} />
                <input type="hidden" name="child" value={l.child_id} />
                <button className="text-sm text-stone-500 underline">Không cho xem nữa</button>
              </form>
            </div>
          ))}
          {children.length < FAMILY_MAX && (
            <div className="flex flex-col gap-2 rounded-2xl border-2 border-dashed border-brand bg-[#f6faf7] p-4" data-testid="invite">
              <b className="text-lg">Mời con cháu ở xa</b>
              <p className="text-stone-700">Gửi link qua Zalo. Con bấm link, đăng nhập bằng số điện thoại là thấy ruộng nhà.</p>
              {invite ? (
                <>
                  <p className="rounded-xl bg-white p-2 text-center font-mono" data-testid="invite-link">/nha/moi/{invite.code}</p>
                  <ShareButton title="Xem ruộng nhà trên Xì Xào" text={`${profile!.full_name ?? "Ba mẹ"} mời con vào Xì Xào xem ruộng nhà:`} path={`/nha/moi/${invite.code}`} label="Gửi link mời qua Zalo" />
                  <p className="text-center text-sm text-stone-600">Link dùng được 7 ngày.</p>
                </>
              ) : (
                <form action={makeInvite}>
                  <button className="min-h-12 w-full rounded-2xl bg-brand text-lg font-bold text-white">Tạo link mời</button>
                </form>
              )}
            </div>
          )}
        </section>
      )}

      {(gifts ?? []).length > 0 && (
        <section className="flex flex-col gap-1" data-testid="gifts">
          <h2 className="text-xl font-bold"><Ico e="💚" /> Con cháu góp</h2>
          {(gifts ?? []).map((g) => (
            <p key={g.id} className="flex justify-between rounded-xl bg-mint px-3 py-2">
              <span>{g.note}</span>
              <b>{dong(Number(g.amount))}</b>
            </p>
          ))}
        </section>
      )}

      <section className="flex flex-col gap-2" data-testid="shops">
        <h2 className="text-xl font-bold"><Ico e="🧺" /> Đặt hàng nhà mình</h2>
        {(shops ?? []).map((s) => {
          const os = sumOf(s.id);
          return (
            <div key={s.id} className="flex flex-col gap-2 rounded-2xl border-2 border-amber-300 bg-amber-50 p-3">
              <Link href={`/nha-minh/don?id=${s.id}`} className="flex items-center justify-between gap-2">
                <span>
                  <b className="text-lg">{s.title}</b>
                  <br />
                  <span className="text-stone-700">{SHOP_STATUS[s.status]}, gửi xe {s.ship_date.split("-").reverse().slice(0, 2).join("/")}, {os.length} đơn, {dong(os.reduce((a, o) => a + Number(o.total), 0))}</span>
                </span>
                <span aria-hidden>›</span>
              </Link>
              {s.parent_id === userId && s.owner_id !== userId && s.status !== "sent" && (
                <form action={setShopStatus}>
                  <input type="hidden" name="id" value={s.id} />
                  <input type="hidden" name="status" value="sent" />
                  <button className="min-h-11 w-full rounded-xl bg-amber-600 font-bold text-white"><Ico e="🚌" /> Đã gửi xe</button>
                </form>
              )}
            </div>
          );
        })}
        <Link href="/nha-minh/dat-hang" className="flex min-h-14 items-center justify-between rounded-2xl border border-stone-200 bg-white px-4 text-lg font-semibold">
          Mở trang bán hàng quê cho bạn bè, đồng nghiệp <span aria-hidden>›</span>
        </Link>
      </section>

      {parents.map((l) => (
        <form key={l.parent_id} action={leaveFamily} className="text-center">
          <input type="hidden" name="parent" value={l.parent_id} />
          <input type="hidden" name="child" value={userId} />
          <button className="text-sm text-stone-500 underline">Thôi xem ruộng nhà {l.person?.full_name ?? "ba mẹ"}</button>
        </form>
      ))}
    </div>
  );
}

export default function FamilyPage({ searchParams }: PageProps<"/nha-minh">) {
  return (
    <div className="flex flex-col gap-4 pt-4">
      <Link href="/cua-toi" className="back"><Ico e="←" /> Của tôi</Link>
      <h1 className="text-3xl font-extrabold text-brand"><Ico e="🏠" /> Con cháu ở xa</h1>
      <p className="-mt-2 text-stone-600">Con cháu đi làm xa vẫn thấy ruộng nhà, nhắc nhau đúng lúc.</p>
      <Suspense fallback={<Loading />}>
        <FamilyContent searchParams={searchParams as Promise<{ vao?: string; loi?: string }>} />
      </Suspense>
      <AppNav />
    </div>
  );
}
