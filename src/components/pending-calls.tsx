import type { SupabaseClient } from "@supabase/supabase-js";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { formatDateVN, todayVN } from "@/lib/constants";
import { countTodo, loadUnanswered, type CallRow } from "@/lib/deal-load";
import { formatLoad } from "@/lib/haul";
import { formatQty } from "@/lib/market";
import { AskCall } from "./ask-call";

const vnDay = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(iso));
const verb = (c: CallRow) => (c.channel === "zalo" ? "nhắn Zalo" : "gọi");

/** Các cuộc gọi chưa trả lời "chốt chưa", ghim ở đầu trang cho tới khi trả lời. */
export async function PendingCalls({ supabase, userId, role, limit = 2 }: { supabase: SupabaseClient; userId: string; role: string | null; limit?: number }) {
  const calls = await loadUnanswered(supabase, userId);
  if (!calls.length) return null;
  return (
    <section className="flex flex-col gap-3" aria-label="Cuộc gọi chưa ghi lại" data-testid="pending-calls">
      {calls.slice(0, limit).map((c) => {
        const who = c.to?.full_name ?? "bên kia";
        const day = vnDay(c.created_at);
        const sub = `Bạn ${verb(c)} ${who} ${day === todayVN() ? "hôm nay" : day === todayVN(-1) ? "hôm qua" : formatDateVN(day).toLowerCase()}`;
        if (c.trip_id) {
          if (!c.trip) return null;
          return (
            <AskCall
              key={c.id}
              callId={c.id}
              sub={sub}
              title="Nhận chở chưa?"
              detail={`Chở ${c.trip.goods}${c.trip.quantity_kg ? ` ${formatLoad(c.trip.quantity_kg)}` : ""}, ${formatDateVN(c.trip.trip_date).toLowerCase()}`}
              yes="Nhận rồi, ghi giá"
              yesHref={`/xe-cho/${c.trip_id}/ghi`}
              later="Chưa chốt, gọi lại sau"
              no="Không chở"
            />
          );
        }
        const it = c.listing ?? c.request;
        if (!it) return null;
        return (
          <AskCall
            key={c.id}
            callId={c.id}
            sub={sub}
            title="Chốt giá được chưa?"
            detail={`${[it.crop_label, it.variety].filter(Boolean).join(" ")}, ${formatQty(it.quantity_kg)}`}
            yes="Chốt rồi, ghi giá"
            yesHref={`/cho/chot?${c.listing_id ? `tin=${c.listing_id}` : `can=${c.request_id}`}&voi=${c.to_id}`}
            later="Chưa, còn gọi lại"
            no={role === "buyer" ? "Không mua" : "Không bán"}
          />
        );
      })}
      {calls.length > limit && (
        <Link href="/cuoc-goi" className="btn-line w-full">Còn {calls.length - limit} cuộc gọi chưa ghi lại</Link>
      )}
    </section>
  );
}

/** Nhắc trên Tin xóm: đơn chờ mình bấm xác nhận, đơn tới ngày cân, chuyến chở chủ hàng cần bấm. */
export async function DealTodo({ supabase, userId }: { supabase: SupabaseClient; userId: string }) {
  const [t, due, claims] = await Promise.all([
    countTodo(supabase, userId),
    supabase
      .from("produce_offers")
      .select("id, weigh_state")
      .eq("buyer_id", userId)
      .eq("status", "accepted")
      .lte("pickup_date", todayVN())
      .or("weigh_state.is.null,weigh_state.eq.dang")
      .order("pickup_date")
      .limit(20)
      .then((r) => (r.data ?? []) as { id: string }[]),
    supabase
      .from("haul_bids")
      .select("trip_id, trip:haul_trips!inner(owner_id, status)")
      .eq("trip.owner_id", userId)
      .eq("trip.status", "open")
      .eq("status", "pending")
      .not("claimed_at", "is", null)
      .limit(5)
      .then((r) => (r.data ?? []) as { trip_id: string }[]),
  ]);
  const n = t.offers + t.pays;
  const cls = "flex min-h-14 items-center justify-between gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-lg leading-tight font-bold";
  if (!n && !due.length && !claims.length) return null;
  return (
    <div className="flex flex-col gap-2" data-testid="deal-todo">
      {n > 0 && <Link href="/cho/cua-toi" className={cls}>{n} đơn đang chờ bạn xác nhận <ChevronRight aria-hidden className="h-6 w-6 shrink-0" /></Link>}
      {due.length > 0 && <Link href={due.length === 1 ? `/cho/don/${due[0].id}` : "/cho/cua-toi?tab=dang"} className={cls}>{due.length} đơn tới ngày cân, nhớ ghi số ký <ChevronRight aria-hidden className="h-6 w-6 shrink-0" /></Link>}
      {claims.length > 0 && <Link href={`/xe-cho/${claims[0].trip_id}`} className={cls}>Có xe ghi là đã nhận chở cho bạn, đúng không? <ChevronRight aria-hidden className="h-6 w-6 shrink-0" /></Link>}
    </div>
  );
}
