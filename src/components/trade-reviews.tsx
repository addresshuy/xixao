import { Ico } from "@/components/ico";
import { formatDateVN } from "@/lib/constants";
import { starsText, type Reviews } from "@/lib/reviews";

const vnDay = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(iso));

/** Người ta đánh giá bên mua hoặc bên bán: số sao, điều hay được chọn, vài câu mới nhất. `who`: "bà con" hoặc "người mua". */
export function TradeReviews({ r, deals, who }: { r: Reviews; deals: { deals: number; people: number }; who: string }) {
  return (
    <section className="card flex flex-col gap-3" data-testid="trade-reviews">
      <h2 className="text-xl font-bold"><Ico e="⭐" /> {who === "bà con" ? "Bà con đánh giá" : "Người mua đánh giá"}</h2>
      {r.avg != null ? (
        <p className="flex items-baseline gap-2"><b className="text-3xl font-extrabold text-brand">{starsText(r.avg)} sao</b><span className="text-stone-700">{r.n} lượt đánh giá</span></p>
      ) : (
        <p className="text-stone-700">Chưa có ai đánh giá.</p>
      )}
      <p>{deals.deals ? `Đã mua bán xong ${deals.deals} đơn với ${deals.people} ${who} trên app.` : "Chưa mua bán xong đơn nào trên app."}</p>
      {r.tags.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {r.tags.map((t) => <li key={t.label} className={t.good ? "tag" : "rounded-full bg-amber-100 px-2.5 py-0.5 text-sm font-semibold text-amber-900"}>{t.label}: {t.n}</li>)}
        </ul>
      )}
      {r.notes.length > 0 && (
        <ul className="flex flex-col gap-2">
          {r.notes.map((n, i) => <li key={i} className="rounded-2xl bg-stone-50 p-3"><p>“{n.comment}”</p><p className="text-stone-600">{n.name}, {n.stars} sao, {formatDateVN(vnDay(n.on)).toLowerCase()}</p></li>)}
        </ul>
      )}
    </section>
  );
}
