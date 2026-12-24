import { ArrowLeft, Wallet } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { AppNav } from "@/components/app-nav";
import { CropThumb } from "@/components/crop-thumb";
import { EntryForm } from "@/components/ledger/entry-form";
import { Loading } from "@/components/loading";
import { TileSheet } from "@/components/tile-sheet";
import { dayMonth, todayVN } from "@/lib/constants";
import { GENERAL, loadFarmLedger, type FarmLine } from "@/lib/farm-ledger";
import { kindsFor } from "@/lib/ledger";
import { marketCropInfo } from "@/lib/market-crops";
import { formatMoneyShort } from "@/lib/money";
import { getCurrentProfile } from "@/lib/supabase/server";
import { deleteEntry } from "../actions";
import { MonthNav, pickMonth, SumCard } from "../parts";

function Lines({ title, list, empty }: { title: string; list: FarmLine[]; empty: string }) {
  return (
    <section className="flex flex-col gap-2" aria-label={title}>
      <h2 className="text-xl font-bold">{title}</h2>
      {list.length === 0 ? (
        <p className="text-stone-600">{empty}</p>
      ) : (
        <ul className="card py-1!">
          {list.map((l) => (
            <li key={l.id} className="flex items-center gap-3 border-b border-stone-200 py-3 last:border-0" data-testid="money-line">
              <span className="min-w-0 flex-1">
                <b className="block leading-tight">{l.label}</b>
                <span className="text-stone-600">{dayMonth(l.date)}</span>
                {l.entryId && (
                  <form action={deleteEntry} className="inline">
                    <input type="hidden" name="id" value={l.entryId} />
                    <button className="ml-3 min-h-11 px-1 text-stone-600 underline" aria-label={`Xoá ${l.label}`}>Xoá</button>
                  </form>
                )}
              </span>
              <b className={`shrink-0 text-lg ${l.dir === "thu" ? "text-brand-dark" : "text-red-700"}`}>
                {l.dir === "thu" ? "+" : "−"} {formatMoneyShort(l.amount)}
              </b>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Thu và chi của riêng một nông sản (hoặc khoản chung) trong tháng. */
async function CropLedger({ params, searchParams }: { params: Promise<{ cay: string }>; searchParams: Promise<{ thang?: string }> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  if (profile?.role !== "farmer") redirect("/thu-chi");
  let key: string;
  try {
    key = decodeURIComponent((await params).cay);
  } catch {
    notFound();
  }
  if (key.length > 60) notFound();
  const month = pickMonth((await searchParams).thang);
  const d = await loadFarmLedger(supabase, userId, month);
  const general = key === GENERAL;
  const info = general ? null : marketCropInfo(key);
  const c = general ? d.general : d.crops.find((x) => x.key === key);
  const label = info?.label ?? "Khoản chung";
  const base = `/thu-chi/${encodeURIComponent(key)}`;
  const today = todayVN();
  return (
    <div className="flex flex-col gap-4 pt-4">
      <Link href={`/thu-chi${month === today.slice(0, 7) ? "" : `?thang=${month}`}`} className="back"><ArrowLeft aria-hidden className="h-6 w-6" /> Sổ thu chi</Link>
      <div className="flex items-center gap-3">
        <span className="flex h-19 w-19 shrink-0 items-center justify-center rounded-3xl bg-mint text-brand-dark">
          {info ? <CropThumb k={key} icon={info.icon} size="h-16 w-16" text="text-4xl" /> : <Wallet aria-hidden className="h-10 w-10" />}
        </span>
        <div className="min-w-0">
          <h1 className="text-3xl leading-tight font-extrabold text-brand">{label}</h1>
          <p className="text-stone-600">{general ? "Các khoản không thuộc cây nào" : c?.plots.join(", ")}</p>
        </div>
      </div>
      <MonthNav month={month} base={base} />
      <SumCard thu={c?.thu ?? 0} chi={c?.chi ?? 0} />
      <TileSheet variant="main" icon="➕" label={general ? "Ghi khoản chung" : `Ghi thu chi cho ${label.toLowerCase()}`} title={general ? "Ghi khoản chung" : `Thu chi của ${label.toLowerCase()}`}>
        <EntryForm kinds={kindsFor("farmer")} today={today} crop={general ? undefined : key} title="Tiền thu hay tiền chi?" />
      </TileSheet>
      <Lines title="Tiền thu" list={(c?.lines ?? []).filter((l) => l.dir === "thu")} empty={general ? "Tháng này chưa có." : "Tháng này chưa bán."} />
      <Lines title="Tiền chi" list={(c?.lines ?? []).filter((l) => l.dir === "chi")} empty="Tháng này chưa chi." />
    </div>
  );
}

export default function CropLedgerPage({ params, searchParams }: PageProps<"/thu-chi/[cay]">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <CropLedger params={params} searchParams={searchParams as Promise<{ thang?: string }>} />
      </Suspense>
      <AppNav />
    </>
  );
}
