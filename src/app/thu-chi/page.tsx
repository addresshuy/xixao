import { Ico, Txt } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { TileSheet } from "@/components/tile-sheet";
import { EntryForm } from "@/components/ledger/entry-form";
import { todayVN } from "@/lib/constants";
import { findKind, itemTotals, kindsFor, kindsForItem, type LedgerEntry } from "@/lib/ledger";
import { loadLedger, type LedgerItem } from "@/lib/ledger-load";
import { formatMoneyShort } from "@/lib/money";
import { getCurrentProfile } from "@/lib/supabase/server";
import { deleteEntry } from "./actions";
import { FarmLedgerPage } from "./farm-ledger";
import { MonthNav, pickMonth, SumCard } from "./parts";

const signed = (n: number) => `${n < 0 ? "Lỗ" : "Lời"} ${formatMoneyShort(Math.abs(n))}`;
const ROLE_TITLE: Record<string, string> = { buyer: "Lô hàng", service: "Việc máy", worker: "Việc làm" };

function EntryRow({ e, role }: { e: LedgerEntry; role: string }) {
  const k = findKind(role, e.dir, e.kind) ?? (e.kind === "khac_thu" ? { icon: "🎁", label: "Tiền thưởng, bồi dưỡng" } : null);
  return (
    <li className="flex items-center gap-2 rounded-2xl bg-white px-4 py-2">
      <span className="min-w-0 flex-1">
        <b>
          <Ico e={k?.icon} /> {k?.label ?? e.kind}
        </b>
        <span className="block text-sm text-stone-600">
          {e.spent_on.slice(8, 10)}/{e.spent_on.slice(5, 7)}
          {e.note ? `, ${e.note}` : ""}
        </span>
      </span>
      <b className={`shrink-0 ${e.dir === "thu" ? "text-green-800" : "text-red-800"}`}>
        {e.dir === "thu" ? "+" : "−"} {formatMoneyShort(Number(e.amount))}
      </b>
      <form action={deleteEntry}>
        <input type="hidden" name="id" value={e.id} />
        <button className="px-2 py-2 text-red-700 underline" aria-label={`Xoá ${k?.label ?? ""}`}>
          Xoá
        </button>
      </form>
    </li>
  );
}

function ItemCard({ it, role, groupKey, today }: { it: LedgerItem; role: string; groupKey: string; today: string }) {
  const t = itemTotals(it.base, it.entries);
  const final = it.open; // đã chốt / đã làm: tính lời lỗ
  const value = final
    ? it.base.amount == null && it.entries.length === 0
      ? it.base.note ?? "Thoả thuận"
      : signed(t.loi)
    : it.base.amount != null
      ? `${it.base.dir === "thu" ? "Công" : "Hỏi"} ${formatMoneyShort(it.base.amount)}`
      : "Thoả thuận";
  const tone = !final ? "bg-white" : t.loi < 0 ? "bg-red-50" : "bg-green-50";
  return (
    <li data-testid="ledger-item" data-group={groupKey}>
      <TileSheet variant="wide" icon={role === "buyer" ? "🧺" : role === "service" ? "🚜" : "👷"} label={it.title} value={value} sub={it.sub} tone={tone} title={it.title}>
        <p className="text-stone-600">{it.sub}</p>
        <section className="rounded-2xl bg-white p-4 text-lg" data-testid="item-sum">
          <p className="flex justify-between gap-2">
            <span>
              {it.base.dir === "thu" ? <Ico e="💰" /> : <Ico e="🧾" />} {it.base.label}
            </span>
            <b className={it.base.dir === "thu" ? "text-green-800" : "text-red-800"}>
              {it.base.amount == null ? (it.base.note ?? "Thoả thuận") : `${it.base.dir === "thu" ? "+" : "−"} ${formatMoneyShort(it.base.amount)}`}
            </b>
          </p>
          {it.base.amount == null && it.base.note && it.base.note.length > 12 && <p className="text-sm text-stone-600">{it.base.note}</p>}
          {it.entries.map((e) => (
            <p key={e.id} className="flex justify-between gap-2">
              <span>{findKind(role, e.dir, e.kind)?.label ?? (e.kind === "khac_thu" ? "Tiền thưởng, bồi dưỡng" : e.kind)}</span>
              <b className={e.dir === "thu" ? "text-green-800" : "text-red-800"}>
                {e.dir === "thu" ? "+" : "−"} {formatMoneyShort(Number(e.amount))}
              </b>
            </p>
          ))}
          {final && (
            <>
              <hr className="my-2" />
              <p className="flex justify-between text-2xl">
                <span>{t.loi < 0 ? "Lỗ" : "Lời"}</span>
                <b className={t.loi < 0 ? "text-red-700" : "text-green-800"}>{formatMoneyShort(Math.abs(t.loi))}</b>
              </p>
            </>
          )}
          {!final && <p className="mt-2 text-stone-600">{role === "buyer" ? "Chưa chốt nên chưa tính vào thu chi." : "Chưa làm nên chưa tính vào thu chi."}</p>}
        </section>
        {role === "buyer" && final && <Link href={`/cho/don/${it.id}`} className="btn-soft">Mở đơn này</Link>}
        {final && (
          <>
            <EntryForm
              kinds={kindsForItem(role)}
              today={today}
              refId={it.id}
              title={role === "buyer" ? "+ Ghi bán lại, tiền xe, bốc xếp của lô này" : role === "service" ? "+ Ghi dầu, sửa máy, thợ lái cho việc này" : "+ Ghi tiền xăng, ăn uống cho việc này"}
              startDir={role === "buyer" ? "thu" : "chi"}
            />
            {it.entries.length > 0 && (
              <ul className="flex flex-col gap-2">
                {it.entries.map((e) => (
                  <EntryRow key={e.id} e={e} role={role} />
                ))}
              </ul>
            )}
            {it.baseEntryId && (
              <form action={deleteEntry} className="text-center">
                <input type="hidden" name="id" value={it.baseEntryId} />
                <button className="py-3 text-red-700 underline">Xoá việc máy này</button>
              </form>
            )}
          </>
        )}
      </TileSheet>
    </li>
  );
}

