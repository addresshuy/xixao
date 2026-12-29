import { ArrowLeft, Check, CircleAlert, ClipboardList, Pencil, Scale, Wallet } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { AppNav } from "@/components/app-nav";
import { ContactButtons } from "@/components/contact-buttons";
import { CropThumb } from "@/components/crop-thumb";
import { EntryForm } from "@/components/ledger/entry-form";
import { Ico } from "@/components/ico";
import { Loading } from "@/components/loading";
import { ShareButton } from "@/components/share-button";
import { TileSheet } from "@/components/tile-sheet";
import { dayMonth, formatDateFull, todayVN } from "@/lib/constants";
import { bagKg, dealItem, dealKg, dealOther, dealOwed, dealPaid, dealTitle, dealTotal, kgExact, PAY_METHOD, receiptText, weighUnit, type DealPayment } from "@/lib/deal";
import { loadDeal } from "@/lib/deal-load";
import { kindsForItem } from "@/lib/ledger";
import { lunarShort } from "@/lib/lunar";
import { cropIcon, formatQty, qualityLabel } from "@/lib/market";
import { formatMoneyShort, formatVND } from "@/lib/money";
import { getCurrentProfile } from "@/lib/supabase/server";
import { loadDelivery } from "@/app/giao-hang/load";
import { loadWeighs } from "@/lib/weigh-load";
import { RateForm, type MyRating } from "@/components/rate-form";
import { CostForm, OtherAmount, WrongBag } from "./deal-client";
import { WhoHauls } from "./who-hauls";
import { DueForm } from "./due-form";
import { ActButton, Row, Steps } from "./parts";

const vnDay = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(iso));
const dm = (iso: string) => dayMonth(iso.length > 10 ? vnDay(iso) : iso);

