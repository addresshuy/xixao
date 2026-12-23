import { MapPin, Phone } from "lucide-react";
import Link from "next/link";
import { Ico } from "@/components/ico";
import { ContactButtons } from "@/components/contact-buttons";
import { AnswerButtons } from "@/components/job-contact";
import { SlotLine } from "@/components/slot-editor";
import { formatDateVN, localPhone, todayVN } from "@/lib/constants";
import { formatDistance, rankByProximity, type Place } from "@/lib/geo";
import type { SlotItem } from "@/lib/gio";
import type { WorkEntry } from "@/lib/lich";
import { formatWage } from "@/lib/wage";
import { deleteOwnJob } from "./actions";
import { CancelButton } from "./cancel-button";

const time = (iso: string) => {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(iso));
  const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(iso)));
  return `${h} giờ, ${formatDateVN(day).toLowerCase()}`;
};

export function StateTag({ e }: { e: WorkEntry }) {
  const [cls, text] =
    e.state === "booked"
      ? ["bg-brand text-white", "Đã hẹn làm"]
      : e.state === "open"
        ? ["bg-amber-100 text-amber-900", "Đã gọi, chưa chốt"]
        : e.state === "full"
          ? ["bg-red-50 text-red-800", "Đã đủ người"]
          : e.state === "past"
            ? ["bg-stone-100 text-stone-700", "Qua ngày, chưa hẹn"]
            : ["bg-stone-100 text-stone-700", "Không làm"];
  return <span className={`self-start rounded-xl px-3 py-1 text-sm font-bold ${cls}`}>{text}</span>;
}

/** Một việc trong lịch: làm gì, cho ai, ở đâu, tiền công; nút gọi, chỉ đường, chốt hẹn. */
export function WorkCard({ e, viewer, showDate = false, slot, busy = [] }: { e: WorkEntry; viewer: Place; showDate?: boolean; slot?: SlotItem; busy?: SlotItem[] }) {
  const [r] = rankByProximity(viewer, [{ lat: e.lat, lng: e.lng, commune: e.place, district: null }]);
  const dist = e.kind === "app" ? formatDistance(r.km, false) : null;
  const wage = formatWage(e.amount, e.unit);
  const place = [e.place, dist && `cách ${dist.toLowerCase()}`].filter(Boolean).join(", ");
  const booked = e.state === "booked";
  return (
    <article className={`card flex flex-col gap-3 ${booked ? "border-green-200! bg-green-50/60!" : ""}`} data-testid="work-card" data-state={e.state}>
      <StateTag e={e} />
      <div className="flex items-center gap-3">
        <span className="flex h-15 w-15 shrink-0 items-center justify-center rounded-2xl bg-mint text-3xl text-brand" aria-hidden>
          <Ico e={e.icon} />
        </span>
        <div className="min-w-0">
          <h3 className="text-lg leading-tight font-bold">{e.kind === "app" ? <Link href={`/viec/${e.id}`}>{e.title}</Link> : e.title}</h3>
          {e.who && <p className="font-semibold text-brand-dark">Làm cho {e.who}</p>}
          {place && <p className="text-stone-600">{place}</p>}
          {showDate && <p className="font-semibold text-amber-900">{formatDateVN(e.date)}</p>}
        </div>
      </div>
      {slot && booked && <SlotLine item={slot} busy={busy} isToday={e.date === todayVN()} />}
      {e.swap ? (
        <p className="text-lg font-bold text-amber-900">Đổi công, giúp lại sau</p>
      ) : (
        <p className="flex flex-wrap items-baseline gap-x-2 text-2xl font-extrabold text-brand-dark">
          {wage ? wage.amount : <span className="text-lg">Tiền công thoả thuận</span>}
          {wage && e.kind === "app" && <span className="text-base font-semibold text-stone-600">{wage.unit}</span>}
        </p>
      )}
      {e.state === "open" && <p>Bạn gọi lúc {time(e.calledAt)}. {e.who ?? "Bên thuê"} đã có số của bạn.</p>}
      {e.kind === "app" && e.toId && e.state === "open" && (
        <>
          <ContactButtons toId={e.toId} phone={e.phone} jobId={e.id} again />
          <AnswerButtons jobId={e.id} />
        </>
      )}
      {booked && (
        <>
          <div className="grid grid-cols-2 gap-2 empty:hidden">
            {e.phone && (
              <a href={`tel:+84${localPhone(e.phone).replace(/^0/, "")}`} className="btn-primary px-2!">
                <Phone aria-hidden className="h-6 w-6" /> Gọi
              </a>
            )}
            {e.lat != null && e.lng != null && (
              <a href={`https://www.google.com/maps/dir/?api=1&destination=${e.lat},${e.lng}`} target="_blank" rel="noopener noreferrer" className="btn-soft px-2!">
                <MapPin aria-hidden className="h-6 w-6" /> Chỉ đường
              </a>
            )}
          </div>
          {e.kind === "app" ? (
            <CancelBooked jobId={e.id} />
          ) : (
            <form action={deleteOwnJob} className="text-center">
              <input type="hidden" name="id" value={e.id} />
              <button className="min-h-11 text-stone-600 underline">Bỏ việc này khỏi lịch</button>
            </form>
          )}
        </>
      )}
    </article>
  );
}

function CancelBooked({ jobId }: { jobId: string }) {
  return (
    <details>
      <summary className="min-h-11 cursor-pointer content-center text-center text-stone-600 underline">Không đi được nữa</summary>
      <p className="mb-2 text-center">App báo cho bên thuê để họ tìm người khác.</p>
      <CancelButton jobId={jobId} />
    </details>
  );
}
