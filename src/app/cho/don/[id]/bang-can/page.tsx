import { ArrowLeft, Check, Pencil } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { dayMonth, lowerFirst } from "@/lib/constants";
import { bagKg, dealOther, dealTitle, dealTotal, kgExact, kgNum, weighUnit } from "@/lib/deal";
import { loadDeal } from "@/lib/deal-load";
import { formatVND } from "@/lib/money";
import { getCurrentProfile } from "@/lib/supabase/server";
import { loadWeighs } from "@/lib/weigh-load";
import { ActButton, Row } from "../parts";

const clock = (iso: string) => {
  const [d, t] = [new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(iso)), new Intl.DateTimeFormat("en-GB", { hour: "numeric", minute: "2-digit", hourCycle: "h23", timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(iso))];
  const [h, m] = t.split(":");
  return `${dayMonth(d)}, ${Number(h)} giờ ${m}`;
};

/** Bảng cân để hai bên cùng dò: từng nhóm 10 bao, và lịch sử sửa (ai, lúc nào, từ số nào thành số nào). */
async function Sheet({ params }: { params: Promise<{ id: string }> }) {
  const { supabase, userId } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const d = await loadDeal(supabase, (await params).id, userId);
  if (!d || !d.weigh_state) notFound();
  const { list: all, log } = await loadWeighs(supabase, d.id);
  const list = all.filter((w) => !w.removed);
  const o = dealOther(d, userId);
  const unit = weighUnit(d.weigh_mode);
  const bags = list.reduce((s, w) => s + w.bags, 0);
  const touched = new Set(log.map((l) => l.weigh_id));
  const groups = Array.from({ length: Math.ceil(list.length / 10) }, (_, i) => list.slice(i * 10, i * 10 + 10));
  // Bao đã bỏ: hiện dấu "sửa" ở nhóm gần nhất
  const droppedAt = new Set(log.filter((l) => l.action === "bo" && l.label).map((l) => Math.min(groups.length - 1, Math.floor((l.label! - 1) / 10))));
  return (
    <div className="flex flex-col gap-4 pt-4">
      <Link href={`/cho/don/${d.id}`} className="back"><ArrowLeft aria-hidden className="h-6 w-6" /> Đơn {o.buying ? "mua" : "bán"}</Link>
      <h1 className="text-3xl font-extrabold text-brand">Bảng cân {lowerFirst(dealTitle(d))}</h1>
      <p className="text-stone-600">Chạm vào một dòng để xem từng {unit.toLowerCase()}. Dễ dò với sổ tay.</p>
      <div className="card py-1!" data-testid="sheet">
        {groups.map((g, gi) => (
          <details key={gi} className="border-b border-stone-200 last:border-0">
            <summary className="flex min-h-14 cursor-pointer items-center gap-2 font-semibold">
              <span className="flex-1">{unit} {gi * 10 + 1}{g.length > 1 ? ` tới ${gi * 10 + g.length}` : ""}</span>
              {(g.some((w) => touched.has(w.id)) || droppedAt.has(gi)) && <span className="rounded-lg bg-amber-100 px-2 py-0.5 text-sm font-bold text-amber-900">sửa</span>}
              <b className="text-brand-dark">{kgExact(g.reduce((s, w) => s + Number(w.kg), 0))}</b>
            </summary>
            <ul className="grid grid-cols-5 gap-1.5 pb-3">
              {g.map((w, i) => (
                <li key={w.id} className={`flex min-h-14 flex-col items-center justify-center rounded-xl border leading-tight ${touched.has(w.id) ? "border-amber-300 bg-amber-50" : "border-stone-200"}`}>
                  <span className="text-sm text-stone-600">{gi * 10 + i + 1}</span>
                  <b className="text-base">{d.weigh_mode === "bao" ? bagKg(w.kg) : kgNum(w.kg)}</b>
                </li>
              ))}
            </ul>
          </details>
        ))}
      </div>
      <section className="card flex flex-col gap-2">
        <Row k={`Cân được, ${d.weigh_mode === "xe" ? `${list.length} xe` : `${bags} bao`}`} v={kgExact(list.reduce((s, w) => s + Number(w.kg), 0))} />
        {d.weighed_kg != null && d.weigh_state !== "dang" && (
          <>
            {d.weigh_mode !== "xe" && <Row k={d.tare_per ? `${d.tare_per} bao trừ 1 ký` : "Không trừ bao"} v={kgExact(d.deduct_kg ?? 0)} />}
            <Row k="Giá một ký" v={formatVND(d.price_per_kg)} />
            <Row big k="Tiền hàng" v={formatVND(dealTotal(d))} tone="text-brand-dark" />
          </>
        )}
      </section>
      <section className="flex flex-col gap-3" data-testid="weigh-log">
        <h2 className="text-xl font-bold">{log.length ? `Đã sửa ${log.length} lần` : "Chưa sửa lần nào"}</h2>
        {log.length > 0 && (
          <ul className="card py-1!">
            {log.map((l) => (
              <li key={l.id} className="border-b border-stone-200 py-3 last:border-0">
                <p className="flex justify-between gap-2"><b>{unit} {l.label ?? ""}</b> <span className="text-stone-600">{clock(l.at)}</span></p>
                <p className="font-bold text-brand-dark">
                  {l.action === "sua" ? `Từ ${kgExact(l.old_kg!)} thành ${kgExact(l.new_kg!)}` : l.action === "them" ? `Thêm bao bị sót, ${kgExact(l.new_kg!)}` : `Bỏ, đang ghi ${kgExact(l.old_kg!)}`}
                </p>
                <p className="text-stone-600">{l.by?.full_name ?? "Một bên"} {l.action === "sua" ? "sửa" : l.action === "them" ? "thêm" : "bỏ"}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
      {d.weigh_state === "xong" && (
        <section className="flex flex-col gap-3">
          {d.farmer_id && (
            <div className="card">
              <p className="flex items-center gap-2 font-bold"><Check aria-hidden className="h-6 w-6 text-brand" /> Hai bên đã xác nhận số ký</p>
              <p className="text-stone-600">Từ lúc này muốn sửa thì bên kia phải bấm đồng ý.</p>
            </div>
          )}
          <ActButton id={d.id} act="mo-can" cls="btn-soft"><Pencil aria-hidden className="h-6 w-6" /> {d.farmer_id ? "Xin sửa lại" : "Sửa lại bảng cân"}</ActButton>
        </section>
      )}
      {d.weigh_state === "xin_sua" && <p className="rounded-2xl bg-amber-50 p-3 text-amber-950">{d.weigh_confirm_by === userId ? "Bên kia xin sửa lại số cân. Mở đơn để trả lời." : "Đã xin sửa, chờ bên kia đồng ý."}</p>}
    </div>
  );
}

export default function SheetPage({ params }: PageProps<"/cho/don/[id]/bang-can">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <Sheet params={params} />
      </Suspense>
      <AppNav />
    </>
  );
}