/** Sổ thu chi: tổng tháng, rồi từng lô hàng / việc theo trạng thái, lời lỗ từng cái, và khoản chung. */
async function LedgerContent({ searchParams }: { searchParams: Promise<{ thang?: string }> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const role = profile?.role ?? "worker";
  const today = todayVN();
  const { thang } = await searchParams;
  const month = pickMonth(thang);
  if (role === "dealer") redirect(`/cua-hang/thu-chi?thang=${month}`);
  if (role === "hauler") redirect(`/lich-cho/thu-chi?thang=${month}`);
  if (role === "farmer") return <FarmLedgerPage supabase={supabase} userId={userId} month={month} />;
  const d = await loadLedger(supabase, userId, role, month);
  const t = d.totals;

  return (
    <div className="flex flex-col gap-4 pt-4">
      <div>
        <Link href={role === "buyer" ? "/cho/cua-toi" : "/cua-toi"} className="back">
          <Ico e="←" /> {role === "buyer" ? "Đơn mua" : "Của tôi"}
        </Link>
        <h1 className="mt-2 text-3xl font-extrabold text-brand">Sổ thu chi</h1>
      </div>
      <MonthNav month={month} base="/thu-chi" />
      <SumCard thu={t.thu} chi={t.chi} />

      <TileSheet
        variant="wide"
        icon="➕"
        label={role === "service" ? "Ghi việc máy mới" : "Ghi khoản thu chi"}
        sub={role === "service" ? "Làm máy cho ai, bao nhiêu tiền; hoặc khoản chung" : role === "buyer" ? "Khoản không thuộc lô nào: mua ngoài app, xe..." : "Công ngoài app, xăng, ăn uống, đồ nghề..."}
        tone="bg-mint"
        title={role === "service" ? "Ghi việc máy, khoản chung" : "Ghi khoản thu chi"}
      >
        <EntryForm kinds={kindsFor(role)} today={today} title={role === "service" ? "Việc máy: chọn Tiền thu, rồi Tiền làm máy" : "Chọn thu hay chi, rồi loại khoản"} startDir={role === "service" ? "thu" : "chi"} />
      </TileSheet>

      <h2 className="mt-2 text-2xl font-bold">{ROLE_TITLE[role] ?? "Việc làm"}</h2>
      {d.groups.map((g) => (
        <section key={g.key} className="flex flex-col gap-2" aria-label={g.title}>
          <h3 className="text-xl font-bold">
            <Txt t={g.title} /> ({g.items.length})
          </h3>
          {g.items.length === 0 ? (
            <p className="rounded-2xl bg-stone-50 p-4 text-stone-700">{g.empty}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {g.items.map((it) => (
                <ItemCard key={it.id} it={it} role={role} groupKey={g.key} today={today} />
              ))}
            </ul>
          )}
        </section>
      ))}

      <section className="flex flex-col gap-2" aria-label="Khoản chung">
        <h3 className="text-xl font-bold"><Ico e="📒" /> Khoản chung ({d.general.length})</h3>
        {d.general.length === 0 ? (
          <p className="rounded-2xl bg-stone-50 p-4 text-stone-700">Các khoản không thuộc lô / việc nào (như mua đồ nghề, xăng đi lại) ghi ở ô trên.</p>
        ) : (
          <ul className="flex flex-col gap-2" data-testid="ledger-entries">
            {d.general.map((e) => (
              <EntryRow key={e.id} e={e} role={role} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export default function LedgerPage({ searchParams }: PageProps<"/thu-chi">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <LedgerContent searchParams={searchParams as Promise<{ thang?: string }>} />
      </Suspense>
      <AppNav />
    </>
  );
}
