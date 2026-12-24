import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { WeatherTile } from "@/components/weather-card";
import { formatWage } from "@/lib/wage";
import { localPhone, SKILLS, todayVN } from "@/lib/constants";
import { sumCosts } from "@/lib/costs";
import { cropOf, daysBetween } from "@/lib/crops";
import { type FamilyPerson } from "@/lib/family";
import { distanceKm } from "@/lib/geo";
import { formatMoneyShort, plotValue } from "@/lib/money";
import { loadReports, outbreaksFor } from "@/lib/outbreaks";
import { loadBoard } from "@/lib/price-board";
import { planOf, plotProgress, PLOT_COLUMNS, relativeDay, type Plot } from "@/lib/plots";
import { refOf, vnd } from "@/lib/prices";
import { getCurrentProfile } from "@/lib/supabase/server";
import { tickTask } from "../actions";
import { ContributeForm, CostForm } from "../forms";

/** Con cháu xem ruộng nhà: tới đâu, còn mấy ngày thu, sâu bệnh gần nhà, chi phí, giá quanh đây. */
async function HomeFarm({ params }: { params: Promise<{ id: string }> }) {
  const { supabase, userId } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { data: link } = await supabase.from("family_links").select("can_edit").eq("parent_id", id).eq("child_id", userId).maybeSingle();
  if (!link) notFound();
  const { data: p } = await supabase.from("profiles").select("id, full_name, phone, commune, district, lat, lng").eq("id", id).maybeSingle();
  const parent = p as FamilyPerson | null;
  if (!parent) notFound();
  const { data } = await supabase.from("plots").select(PLOT_COLUMNS).eq("owner_id", id).eq("status", "growing").order("harvest_date");
  const plots = (data ?? []) as Plot[];
  const today = todayVN();
  const [{ data: costRows }, reports, board, { data: jobRows }] = await Promise.all([
    plots.length ? supabase.from("plot_costs").select("plot_id, kind, amount").in("plot_id", plots.map((x) => x.id)) : Promise.resolve({ data: [] }),
    loadReports(supabase, [...new Set(plots.map((x) => x.crop))]),
    loadBoard(supabase, parent),
    supabase.from("jobs").select("id, job_type, work_date, commune, lat, lng, wage_amount, wage_unit").eq("status", "open").gte("work_date", today).order("work_date").limit(60),
  ]);
  const costs = (costRows ?? []) as { plot_id: string; kind: string; amount: number }[];
  const priced = plots.filter((x) => plotValue(x) != null);
  const revenue = priced.reduce((s, x) => s + plotValue(x)!, 0);
  const spent = sumCosts(costs.filter((c) => priced.some((x) => x.id === c.plot_id))).cash;
  const spentAll = sumCosts(costs).cash;
  const near = (jobRows ?? [])
    .filter((j) => parent.lat != null && j.lat != null && distanceKm({ lat: parent.lat, lng: parent.lng! }, { lat: j.lat, lng: j.lng! }) <= 10)
    .slice(0, 3);
  const phone = parent.phone ? `tel:+84${localPhone(parent.phone).slice(1)}` : null;
  const name = parent.full_name ?? "ba mẹ";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold text-brand">Ruộng nhà {name}</h1>
          <p className="text-stone-600">{[parent.commune, parent.district].filter(Boolean).join(", ")}, {plots.length} thửa đang trồng</p>
        </div>
        <span className={`shrink-0 rounded-full px-3 py-1 text-sm font-bold ${link.can_edit ? "bg-mint text-brand-dark" : "bg-sky-100 text-sky-900"}`}>{link.can_edit ? "Được sửa" : "Chỉ xem"}</span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <WeatherTile lat={parent.lat} lng={parent.lng} crops={plots.map((x) => x.crop)} sprayDays={[]} />
        <div className="rounded-2xl bg-mint p-3" data-testid="family-money">
          <p className="text-sm text-brand-dark">{priced.length ? "Lời dự kiến mùa này" : "Đã chi mùa này"}</p>
          <p className="text-xl font-extrabold">{priced.length ? formatMoneyShort(revenue - spent) : formatMoneyShort(spentAll)}</p>
          {priced.length > 0 && <p className="text-sm text-stone-600">Thu {formatMoneyShort(revenue)}, chi {formatMoneyShort(spent)}</p>}
        </div>
      </div>

      {plots.length === 0 && <p className="rounded-2xl bg-stone-50 p-4 text-lg">Nhà chưa ghi thửa nào đang trồng.</p>}
      <ul className="flex flex-col gap-3" data-testid="family-plots">
        {plots.map((x) => {
          const crop = cropOf(x);
          const left = daysBetween(today, x.harvest_date);
          const pests = outbreaksFor(x.crop, parent, reports, id);
          const ref = refOf(board, x.crop);
          const tasks = planOf(x).filter((t) => !t.done && daysBetween(today, t.date) <= 14).slice(0, 3);
          return (
            <li key={x.id} className="flex flex-col gap-2 rounded-3xl border border-stone-200 bg-white p-4" data-testid="family-plot">
              <p className="flex items-baseline justify-between gap-2">
                <b className="text-xl"><Ico e={crop.icon} /> {x.name}</b>
                <span className="text-stone-600">{crop.label}</span>
              </p>
              <span className="h-2 overflow-hidden rounded-full bg-stone-200" aria-label={`Đã đi ${plotProgress(x)}% mùa vụ`}>
                <span className="block h-full rounded-full bg-brand" style={{ width: `${plotProgress(x)}%` }} />
              </span>
              <p className="text-lg">
                {left > 0 ? <>Còn <b className="text-brand">{left} ngày</b> thu hoạch</> : <b className="text-red-700">Tới ngày thu hoạch</b>}
              </p>
              {pests.length > 0 && (
                <p className="rounded-xl bg-red-50 p-2 text-red-900" data-testid="family-pest">
                  <b>Gần nhà:</b> {pests[0].count} người báo {pests[0].pest.name.split(" (")[0]}
                </p>
              )}
              {ref && <p className="text-stone-600">Giá {crop.label.toLowerCase()} quanh đây: <b>{vnd(ref.price)} một ký</b></p>}
              {tasks.length > 0 && (
                <ul className="flex flex-col gap-1">
                  {tasks.map((t) => (
                    <li key={t.key} className="flex items-center gap-2 rounded-xl bg-stone-50 p-2">
                      {link.can_edit ? (
                        <form action={tickTask}>
                          <input type="hidden" name="plot" value={x.id} />
                          <input type="hidden" name="key" value={t.key} />
                          <input type="hidden" name="done" value="1" />
                          <button aria-label={`Đã làm: ${t.title}`} className="h-9 w-9 rounded-lg border-2 border-brand bg-white" />
                        </form>
                      ) : (
                        <span aria-hidden><Ico e="📋" /></span>
                      )}
                      <span className="flex-1">{t.title}</span>
                      <span className="text-sm text-stone-600">{relativeDay(t.date)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>

      <div className="flex gap-2">
        {phone && <a href={phone} className="flex min-h-13 flex-1 items-center justify-center rounded-full bg-brand text-lg font-bold text-white"><Ico e="📞" /> Gọi {name}</a>}
      </div>
      <ContributeForm parent={id} />
      {link.can_edit && plots.length > 0 && <CostForm plots={plots.map((x) => ({ id: x.id, name: x.name }))} />}

      {near.length > 0 && (
        <section className="flex flex-col gap-2 rounded-3xl bg-stone-50 p-4" data-testid="jobs-home">
          <h2 className="text-lg font-bold"><Ico e="👷" /> Việc đang cần người gần quê</h2>
          {near.map((j) => (
            <Link key={j.id} href={`/viec/${j.id}`} className="flex justify-between rounded-xl bg-white p-2">
              <span>{SKILLS.find((s) => s.value === j.job_type)?.label ?? "Việc"}, {j.commune}</span>
              <b>{(() => { const w = formatWage(j.wage_amount, j.wage_unit); return w ? `${w.amount} ${w.unit}` : "Thoả thuận"; })()}</b>
            </Link>
          ))}
        </section>
      )}
      <Link href="/nha-minh/dat-hang" className="flex min-h-14 items-center justify-between rounded-2xl border border-stone-200 bg-white px-4 text-lg font-semibold">
        <Ico e="🧺" /> Bán hàng quê cho bạn bè <span aria-hidden>›</span>
      </Link>
      <p className="text-center text-sm text-stone-500">App không giữ tiền: góp tiền, bán hàng đều chuyển khoản giữa người với người.</p>
    </div>
  );
}

export default function HomeFarmPage({ params }: PageProps<"/nha-minh/[id]">) {
  return (
    <div className="flex flex-col gap-4 pt-4">
      <Link href="/nha-minh" className="back"><Ico e="←" /> Con cháu ở xa</Link>
      <Suspense fallback={<Loading />}>
        <HomeFarm params={params} />
      </Suspense>
      <AppNav />
    </div>
  );
}
