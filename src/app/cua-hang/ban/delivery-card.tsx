import { Ico } from "@/components/ico";
import Link from "next/link";
import { PhoneButtons } from "@/components/phone-buttons";
import { TileSheet } from "@/components/tile-sheet";
import { formatDateVN, localPhone } from "@/lib/constants";
import { formatVND } from "@/lib/money";
import { carrierOf, SHIP_STATES, type Sale } from "@/lib/shop-sales";
import { qtyText } from "@/lib/supply-groups";
import { setShipState } from "./actions";
import { ShipForm } from "./ship-form";

function StateButton({ sale, state, label, cls }: { sale: string; state: string; label: string; cls: string }) {
  return (
    <form action={setShipState} className="flex-1">
      <input type="hidden" name="sale" value={sale} />
      <input type="hidden" name="state" value={state} />
      <button className={`w-full ${cls}`}>{label}</button>
    </form>
  );
}

/** Một chuyến giao: chở gì, tới đâu, gọi khách, ai chở, gọi người chở, đã giao chưa. `link`: tên khách bấm được để mở đơn. */
export function DeliveryCard({ s, today, link = false }: { s: Sale; today: string; link?: boolean }) {
  const st = SHIP_STATES[s.ship_state];
  const carrier = s.ship === "thue" ? carrierOf(s) : null;
  const late = s.ship_state !== "xong" && s.ship_on != null && s.ship_on < today;
  const fee = carrier?.trip?.agreed_price ?? s.ship_fee;
  const who = s.buyer_name ?? "Khách";
  // Xe nhận trên app thì hai bên báo xong ở trang chuyến xe, đơn này tự chuyển theo
  const byTrip = carrier?.trip && ["open", "booked"].includes(carrier.trip.status);
  return (
    <section className="card flex flex-col gap-3" data-testid="delivery">
      <div className="flex items-start justify-between gap-2">
        <h2 className="text-xl leading-tight font-bold">{link ? <Link href={`/cua-hang/ban/${s.id}`} className="underline decoration-stone-300 underline-offset-4">{who}</Link> : "Giao hàng"}</h2>
        <span className={`shrink-0 rounded-full px-3 py-1 text-sm font-semibold ${st.cls}`} data-testid="ship-state">{st.label}</span>
      </div>
      {link && <ul>{s.items.map((i) => <li key={i.id}><b>{qtyText(Number(i.qty), i.pack)}</b> {i.name}</li>)}</ul>}
      <p className="text-lg"><Ico e="📍" /> {s.ship_to}</p>
      {s.ship_on && <p className={`text-lg ${late ? "font-semibold text-red-700" : ""}`}><Ico e="📅" /> {formatDateVN(s.ship_on)}{late ? ", đã quá ngày" : ""}</p>}
      <p className="text-lg"><Ico e="💵" /> {fee ? <>Tiền chở <b>{formatVND(fee)}</b>, {s.ship_payer === "khach" ? "khách trả" : "cửa hàng chịu"}</> : "Chưa ghi tiền chở"}</p>
      {link && Number(s.owed) > 0 && <p className="text-lg">Khách còn thiếu <b className="text-red-700">{formatVND(Number(s.owed))}</b></p>}
      {s.buyer_phone && (
        <div className="flex flex-col gap-1.5">
          <p className="font-semibold">{who}, {localPhone(s.buyer_phone)}</p>
          <PhoneButtons phone={s.buyer_phone} who={who} />
        </div>
      )}
      {s.ship === "thue" && (
        <div className="flex flex-col gap-2 rounded-2xl bg-stone-50 p-3" data-testid="carrier">
          {carrier?.name ? (
            <>
              <p className="font-semibold"><Ico e="🚚" /> Người chở: {carrier.name}{carrier.phone ? `, ${localPhone(carrier.phone)}` : ""}</p>
              {carrier.phone && <PhoneButtons phone={carrier.phone} who={carrier.name} />}
            </>
          ) : carrier?.trip ? (
            <p className="font-semibold"><Ico e="🚚" /> {carrier.trip.status === "done" ? "Đã có xe ngoài app" : "Đang tìm xe, chưa có ai nhận"}</p>
          ) : (
            <p className="font-semibold"><Ico e="🚚" /> Chưa có người chở</p>
          )}
          {carrier?.trip && <Link href={`/xe-cho/${carrier.trip.id}`} className="btn-line">Xem chuyến xe</Link>}
          {!carrier && s.ship_state !== "xong" && <Link href={`/xe-cho/dang?don=${s.id}`} className="btn-primary"><Ico e="🔎" /> Đăng tìm xe</Link>}
        </div>
      )}
      {!byTrip && s.ship_state !== "xong" && (
        <div className="flex gap-2">
          {s.ship_state === "cho" && <StateButton sale={s.id} state="dang" label="Đang chở" cls="btn-soft" />}
          <StateButton sale={s.id} state="xong" label="Đã giao" cls="btn-primary" />
        </div>
      )}
      {byTrip && <p className="text-stone-600">Chở xong, bạn bấm xong ở trang chuyến xe, đơn này tự chuyển thành Đã giao.</p>}
      {s.ship_state === "xong" && !carrier?.trip && <StateButton sale={s.id} state="cho" label="Bấm nhầm, chưa giao" cls="min-h-11 text-left font-semibold text-stone-700 underline" />}
      {s.ship_state !== "xong" && (
        <TileSheet variant="button" icon="✏" label={s.ship === "thue" && !carrier ? "Ghi người chở quen, sửa" : "Sửa giao hàng"} title="Giao hàng">
          <ShipForm s={s} today={today} />
        </TileSheet>
      )}
    </section>
  );
}
