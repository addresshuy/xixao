import { ArrowLeft, Wallet } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppNav } from "@/components/app-nav";
import { EntryForm } from "@/components/ledger/entry-form";
import { Loading } from "@/components/loading";
import { TileSheet } from "@/components/tile-sheet";
import { addDays, dayMonth, todayVN } from "@/lib/constants";
import { tripTitle } from "@/lib/haul";
import { ENTRY_COLUMNS, findKind, kindsFor, type LedgerEntry } from "@/lib/ledger";
import { doneHref, loadTrips, tripProfit } from "@/lib/lich-cho";
import { formatVND } from "@/lib/money";
import { getCurrentProfile } from "@/lib/supabase/server";
import { deleteEntry } from "../../thu-chi/actions";
import { MonthNav, pickMonth, shiftMonth, SumCard } from "../../thu-chi/parts";
import { markTripPaid } from "../actions";

/** Thu chi chở hàng theo tháng: từng chuyến được bao nhiêu, lời bao nhiêu; chuyến chưa trả tiền không tính vào Thu. */
async function HaulLedger({ searchParams }: { searchParams: Promise<{ thang?: string }> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const month = pickMonth((await searchParams).thang);
  const today = todayVN();
  const last = addDays(`${shiftMonth(month, 1)}-01`, -1);
  const hauler = profile?.role === "hauler";
  const [all, entries, older] = await Promise.all([
    loadTrips(supabase, userId, `${month}-01`, last),
    // Người có vai trò khác thì khoản lặt vặt nằm trong Sổ thu chi của họ
    hauler ? supabase.from("money_entries").select(ENTRY_COLUMNS).eq("owner_id", userId).gte("spent_on", `${month}-01`).lte("spent_on", last).order("spent_on", { ascending: false }).then((r) => (r.data ?? []) as LedgerEntry[]) : Promise.resolve([] as LedgerEntry[]),
    loadTrips(supabase, userId, addDays(`${month}-01`, -180), addDays(`${month}-01`, -1)),
  ]);
  const trips = all.filter((e) => e.state === "done").reverse();
  const owed = trips.filter((e) => !e.paid && e.amount);
  const old = older.filter((e) => e.state === "done" && !e.paid && e.amount).reverse();
  const sum = (d: string) => entries.filter((e) => e.dir === d).reduce((s, e) => s + Number(e.amount), 0);
  const thu = trips.filter((e) => e.paid).reduce((s, e) => s + (e.amount ?? 0), 0) + sum("thu");
  const chi = trips.reduce((s, e) => s + e.fuel + e.helper, 0) + sum("chi");

  const row = (e: (typeof trips)[number]) => (
    <li key={e.key} className="flex flex-col gap-2 border-b border-stone-200 py-3 last:border-0" data-testid="trip-line">
      <Link href={doneHref(e)} className="flex items-start justify-between gap-3">
        <span className="min-w-0"><b className="block text-lg leading-tight">{tripTitle({ goods: e.goods, quantity_kg: e.kg })}</b><span className="text-stone-600">{[e.who, dayMonth(e.date)].filter(Boolean).join(", ")}</span></span>
        <span className="shrink-0 text-right"><b className="block text-lg text-brand-dark">{formatVND(e.amount ?? 0)}</b><span className="text-stone-600">{tripProfit(e) < 0 ? "lỗ" : "lời"} {formatVND(Math.abs(tripProfit(e)))}</span></span>
      </Link>
      {!e.paid && (
        <form action={markTripPaid} className="flex items-center justify-between gap-2">
          <input type="hidden" name="id" value={e.id} />
          <input type="hidden" name="kind" value={e.kind} />
          <span className="tag bg-amber-100 text-amber-900">Chưa trả tiền</span>
          <button className="btn-soft">Đã nhận tiền</button>
        </form>
      )}
    </li>
  );

  return (
    <div className="flex flex-col gap-4 pt-4">
      <Link href={hauler ? "/ho-so" : "/lich-cho"} className="back"><ArrowLeft aria-hidden className="h-6 w-6" /> {hauler ? "Tôi" : "Lịch chở"}</Link>
      <h1 className="text-3xl font-extrabold text-brand">Thu chi chở hàng</h1>
      <MonthNav month={month} base="/lich-cho/thu-chi" />
      <SumCard thu={thu} chi={chi} />
      {owed.length > 0 && (
        <p className="flex items-center gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 font-semibold text-amber-900" data-testid="trips-owed">
          <Wallet aria-hidden className="h-7 w-7 shrink-0" /> Còn {owed.length} chuyến chưa trả {formatVND(owed.reduce((s, e) => s + e.amount!, 0))}, chưa tính vào Thu
        </p>
      )}
      <h2 className="text-xl font-bold">Từng chuyến</h2>
      {trips.length ? <ul className="card py-1!">{trips.map(row)}</ul> : <p className="rounded-2xl bg-stone-50 p-4 text-lg">Tháng này chưa có chuyến nào giao xong.</p>}
      {old.length > 0 && (
        <>
          <h2 className="text-xl font-bold">Lúc trước, chưa trả tiền</h2>
          <ul className="card py-1!">{old.map(row)}</ul>
        </>
      )}
      {hauler && (
        <>
          {entries.length > 0 && (
            <>
              <h2 className="text-xl font-bold">Khoản khác</h2>
              <ul className="card py-1!">
                {entries.map((e) => (
                  <li key={e.id} className="flex items-center justify-between gap-3 border-b border-stone-200 py-2 last:border-0">
                    <span><b>{findKind("hauler", e.dir, e.kind)?.label ?? "Khoản khác"}</b><span className="block text-stone-600">{dayMonth(e.spent_on)}{e.note ? `, ${e.note}` : ""}</span></span>
                    <span className="flex items-center gap-2"><b className={e.dir === "thu" ? "text-brand-dark" : "text-red-700"}>{e.dir === "thu" ? "+" : "−"} {formatVND(Number(e.amount))}</b>
                      <form action={deleteEntry}><input type="hidden" name="id" value={e.id} /><button className="min-h-11 px-2 text-red-700 underline">Xoá</button></form></span>
                  </li>
                ))}
              </ul>
            </>
          )}
          <TileSheet variant="button" icon="➕" label="Ghi một khoản khác" title="Ghi một khoản khác">
            <EntryForm kinds={kindsFor("hauler")} today={today} title="Sửa xe, thay nhớt, phí đường..." startDir="chi" />
          </TileSheet>
        </>
      )}
    </div>
  );
}

export default function HaulLedgerPage({ searchParams }: PageProps<"/lich-cho/thu-chi">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <HaulLedger searchParams={searchParams as Promise<{ thang?: string }>} />
      </Suspense>
      <AppNav />
    </>
  );
}
