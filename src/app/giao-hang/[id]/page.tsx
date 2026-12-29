import { ArrowLeft, Check, MapPin, Pencil, Scale, Truck, Undo2 } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { PhoneButtons } from "@/components/phone-buttons";
import { ShareButton } from "@/components/share-button";
import { localPhone } from "@/lib/constants";
import { deliveryDriver, deliveryState, deliveryText, loadStops, onTrip, stopsKg } from "@/lib/deliveries";
import { lunarShort } from "@/lib/lunar";
import { formatQty } from "@/lib/market";
import { formatMoneyShort, formatVND } from "@/lib/money";
import { getCurrentProfile } from "@/lib/supabase/server";
import { cancelDelivery, deliveryStep } from "../actions";
import { loadDelivery } from "../load";
import { whenText } from "../parts";

function StepButton({ id, step, offer, cls, children }: { id: string; step: string; offer?: string; cls: string; children: React.ReactNode }) {
  return (
    <form action={deliveryStep}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="step" value={step} />
      {offer && <input type="hidden" name="don" value={offer} />}
      <button className={`${cls} w-full`}>{children}</button>
    </form>
  );
}

/** Một chuyến lấy hàng: người chở bấm từng chỗ đã lấy, nơi mua theo dõi và cân khi hàng tới. */
async function DeliveryDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ moi?: string }> }) {
  const { supabase, userId } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const [{ id }, { moi }] = await Promise.all([params, searchParams]);
  const d = await loadDelivery(supabase, id);
  if (!d) redirect("/giao-hang");
  const stops = (await loadStops(supabase, [d.id])).get(d.id) ?? [];
  const mine = d.buyer_id === userId;
  // Chủ ruộng chỉ coi trong đơn bán của mình
  if (!mine && !stops.length) redirect("/cho/cua-toi");
  const who = deliveryDriver(d);
  const st = deliveryState(d);
  const trip = onTrip(d) ? d.trip : null;
  const going = d.state === "cho" || d.state === "dang";
  const picked = stops.filter((s) => s.picked).length;
  const kg = stopsKg(stops);
  const fee = d.trip?.agreed_price ? Number(d.trip.agreed_price) : 0;
  const when = whenText(d.ship_date, d.ship_time);
  const selfDrive = mine && !!who?.phone && !!d.buyer?.phone && localPhone(d.buyer.phone) === who.phone;
  return (
    <div className="flex flex-col gap-4 pt-4">
      <Link href="/giao-hang" className="back"><ArrowLeft aria-hidden className="h-6 w-6" /> {mine ? "Hàng về" : "Hàng được giao"}</Link>
      {moi && mine && <p className="rounded-2xl bg-mint p-4 font-semibold text-brand-dark" role="status"><Check aria-hidden className="inline h-6 w-6" /> Đã xếp xong. App đã báo chủ ruộng.</p>}
      <section className="flex flex-col gap-1 rounded-3xl bg-mint p-4">
        <div className="flex items-start justify-between gap-2">
          <h1 className="text-2xl leading-tight font-extrabold">Đi lấy hàng</h1>
          <span className={`shrink-0 rounded-full px-3 py-1 text-sm font-semibold ${st.cls}`} data-testid="delivery-state">{st.label}</span>
        </div>
        <p className="text-lg font-semibold">{when} ({lunarShort(d.ship_date)})</p>
        <p className="text-lg">{stops.length} chỗ lấy, tổng {formatQty(kg)}</p>
        {d.to_place && <p className="text-lg">Chở về: <b>{d.to_place}</b></p>}
      </section>

      {mine && who && (
        <section className="card flex flex-col gap-3" data-testid="driver">
          <p className="flex items-center gap-3"><Truck aria-hidden className="h-8 w-8 shrink-0 text-brand" /><span><b className="block text-lg leading-tight">{selfDrive ? "Bạn tự chở" : who.name}</b>{!selfDrive && (d.driver_id || trip ? "Thấy chuyến này trên app" : "Chưa dùng app")}</span></p>
          {!selfDrive && who.phone && <PhoneButtons phone={who.phone.replace(/^0/, "84")} who={who.name} />}
          {!selfDrive && going && stops.length > 0 && <ShareButton title="Đi lấy hàng" text={deliveryText(d, stops, when)} path={`/giao-hang/${d.id}`} label="Gửi chỗ lấy cho người chở" className="btn-line w-full" />}
        </section>
      )}
      {!mine && d.buyer && (
        <section className="card flex flex-col gap-3">
          <p>Chở cho <b className="text-lg">{d.buyer.full_name}</b></p>
          {d.buyer.phone && <PhoneButtons phone={d.buyer.phone} who={d.buyer.full_name ?? "nơi mua"} />}
        </section>
      )}
      {trip && (
        <Link href={`/xe-cho/${trip.id}`} className={mine && trip.status === "open" ? "btn-primary" : "btn-soft"}><Truck aria-hidden className="h-6 w-6" /> {trip.status === "open" ? "Coi xe nào đã gọi" : "Mở chuyến xe"}</Link>
      )}
      {mine && fee > 0 && kg > 0 && <p className="rounded-2xl bg-stone-50 p-3" data-testid="freight">Tiền xe {formatMoneyShort(fee)}, chừng <b>{formatVND(Math.round(fee / kg))}</b> một ký.</p>}

      <section className="flex flex-col gap-3" data-testid="stops">
        <h2 className="text-xl font-bold">Chỗ lấy hàng{d.state === "dang" ? `, đã lấy ${picked} trên ${stops.length}` : ""}</h2>
        {stops.map((s) => (
          <article key={s.offer} className={`card flex flex-col gap-3 ${s.picked ? "bg-mint!" : ""}`} data-testid="stop">
            <div>
              <b className="block text-lg leading-tight">{s.label}, {formatQty(s.kg)}</b>
              <span className="block">{[s.name, s.place].filter(Boolean).join(", ")}</span>
              {s.picked && <span className="flex items-center gap-1 font-semibold text-brand-dark"><Check aria-hidden className="h-5 w-5" /> Đã lấy hàng</span>}
            </div>
            {going && !s.picked && (
              <>
                {s.phone && <PhoneButtons phone={s.phone.replace(/^0/, "84")} who={s.name} />}
                {s.lat != null && s.lng != null && <a href={`https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lng}`} target="_blank" rel="noopener noreferrer" className="btn-line"><MapPin aria-hidden className="h-6 w-6" /> Chỉ đường</a>}
                {(!trip || trip.status === "booked") && <StepButton id={d.id} step="lay" offer={s.offer} cls="btn-soft"><Check aria-hidden className="h-6 w-6" /> Lấy hàng rồi</StepButton>}
              </>
            )}
            {going && s.picked && <StepButton id={d.id} step="chua" offer={s.offer} cls="flex min-h-11 items-center justify-center gap-2 text-stone-700 underline"><Undo2 aria-hidden className="h-5 w-5" /> Bấm nhầm, chưa lấy</StepButton>}
            {mine && d.state === "toi" && (s.weighed ? <Link href={`/cho/don/${s.offer}`} className="btn-soft">Mở đơn</Link> : <Link href={`/cho/don/${s.offer}`} className="btn-primary"><Scale aria-hidden className="h-6 w-6" /> Cân, nhận hàng</Link>)}
          </article>
        ))}
      </section>

      {d.state === "dang" && !trip && (
        <>
          <StepButton id={d.id} step="toi" cls="btn-primary"><Check aria-hidden className="h-6 w-6" /> Hàng tới nơi rồi</StepButton>
          {picked < stops.length && <p className="text-stone-600">Chỗ chưa lấy sẽ về lại danh sách chưa có người đi lấy.</p>}
        </>
      )}
      {d.state === "dang" && trip && <p className="text-stone-600">Hàng tới nơi thì bấm xong ở trang chuyến xe, để ghi luôn tiền xe.</p>}
      {d.state === "cho" && !trip && (
        <>
          {mine && <Link href={`/giao-hang/xep?thay=${d.id}`} className="btn-line"><Pencil aria-hidden className="h-6 w-6" /> Đổi người, đổi ngày</Link>}
          <form action={cancelDelivery}>
            <input type="hidden" name="id" value={d.id} />
            <button className="w-full py-3 text-stone-700 underline">{mine ? "Bỏ chuyến này" : "Tôi không chở được, báo lại"}</button>
          </form>
        </>
      )}
    </div>
  );
}

export default function DeliveryPage({ params, searchParams }: PageProps<"/giao-hang/[id]">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <DeliveryDetail params={params} searchParams={searchParams as Promise<{ moi?: string }>} />
      </Suspense>
      <AppNav />
    </>
  );
}
