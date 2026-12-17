import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { formatDateVN, todayVN } from "@/lib/constants";
import { getCurrentProfile } from "@/lib/supabase/server";
import { fmtDays, initial } from "@/lib/xom";
import { leaveGroup } from "../../actions";
import { NotifyGroupForm, TurnForm } from "../../forms";
import { RainNote } from "./rain-note";

type Turn = { user_id: string; work_date: string | null; cong: number | null; note: string | null; p: { full_name: string | null } | null };

// Ghi rõ "Thứ 4" (không viết tắt "Th 4" dễ đọc nhầm thành tháng 4).
const WEEKDAY = ["Chủ nhật", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"];

/** Nhóm vần công: lịch làm ruộng từng nhà theo ngày, mỗi nhà chọn ngày của mình, báo cả nhóm. */
async function GroupContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const [{ data: g }, { data: t }] = await Promise.all([
    supabase.from("swap_groups").select("id, name, created_by, hamlet:hamlets(name)").eq("id", id).maybeSingle(),
    supabase.from("swap_group_members").select("user_id, work_date, cong, note, p:profiles(full_name)").eq("group_id", id),
  ]);
  if (!g) notFound();
  const group = g as unknown as { id: string; name: string; created_by: string; hamlet: { name: string } | null };
  const turns = ((t ?? []) as unknown as Turn[]).sort(
    (a, b) => (a.work_date ?? "9999").localeCompare(b.work_date ?? "9999") || (a.p?.full_name ?? "").localeCompare(b.p?.full_name ?? ""),
  );
  const today = todayVN();
  const nextTurn = turns.find((x) => x.work_date && x.work_date >= today);
  const owner = group.created_by === userId;
  const nameOf = (x: Turn) => (x.user_id === userId ? "nhà mình" : x.p?.full_name ?? "bà con");
  const summary = turns
    .filter((x) => x.work_date && x.work_date >= today)
    .map((x) => `${formatDateVN(x.work_date!)} ruộng ${nameOf(x) === "nhà mình" ? profile?.full_name ?? "mình" : nameOf(x)}`)
    .join("; ");

  return (
    <div className="flex flex-col gap-4 pt-1">
      <div>
        <Link href="/van-cong" className="back text-brand underline">‹ Sổ vần công</Link>
        <h1 className="mt-1 text-3xl leading-tight font-extrabold text-brand">{group.name}</h1>
        <p className="text-stone-600">
          {turns.length} nhà{group.hamlet ? ` · ${group.hamlet.name}` : ""} · cả nhóm làm ruộng từng nhà
        </p>
      </div>
      <div className="flex gap-1.5 overflow-x-auto pb-1" aria-hidden>
        {turns.map((x) => (
          <span key={x.user_id} className="flex w-16 shrink-0 flex-col items-center gap-1">
            <span className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-brand bg-mint font-extrabold text-brand-dark">{initial(x.p?.full_name)}</span>
            <span className="w-full truncate text-center text-sm">{x.user_id === userId ? "Mình" : x.p?.full_name}</span>
          </span>
        ))}
      </div>

      <h2 className="text-lg font-extrabold">Lịch làm (xếp theo ngày ruộng sẵn sàng)</h2>
      <ol className="flex flex-col gap-2" data-testid="group-turns">
        {turns.map((x) => {
          const done = !!x.work_date && x.work_date < today;
          const isNext = x === nextTurn;
          const d = x.work_date ? new Date(x.work_date + "T00:00:00") : null;
          const editable = x.user_id === userId || owner;
          return (
            <li key={x.user_id} className={`rounded-2xl p-3 ${isNext ? "bg-mint" : done ? "bg-stone-50" : "border border-stone-200 bg-white"}`}>
              <div className="flex items-center gap-3">
                <span className="flex w-16 shrink-0 flex-col items-center">
                  <b className="text-xl leading-none">{d ? `${d.getDate()}/${d.getMonth() + 1}` : "?"}</b>
                  <span className="text-sm text-stone-600">{d ? WEEKDAY[d.getDay()] : "chưa chọn"}</span>
                </span>
                <span className="min-w-0 flex-1">
                  <b className="block">Ruộng {nameOf(x)}</b>
                  <span className="text-sm text-stone-600">
                    {[x.cong ? `${fmtDays(x.cong)} công đất` : null, x.note].filter(Boolean).join(" · ") || (x.work_date ? formatDateVN(x.work_date) : "Chưa chọn ngày")}
                  </span>
                </span>
                <span className={`text-sm font-extrabold ${isNext ? "text-brand-dark" : "text-stone-500"}`}>{isNext ? "Kế tiếp" : done ? "Xong" : ""}</span>
              </div>
              {editable && (
                <details className="mt-1">
                  <summary className="cursor-pointer py-1 font-semibold text-brand underline">{x.user_id === userId ? "Chọn ngày ruộng nhà mình" : "Sửa giúp"}</summary>
                  <TurnForm group={group.id} user={x.user_id} date={x.work_date} cong={x.cong} note={x.note} min={todayVN(-30)} />
                </details>
              )}
            </li>
          );
        })}
      </ol>

      {profile?.lat != null && profile.lng != null && (
        <RainNote lat={profile.lat} lng={profile.lng} turns={turns.filter((x) => x.work_date).map((x) => ({ date: x.work_date!, name: nameOf(x) }))} />
      )}
      <p className="text-sm text-stone-600">Làm ruộng nhà nào xong thì ghi vào Sổ vần công: nhà đó nợ mỗi người 1 công một ngày.</p>
      <NotifyGroupForm group={group.id} text={summary ? `Lịch: ${summary}.` : "Cả nhóm vào chọn ngày ruộng nhà mình nhé."} />
      <form action={leaveGroup}>
        <input type="hidden" name="group" value={group.id} />
        <button className="w-full py-2 text-stone-600 underline">{owner ? "Giải tán nhóm" : "Rời nhóm"}</button>
      </form>
    </div>
  );
}

export default function GroupPage({ params }: PageProps<"/van-cong/nhom/[id]">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <GroupContent params={params} />
      </Suspense>
      <AppNav />
    </>
  );
}
