import { ArrowLeft, MessageCircle, PhoneIncoming, PhoneOutgoing } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { dayMonth, lowerFirst, skillLabel, todayVN, weekdayVN } from "@/lib/constants";
import { CALL_COLUMNS, loadDeals, type CallRow } from "@/lib/deal-load";
import { formatVND } from "@/lib/money";
import { getCurrentProfile } from "@/lib/supabase/server";
import { shiftMonth } from "../thu-chi/parts";
import { CallAgain } from "./call-again";
import { LogFilters } from "./log-filters";

const KINDS = [
  { value: "tat-ca", label: "Tất cả" },
  { value: "chua", label: "Chưa chốt" },
  { value: "chot", label: "Đã chốt" },
  { value: "goi-den", label: "Người ta gọi tôi" },
  { value: "goi-di", label: "Tôi gọi" },
];
const TIMES = [
  { value: "thang-nay", label: "Tháng này" },
  { value: "thang-truoc", label: "Tháng trước" },
  { value: "ba-thang", label: "3 tháng nay" },
];
const vnDay = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(iso));
const hour = (iso: string) => `${Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(iso)))} giờ`;

type Tag = { text: string; cls: string; done: boolean; href?: string };

/** Lịch sử bấm Gọi, Zalo trên app: gọi ai, ai gọi mình, về tin nào, chốt chưa. */
async function Log({ searchParams }: { searchParams: Promise<{ xem?: string; luc?: string }> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const sp = await searchParams;
  const xem = KINDS.some((k) => k.value === sp.xem) ? sp.xem! : "tat-ca";
  const luc = TIMES.some((k) => k.value === sp.luc) ? sp.luc! : "thang-nay";
  const today = todayVN();
  const month = today.slice(0, 7);
  const from = luc === "thang-nay" ? month : shiftMonth(month, luc === "thang-truoc" ? -1 : -2);
  let q = supabase
    .from("contacts")
    .select(CALL_COLUMNS)
    .or(`from_id.eq.${userId},to_id.eq.${userId}`)
    .gte("created_at", `${from}-01T00:00:00+07:00`)
    .order("created_at", { ascending: false })
    .limit(400);
  if (luc === "thang-truoc") q = q.lt("created_at", `${month}-01T00:00:00+07:00`);
  const [{ data }, deals] = await Promise.all([q, loadDeals(supabase, userId)]);

  // Gọi cùng người, cùng tin nhiều lần trong một ngày thì gộp một dòng, giữ lần mới nhất
  const seen = new Map<string, { c: CallRow; n: number }>();
  for (const c of (data ?? []) as unknown as CallRow[]) {
    const k = [vnDay(c.created_at), c.from_id, c.to_id, c.listing_id, c.request_id, c.trip_id, c.job_id, c.product_id].join("|");
    const s = seen.get(k);
    if (s) s.n++;
    else seen.set(k, { c, n: 1 });
  }

  const tagOf = (c: CallRow): Tag | null => {
    const other = c.from_id === userId ? c.to_id : c.from_id;
    if (c.listing_id || c.request_id) {
      const d = deals.find((x) => x.status !== "pending" && (c.listing_id ? x.listing_id === c.listing_id : x.request_id === c.request_id) && (x.buyer_id === other || x.farmer_id === other));
      if (d) return { text: `Đã chốt ${formatVND(d.price_per_kg)}`, cls: "bg-mint text-brand-dark", done: true, href: `/cho/don/${d.id}` };
    }
    if (c.trip_id && (c.outcome === "chot" || (c.trip && c.trip.status !== "open" && c.from_id === userId && c.outcome !== "khong"))) return { text: "Đã nhận chở", cls: "bg-mint text-brand-dark", done: true, href: `/xe-cho/${c.trip_id}` };
    if (c.outcome === "khong") return { text: c.trip_id ? "Không chở" : profile?.role === "buyer" ? "Không mua" : "Không bán", cls: "bg-stone-100 text-stone-700", done: false };
    if (c.outcome === "bo" || c.job_id || !(c.listing_id || c.request_id || c.trip_id)) return null;
    return { text: "Chưa chốt", cls: "bg-amber-100 text-amber-900", done: false };
  };
  const rows = [...seen.values()].map((x) => ({ ...x, tag: tagOf(x.c), out: x.c.from_id === userId })).filter((r) =>
    xem === "chot" ? r.tag?.done : xem === "chua" ? r.tag?.text === "Chưa chốt" : xem === "goi-den" ? !r.out : xem === "goi-di" ? r.out : true,
  );
  const days = [...new Set(rows.map((r) => vnDay(r.c.created_at)))];
  const what = (c: CallRow, out: boolean) => {
    const it = c.listing ?? c.request;
    if (it) return `hỏi ${lowerFirst([it.crop_label, it.variety].filter(Boolean).join(" "))}`;
    if (c.trip) return out ? `nhận chở ${lowerFirst(c.trip.goods)}` : `hỏi chở ${lowerFirst(c.trip.goods)}`;
    if (c.product) return `hỏi ${c.product.name}`;
    if (c.job) return `việc ${skillLabel(c.job.job_type).toLowerCase()}`;
    return null;
  };

  return (
    <div className="flex flex-col gap-4 pt-4">
      <Link href="/ho-so" className="back"><ArrowLeft aria-hidden className="h-6 w-6" /> Tôi</Link>
      <h1 className="text-3xl font-extrabold text-brand">Đã gọi, đã nhắn</h1>
      <LogFilters xem={xem} luc={luc} kinds={KINDS} times={TIMES} />
      {rows.length === 0 && <p className="rounded-2xl bg-stone-50 p-4 text-lg">Không có cuộc gọi nào.</p>}
      {days.map((d) => (
        <section key={d} className="flex flex-col gap-2">
          <h2 className="text-xl font-bold">{d === today ? "Hôm nay" : d === todayVN(-1) ? "Hôm qua" : `${weekdayVN(d)} ${dayMonth(d)}`}</h2>
          <ul className="card py-1!">
            {rows.filter((r) => vnDay(r.c.created_at) === d).map(({ c, n, tag, out }) => {
              const p = out ? c.to : c.from;
              const otherId = out ? c.to_id : c.from_id;
              const name = p?.full_name ?? "Bà con";
              const w = what(c, out);
              const Icon = c.channel === "zalo" ? MessageCircle : out ? PhoneOutgoing : PhoneIncoming;
              const canDeal = !tag?.done && (c.listing_id || c.request_id) && (profile?.role === "buyer") !== (p?.role === "buyer");
              return (
                <li key={c.id} className="flex items-center gap-3 border-b border-stone-200 py-3 last:border-0" data-testid="call-row">
                  <Icon aria-hidden className={`h-7 w-7 shrink-0 ${out ? "text-brand" : "text-amber-900"}`} />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-baseline justify-between gap-2"><b className="text-lg leading-tight">{name}</b> <span className="shrink-0 text-stone-600">{hour(c.created_at)}</span></p>
                    <p className="text-stone-700">{out ? (c.channel === "zalo" ? "Bạn nhắn Zalo" : "Bạn gọi") : c.channel === "zalo" ? "Nhắn Zalo cho bạn" : "Gọi bạn"}{n > 1 ? ` ${n} lần` : ""}{w ? `, ${w}` : ""}</p>
                    {tag && (tag.href ? <Link href={tag.href} className={`tag mt-1 inline-block ${tag.cls}`}>{tag.text}</Link> : <span className={`tag mt-1 inline-block ${tag.cls}`}>{tag.text}</span>)}
                    {canDeal && <Link href={`/cho/chot?${c.listing_id ? `tin=${c.listing_id}` : `can=${c.request_id}`}&voi=${otherId}`} className="block py-2 font-semibold text-brand underline">Chốt rồi, ghi giá</Link>}
                    {out && c.trip_id && c.trip?.status === "open" && !tag?.done && <Link href={`/xe-cho/${c.trip_id}/ghi`} className="block py-2 font-semibold text-brand underline">Nhận chở rồi, ghi giá</Link>}
                  </div>
                  {p?.phone && <CallAgain toId={otherId} phone={p.phone} name={name} listing={c.listing_id} request={c.request_id} trip={out ? c.trip_id : null} job={c.job_id} shop={out && p.role === "dealer" ? { product: c.product_id } : null} />}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <p className="text-stone-600">App ghi lần bấm Gọi hay Zalo trên app, không nghe và không thu âm. Cuộc gọi ngoài app thì không có ở đây.</p>
    </div>
  );
}

export default function CallLogPage({ searchParams }: PageProps<"/cuoc-goi">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <Log searchParams={searchParams as Promise<{ xem?: string; luc?: string }>} />
      </Suspense>
      <AppNav />
    </>
  );
}
