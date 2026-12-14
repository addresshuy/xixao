import { TileSheet } from "@/components/tile-sheet";
import { deleteEntry } from "@/app/thu-chi/actions";
import { todayVN } from "@/lib/constants";
import { ENTRY_COLUMNS, findKind, kindsFor, totals, type AutoLine, type LedgerEntry } from "@/lib/ledger";
import { formatMoneyShort } from "@/lib/money";
import type { createClient } from "@/lib/supabase/server";
import { EntryForm } from "./entry-form";

type Supabase = Awaited<ReturnType<typeof createClient>>;

const signed = (n: number) => `${n < 0 ? "Lỗ" : "Lời"} ${formatMoneyShort(Math.abs(n))}`;

/**
 * Ô "Thu chi" tháng này cho người làm thuê, đội máy, thương lái: thu − chi = lời / lỗ.
 * `auto`: khoản app tự tính (tiền công việc được chọn, tiền mua hàng trên chợ); còn lại người dùng tự ghi.
 */
export async function Ledger({
  supabase,
  userId,
  role,
  auto,
  autoNote,
  variant = "chip",
}: {
  supabase: Supabase;
  userId: string;
  role: string;
  auto: AutoLine[];
  autoNote?: string;
  variant?: "chip" | "wide";
}) {
  const today = todayVN();
  const month = today.slice(0, 7);
  const { data } = await supabase
    .from("money_entries")
    .select(ENTRY_COLUMNS)
    .eq("owner_id", userId)
    .gte("spent_on", `${month}-01`)
    .order("spent_on", { ascending: false })
    .order("created_at", { ascending: false });
  const entries = (data ?? []) as LedgerEntry[];
  const t = totals(auto, entries);
  const empty = auto.length === 0 && entries.length === 0;
  const m = Number(month.slice(5));

  return (
    <TileSheet
      variant={variant}
      icon={t.loi < 0 ? "📉" : "💰"}
      label={variant === "wide" ? `Thu chi tháng ${m}` : "Thu chi"}
      value={empty ? undefined : signed(t.loi)}
      sub={variant === "wide" ? (empty ? "Chạm để ghi khoản thu, khoản chi" : `Thu ${formatMoneyShort(t.thu)} · Chi ${formatMoneyShort(t.chi)}`) : `tháng ${m}`}
      tone={variant === "wide" ? (t.loi < 0 ? "bg-red-50" : "bg-amber-50") : undefined}
      title={`Thu chi tháng ${m}`}
    >
      <section className="rounded-2xl bg-white p-4 text-lg" data-testid="ledger-sum">
        <p className="flex justify-between"><span>💰 Thu</span><b className="text-green-800">{formatMoneyShort(t.thu)}</b></p>
        <p className="flex justify-between"><span>🧾 Chi</span><b className="text-red-800">− {formatMoneyShort(t.chi)}</b></p>
        <hr className="my-2" />
        <p className="flex justify-between text-2xl">
          <span>{t.loi < 0 ? "Lỗ" : "Lời"}</span>
          <b className={t.loi < 0 ? "text-red-700" : "text-green-800"}>{formatMoneyShort(Math.abs(t.loi))}</b>
        </p>
      </section>

      {auto.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="text-lg font-bold">📲 App tự cộng</h3>
          <ul className="flex flex-col gap-2" data-testid="ledger-auto">
            {auto.map((a, i) => (
              <li key={i} className="flex items-center justify-between gap-2 rounded-2xl bg-white px-4 py-3">
                <span className="min-w-0">
                  <b>{a.label}</b>
                  {a.sub && <span className="block text-sm text-stone-600">{a.sub}</span>}
                </span>
                <b className={`shrink-0 ${a.dir === "thu" ? "text-green-800" : "text-red-800"}`}>
                  {a.amount == null ? "Thoả thuận" : `${a.dir === "thu" ? "+" : "−"} ${formatMoneyShort(a.amount)}`}
                </b>
              </li>
            ))}
          </ul>
          {autoNote && <p className="text-sm text-stone-600">{autoNote}</p>}
        </section>
      )}

      <EntryForm kinds={kindsFor(role)} today={today} />

      {entries.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="text-lg font-bold">✍️ Bạn tự ghi</h3>
          <ul className="flex flex-col gap-2" data-testid="ledger-entries">
            {entries.map((e) => {
              const k = findKind(role, e.dir, e.kind);
              return (
                <li key={e.id} className="flex items-center gap-2 rounded-2xl bg-white px-4 py-2">
                  <span className="min-w-0 flex-1">
                    <b>
                      {k?.icon} {k?.label ?? e.kind}
                    </b>
                    <span className="block text-sm text-stone-600">
                      {e.spent_on.slice(8, 10)}/{e.spent_on.slice(5, 7)}
                      {e.note ? ` · ${e.note}` : ""}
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
            })}
          </ul>
        </section>
      )}
      {empty && <p className="rounded-2xl bg-white p-4">Tháng này chưa có khoản nào. Ghi lại tiền thu, tiền chi để biết mình lời hay lỗ nhé.</p>}
    </TileSheet>
  );
}