function Photos({ urls, big = false }: { urls: string[]; big?: boolean }) {
  if (!urls.length) return null;
  return (
    <div>
      <div className={big && urls.length === 1 ? "" : "grid grid-cols-3 gap-2"}>
        {urls.map((u, i) => (
          <a key={u} href={u} target="_blank" rel="noopener noreferrer" aria-label={`Xem to ảnh ${i + 1}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={u} alt={`Ảnh trả tiền ${i + 1}`} className={`w-full rounded-2xl border border-stone-200 bg-stone-100 ${big && urls.length === 1 ? "max-h-72 object-contain" : "aspect-square object-cover"}`} />
          </a>
        ))}
      </div>
      {big && <p className="mt-1 text-stone-600">Chạm vào ảnh để xem to.</p>}
    </div>
  );
}

function Step({ done, title, sub, ok, warn, children }: { done: boolean; title: string; sub?: string | null; ok?: string | null; warn?: string | null; children?: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${done ? "bg-brand text-white" : "border-2 border-stone-400"}`} aria-hidden>{done && <Check className="h-5 w-5" />}</span>
      <div className="min-w-0 flex-1">
        <p className="leading-tight font-bold">{title}</p>
        {sub && <p className="text-stone-600">{sub}</p>}
        {ok && <p className="font-semibold text-brand-dark">{ok}</p>}
        {warn && <p className="font-semibold text-amber-900">{warn}</p>}
        {children}
      </div>
    </li>
  );
}

/** Một đơn mua bán từ đầu tới cuối: chuyện cần mình bấm ở trên, rồi tiền, các bước đã qua, phiếu. */
async function DealDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ghi?: string }> }) {
  const { supabase, userId } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const d = await loadDeal(supabase, (await params).id, userId);
  if (!d) notFound();
  const { ghi } = await searchParams;
  const o = dealOther(d, userId);
  const it = dealItem(d);
  const title = dealTitle(d);
  const solo = !d.farmer_id;
  const today = todayVN();
  if (d.status === "pending") redirect(d.listing_id ? `/cho/${d.listing_id}` : `/cho/chao/${d.id}`);

  const [weighs, calls, costs, rated, signed, delivery] = await Promise.all([
    d.weigh_state ? loadWeighs(supabase, d.id) : Promise.resolve({ list: [], log: [] }),
    d.listing_id && o.id
      ? supabase.from("contacts").select("from_id, channel, created_at").eq("listing_id", d.listing_id).or(`and(from_id.eq.${userId},to_id.eq.${o.id}),and(from_id.eq.${o.id},to_id.eq.${userId})`).order("created_at").limit(1).then((r) => r.data ?? [])
      : Promise.resolve([]),
    o.buying ? supabase.from("money_entries").select("kind, amount, dir").eq("owner_id", userId).eq("ref", d.id).then((r) => (r.data ?? []) as { kind: string; amount: number; dir: string }[]) : Promise.resolve([]),
    o.id ? supabase.from("ratings").select("stars, comment, tags").eq("offer_id", d.id).eq("from_id", userId).maybeSingle().then((r) => (r.data as MyRating | null) ?? null) : Promise.resolve(null),
    (async () => {
      const paths = d.payments.flatMap((p) => p.photos);
      if (!paths.length) return new Map<string, string>();
      const { data } = await supabase.storage.from("receipts").createSignedUrls(paths, 3600);
      return new Map((data ?? []).filter((x) => x.signedUrl && x.path).map((x) => [x.path!, x.signedUrl]));
    })(),
    d.delivery_id ? loadDelivery(supabase, d.delivery_id) : Promise.resolve(null),
  ]);
  const urls = (p: DealPayment) => p.photos.map((x) => signed.get(x)).filter((x): x is string => !!x);
  const live = weighs.list.filter((w) => !w.removed);
  const bags = live.reduce((s, w) => s + w.bags, 0);
  const unit = weighUnit(d.weigh_mode);
  const total = dealTotal(d);
  const paid = dealPaid(d);
  const owed = dealOwed(d);
  const kg = dealKg(d);
  const weighed = d.weigh_state === "xong" || d.weigh_state === "xin_sua";
  const done = d.status === "done";
  const off = d.status === "cancelled" || d.status === "declined" || d.status === "withdrawn" || d.status === "expired";
  const wait = d.payments.filter((p) => !p.confirmed_at && !p.rejected_at);
  const toConfirm = o.buying ? [] : wait.filter((p) => !p.deposit || d.confirm_by !== userId);
  const step = done ? (owed > 0 ? 2 : 3) : d.weigh_state === "cho" || d.weigh_state === "xin_sua" ? 1 : d.confirm_by ? 0 : 1;
  const deposit = d.payments.find((p) => p.deposit && !p.rejected_at);
  const word = it.label.toLowerCase();
  const sum = (k: string) => costs.filter((c) => c.kind === k && c.dir === "chi").reduce((s, c) => s + Number(c.amount), 0);
  const askMe = d.confirm_by === userId && d.status === "accepted" && !d.weigh_state;
  // Bên mua kiểm hàng rồi trả giá khác lúc chào: đây là lời trả giá, chưa phải chuyện đã chốt
  const counter = askMe && d.check_state === "dat" && !o.buying;
  const weighMe = d.weigh_confirm_by === userId;

  const payStep = (p: DealPayment) => {
    const u = urls(p);
    return (
      <Step
        key={p.id}
        done={!!p.confirmed_at}
        title={`${p.deposit ? "Cọc" : "Trả"} ${formatVND(Number(p.amount))}, ${PAY_METHOD[p.method]}`}
        sub={`${dm(p.paid_on)}${p.claimed_amount ? `, lúc đầu ghi ${formatVND(Number(p.claimed_amount))}` : ""}`}
        ok={p.confirmed_at ? (solo ? null : p.by_id === d.farmer_id ? "Người bán ghi đã nhận" : "Hai bên đã xác nhận") : null}
        warn={p.rejected_at ? "Người bán báo chưa nhận được" : p.confirmed_at ? null : "Chờ người bán xác nhận"}
      >
        {u.length > 0 && <div className="mt-2"><Photos urls={u} /></div>}
        {p.by_id === userId && (!p.confirmed_at || solo) && <ActButton id={p.id} act="bo-tien" cls="py-1 text-left text-stone-700 underline">Ghi nhầm, bỏ dòng này</ActButton>}
        {p.rejected_at && !o.buying && <ActButton id={p.id} act="nhan-du" cls="btn-soft mt-2">Giờ nhận đủ rồi</ActButton>}
      </Step>
    );
  };

  return (
    <div className="flex flex-col gap-4 pt-4">
      <Link href="/cho/cua-toi" className="back"><ArrowLeft aria-hidden className="h-6 w-6" /> Đơn {o.buying ? "mua" : "bán"}</Link>

      {off && <p className="rounded-2xl bg-stone-100 p-4 text-lg font-bold">Đơn này đã huỷ.</p>}
      {ghi && !askMe && !off && <p className="rounded-2xl bg-mint p-4 font-semibold text-brand-dark" role="status"><Check aria-hidden className="inline h-6 w-6" /> Đã ghi. App đã báo {o.name} bấm xác nhận.</p>}

      {askMe && (
        <section className="flex flex-col gap-2.5 rounded-3xl border border-amber-300 bg-amber-50 p-4" data-testid="confirm-deal">
          <div>
            <p className="font-semibold text-stone-700">{counter ? `${o.name} coi hàng rồi, trả giá này` : `${o.name} ghi là đã chốt với bạn`}</p>
            <h1 className="text-2xl leading-tight font-extrabold text-brand-dark">{counter ? "Bạn có bán không?" : "Đúng như đã nói không?"}</h1>
          </div>
          <Row k={title} v={formatQty(d.quantity_kg)} />
          <Row k="Giá một ký" v={formatVND(d.price_per_kg)} big tone="text-brand-dark" />
          {counter && d.ask_price != null && <Row k="Lúc bạn chào" v={`${formatVND(d.ask_price)}, ${formatQty(d.ask_kg ?? d.quantity_kg)}`} />}
          {counter && d.check_miss.length > 0 && <p>Chưa đạt: <b>{d.check_miss.map(qualityLabel).join(", ")}</b></p>}
          {counter && d.check_note && <p>Bên mua ghi: {d.check_note}</p>}
          <Row k="Ngày tới cân" v={`${dayMonth(d.pickup_date)}, ${lunarShort(d.pickup_date)}`} />
          {d.truck && <Row k="Xe chở" v={d.truck === "buyer" ? (o.buying ? "Bạn có xe tới lấy" : `${o.name} có xe tới lấy`) : o.buying ? "Chủ ruộng chở tới" : "Bạn lo xe chở"} />}
          {deposit && <Row k="Đã đưa cọc" v={formatMoneyShort(Number(deposit.amount))} />}
          <Row k="Khoảng" v={formatMoneyShort(total)} big tone="text-brand-dark" />
          <ActButton id={d.id} act="dung" cls="btn-primary"><Check aria-hidden className="h-6 w-6" /> {counter ? "Đồng ý bán" : "Đúng rồi"}</ActButton>
          <Link href={`/cho/chot?don=${d.id}`} className="btn-soft"><Pencil aria-hidden className="h-6 w-6" /> {counter ? "Đưa giá khác" : "Chưa đúng, sửa lại"}</Link>
          {o.id && <ContactButtons toId={o.id} phone={o.phone} again />}
          <ActButton id={d.id} act="khong" cls="py-2 text-stone-700 underline">{counter ? "Không bán giá này" : "Không có chuyện này"}</ActButton>
        </section>
      )}

      {weighMe && d.weigh_state === "cho" && (
        <section className="flex flex-col gap-2.5 rounded-3xl border border-amber-300 bg-amber-50 p-4" data-testid="confirm-weigh">
          <div>
            <p className="font-semibold text-stone-700">{o.name} đã cân xong {word} {o.buying ? "" : "của bạn"}</p>
            <h1 className="text-2xl leading-tight font-extrabold text-brand-dark">{kgExact(kg)}, đúng không?</h1>
          </div>
          <Row k={d.weigh_mode === "xe" ? "Số xe" : "Số bao"} v={d.weigh_mode === "xe" ? `${live.length} xe` : `${bags} bao`} />
          <Row k="Cân được" v={kgExact(d.weighed_kg!)} />
          {Number(d.deduct_kg) > 0 && <Row k="Trừ bao" v={kgExact(d.deduct_kg!)} />}
          <Row k={`Tiền ${word}`} v={formatVND(total)} big tone="text-brand-dark" />
          <ActButton id={d.id} act="can-dung" cls="btn-primary"><Check aria-hidden className="h-6 w-6" /> Đúng rồi</ActButton>
          <Link href={`/cho/don/${d.id}/bang-can`} className="btn-soft"><ClipboardList aria-hidden className="h-6 w-6" /> Xem từng {unit.toLowerCase()}</Link>
          <WrongBag id={d.id} unit={unit} />
        </section>
      )}
      {weighMe && d.weigh_state === "xin_sua" && (
        <section className="flex flex-col gap-2.5 rounded-3xl border border-amber-300 bg-amber-50 p-4" data-testid="ask-reopen">
          <p className="text-2xl leading-tight font-extrabold text-brand-dark">{o.name} xin sửa lại số cân</p>
          <p>Đồng ý thì bảng cân mở lại. Sửa xong bạn phải xác nhận lần nữa.</p>
          <ActButton id={d.id} act="can-dung" cls="btn-primary"><Check aria-hidden className="h-6 w-6" /> Đồng ý cho sửa</ActButton>
          <ActButton id={d.id} act="can-sai" cls="btn-line">Không, giữ số cũ</ActButton>
        </section>
      )}
      {toConfirm.map((p) => (
        <section key={p.id} className="flex flex-col gap-2.5 rounded-3xl border border-amber-300 bg-amber-50 p-4" data-testid="confirm-pay">
          <div>
            <p className="font-semibold text-stone-700">{o.name} ghi là đã {p.deposit ? "đưa cọc" : p.method === "chuyen_khoan" ? "chuyển khoản" : `trả tiền ${word}`}</p>
            <h1 className="text-2xl leading-tight font-extrabold text-brand-dark">Bạn nhận {formatVND(Number(p.amount))} chưa?</h1>
          </div>
          <Photos urls={urls(p)} big />
          <Row k="Trả cách nào" v={p.method === "tien_mat" ? "Tiền mặt" : "Chuyển khoản"} />
          <Row k="Ngày trả" v={`${dm(p.paid_on)}, ${lunarShort(p.paid_on)}`} />
          {done && (
            <div className="flex flex-col gap-1 rounded-2xl bg-white p-3">
              <Row k="Còn thiếu lúc đầu" v={formatVND(owed)} />
              <Row k="Nhận lần này" v={formatVND(Number(p.amount))} />
              <Row k="Sau đó còn thiếu" v={formatVND(Math.max(0, owed - Number(p.amount)))} tone="text-red-700" />
            </div>
          )}
          <ActButton id={p.id} act="nhan-du" cls="btn-primary"><Check aria-hidden className="h-6 w-6" /> Nhận đủ rồi</ActButton>
          <OtherAmount id={p.id} />
          <ActButton id={p.id} act="chua-nhan" cls="btn-line text-stone-700!">Chưa nhận được</ActButton>
          {p.method === "chuyen_khoan" && <p className="rounded-2xl bg-amber-100 p-3 text-amber-950">{p.photos.length ? "Ảnh có thể bị sửa. " : ""}Mở app ngân hàng coi tiền vô chưa rồi hãy bấm.</p>}
        </section>
      ))}

      <div className="flex items-center gap-3">
        <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-mint text-4xl" aria-hidden><CropThumb k={it.crop === "khac" ? it.label : it.crop} icon={cropIcon(it.crop)} size="h-14 w-14" text="text-4xl" /></span>
        <div className="min-w-0">
          <h2 className="text-2xl leading-tight font-extrabold text-brand">{title}</h2>
          <p className="text-stone-600">{o.buying ? "Mua của" : "Bán cho"} {o.name}{solo ? ", ghi ngoài app" : ""}{bags && d.weigh_mode !== "xe" ? `, ${bags} bao` : ""}</p>
        </div>
      </div>
      {!off && <Steps at={step} />}

      <section className="card flex flex-col gap-2" data-testid="deal-money">
        {!weighed && !done && (
          <>
            <Row k="Giá chốt" v={`${formatVND(d.price_per_kg)} một ký`} />
            <Row k="Số lượng hẹn" v={formatQty(d.quantity_kg)} />
            <Row k="Ngày tới cân" v={`${formatDateFull(d.pickup_date)}, ${lunarShort(d.pickup_date)}`} />
          </>
        )}
        {(weighed || done) && (
          <>
            <Row k={d.weighed_kg != null ? "Số ký tính tiền" : "Số ký (theo số hẹn)"} v={kgExact(kg)} />
            <Row k="Giá một ký" v={formatVND(d.price_per_kg)} />
          </>
        )}
        <Row k={d.final_amount != null || done ? `Tiền ${word}` : "Khoảng"} v={formatVND(total)} />
        {(paid > 0 || done) && d.track_pay && <Row k={o.buying ? "Đã trả" : "Đã nhận"} v={formatVND(paid)} tone="text-brand-dark" />}
        {done && d.track_pay && (owed > 0 ? <Row k={o.buying ? "Còn phải trả" : "Còn thiếu"} v={formatVND(owed)} big tone="text-red-700" /> : <Row k="Trả tiền" v="Đủ rồi" big tone="text-brand-dark" />)}
        {done && owed > 0 && d.track_pay && d.pay_due && (
          <p className={`font-semibold ${d.pay_due < today ? "text-red-700" : "text-amber-900"}`}>Hẹn trả đủ {formatDateFull(d.pay_due).toLowerCase()}, {lunarShort(d.pay_due)}{d.pay_due < today ? `, trễ ${Math.round((Date.parse(today) - Date.parse(d.pay_due)) / 86_400_000)} ngày` : ""}</p>
        )}
        {d.terms && <p className="rounded-2xl bg-stone-50 p-3 whitespace-pre-line">{d.terms}</p>}
      </section>
      {d.check_state === "dat" && !counter && (
        <section className="card flex flex-col gap-1" data-testid="deal-check">
          <h2 className="text-lg font-bold"><Ico e="✅" /> Đã kiểm hàng</h2>
          <p>{d.check_miss.length ? `Chưa đạt: ${d.check_miss.map(qualityLabel).join(", ")}` : "Đạt các yêu cầu bên mua ghi."}</p>
          {d.check_note && <p>Bên mua ghi: {d.check_note}</p>}
          {d.ask_price != null && d.ask_price !== d.price_per_kg && <p className="text-stone-700">Lúc chào {formatVND(d.ask_price)}, chốt {formatVND(d.price_per_kg)} một ký.</p>}
        </section>
      )}

      {d.confirm_by && !askMe && !off && <p className="rounded-2xl bg-amber-50 p-3 text-amber-950" data-testid="wait-other">Chờ {o.name} {d.check_state === "dat" && o.buying ? "đồng ý giá này." : "bấm “Đúng rồi”. Bạn vẫn cân được."}</p>}
      {d.weigh_state === "cho" && !weighMe && <p className="rounded-2xl bg-amber-50 p-3 text-amber-950">Đã gửi bảng cân {kgExact(kg)}. Chờ {o.name} xác nhận.</p>}
      {d.weigh_state === "xin_sua" && !weighMe && <p className="rounded-2xl bg-amber-50 p-3 text-amber-950">Đã xin sửa số cân. Chờ {o.name} đồng ý.</p>}
      {d.weigh_state === "dang" && d.weigh_note && <p className="flex gap-2 rounded-2xl bg-red-50 p-3 font-semibold text-red-800"><CircleAlert aria-hidden className="h-6 w-6 shrink-0" /> {d.weigh_note}</p>}

      {!done && !off && !askMe && (
        <>
          {(!d.weigh_state || d.weigh_state === "dang") && <Link href={`/cho/don/${d.id}/can`} className="btn-primary" data-testid="start-weigh"><Scale aria-hidden className="h-6 w-6" /> {d.weigh_state === "dang" ? "Cân tiếp" : "Bắt đầu cân"}</Link>}
          {d.weigh_state === "cho" && !weighMe && <ActButton id={d.id} act="mo-can" cls="btn-soft"><Pencil aria-hidden className="h-6 w-6" /> Sửa lại bảng cân</ActButton>}
        </>
      )}
      {!done && !off && !askMe && <WhoHauls d={d} buying={o.buying} name={o.name} delivery={delivery} />}
      {!off && !done && !askMe && delivery && !o.buying && <p className="-mb-2 font-semibold">Gọi {o.name}</p>}
      {!off && !askMe && o.phone && (o.id ? <ContactButtons toId={o.id} phone={o.phone} /> : <a href={`tel:${o.phone}`} className="btn-soft"><Ico e="📞" /> Gọi {o.name}</a>)}
      {!off && (done ? owed > 0 || !d.track_pay : !askMe) && (
        <Link href={`/cho/don/${d.id}/tra`} className={done && owed > 0 ? "btn-primary" : "btn-soft"} data-testid="pay-link"><Wallet aria-hidden className="h-6 w-6" /> {o.buying ? "Ghi tiền đã trả" : "Ghi đã nhận tiền"}</Link>
      )}
      {done && owed > 0 && d.track_pay && <DueForm id={d.id} due={d.pay_due} today={today} />}

      {!off && (
        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-bold">Từ đầu tới giờ</h2>
          <ol className="card flex flex-col gap-4" data-testid="timeline">
            {calls.map((c) => (
              <Step key={c.created_at} done title={c.from_id === userId ? `Bạn ${c.channel === "zalo" ? "nhắn Zalo cho" : "gọi"} ${o.name}` : `${o.name} ${c.channel === "zalo" ? "nhắn Zalo cho bạn" : "gọi bạn"}`} sub={dm(c.created_at)} />
            ))}
            <Step done={!d.confirm_by} title={`Chốt giá ${formatVND(d.price_per_kg)} một ký`} sub={dm(d.decided_at ?? d.created_at)} ok={d.confirm_by || solo ? null : "Hai bên đã xác nhận"} warn={d.confirm_by ? "Chờ xác nhận" : null} />
            {d.payments.filter((p) => p.deposit).map(payStep)}
            {(d.weigh_state || done) && (
              <Step
                done={weighed || done}
                title={d.weigh_state ? `Cân ${d.weigh_mode === "xe" ? `${live.length} xe` : `${bags} bao`}, ${kgExact(weighed || d.weigh_state === "cho" ? kg : live.reduce((s, w) => s + Number(w.kg), 0))}` : "Giao xong, không cân trên app"}
                sub={d.done_at ? dm(d.done_at) : null}
                ok={weighed ? `${solo ? "" : "Hai bên đã xác nhận"}${weighs.log.length ? `${solo ? "Có" : ", có"} sửa ${weighs.log.length} lần` : ""}` || null : null}
                warn={d.weigh_state === "cho" ? "Chờ xác nhận" : d.weigh_state === "dang" ? "Đang cân" : null}
              />
            )}
            {d.payments.filter((p) => !p.deposit).map(payStep)}
            {owed > 0 && d.track_pay && <Step done={false} title={done ? `Trả phần còn thiếu ${formatVND(owed)}` : "Trả tiền"} sub="Chưa trả" />}
          </ol>
          {d.payments.some((p) => p.photos.length) && <p className="text-stone-600">Ảnh chỉ hai bên trong đơn xem được.</p>}
        </section>
      )}

      {d.weigh_state && live.length > 0 && <Link href={`/cho/don/${d.id}/bang-can`} className="btn-soft"><ClipboardList aria-hidden className="h-6 w-6" /> Xem bảng cân</Link>}
      {done && <ShareButton title={`Phiếu mua bán ${title}`} text={receiptText(d, userId)} path={`/cho/don/${d.id}`} label="Gửi phiếu qua Zalo" className="btn-soft w-full" />}

      {done && o.buying && (
        <>
          <CostForm key={`${sum("xe_cho")}-${sum("boc_xep")}`} id={d.id} total={total} kg={kg} xe={sum("xe_cho")} boc={sum("boc_xep")} />
          <section className="card flex flex-col gap-2" data-testid="in-ledger">
            <h2 className="flex items-center gap-2 text-xl font-bold"><Wallet aria-hidden className="h-7 w-7 text-brand" /> Đã ghi vào sổ</h2>
            <p>Sổ của bạn: chi {formatVND(total + costs.filter((c) => c.dir === "chi").reduce((s, c) => s + Number(c.amount), 0))}{costs.length ? ", có cả tiền xe và bốc xếp" : ""}.</p>
            {!solo && <p>Sổ {o.name}: thu {formatVND(total)}.</p>}
            <TileSheet variant="button" icon="➕" label="Ghi giá bán ra" title="Ghi giá bán ra">
              <EntryForm kinds={kindsForItem("buyer")} today={today} refId={d.id} title="Bán lại lô này được bao nhiêu?" startDir="thu" />
            </TileSheet>
          </section>
        </>
      )}
      {done && !o.buying && <p className="rounded-2xl bg-mint p-3 text-brand-dark">Đã ghi vào sổ thu chi của bạn: thu {formatVND(total)}. <Link href="/thu-chi" className="font-semibold underline">Xem sổ</Link></p>}

      {done && o.id && <RateForm key={rated?.stars ?? 0} offerId={d.id} toId={o.id} name={o.name} about={o.buying ? "ban" : "mua"} mine={rated} />}

      {!done && !off && !askMe && (
        <div className="flex flex-col gap-1 text-center">
          {!d.weigh_state && (
            <>
              <Link href={`/cho/chot?don=${d.id}`} className="btn-line mb-1"><Pencil aria-hidden className="h-6 w-6" /> Dời ngày, sửa giá</Link>
              {!d.confirm_by && <ActButton id={d.id} act="giao-xong" cls="btn-line">Giao xong, không cân trên app</ActButton>}
            </>
          )}
          {(solo || (!d.weigh_state && paid === 0)) && <ActButton id={d.id} act="huy" cls="py-3 text-stone-600 underline">Huỷ đơn</ActButton>}
        </div>
      )}
      {!done && !off && d.weigh_state === "dang" && live.length > 0 && <p className="text-stone-600">Lần cân đầu {bagKg(live[0].kg)} ký, bên kia mở đơn là thấy cùng số ký.</p>}
      {(d.listing_id || d.request_id) && <Link href={d.listing_id ? `/cho/${d.listing_id}` : `/cho/can-mua/${d.request_id}`} className="self-center py-2 text-brand underline">Xem tin gốc</Link>}
    </div>
  );
}

export default function DealPage({ params, searchParams }: PageProps<"/cho/don/[id]">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <DealDetail params={params} searchParams={searchParams as Promise<{ ghi?: string }>} />
      </Suspense>
      <AppNav />
    </>
  );
}
