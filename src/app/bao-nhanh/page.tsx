import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertCard } from "@/components/alert-card";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { ALERT_HOURS, ALERT_NEAR_KM, ALERT_WIDE_KM, loadAlerts, type Alert } from "@/lib/alerts";
import { nextStepFor } from "@/lib/constants";
import { getCurrentProfile } from "@/lib/supabase/server";

/** Tin báo nhanh quanh đây: tin chờ xác nhận trong 5 km, tin đã xác nhận trong 10 km. */
async function AlertList() {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const next = nextStepFor(profile);
  if (next !== "/trang-chu") redirect(next);
  const list = await loadAlerts(supabase, profile!);
  const ids = [...new Set(list.map((a) => a.author_id))];
  const { data: people } = ids.length ? await supabase.from("profiles").select("id, full_name").in("id", ids) : { data: [] };
  const nameOf = (a: Alert) => (a.author_id === userId ? "Bạn" : (people ?? []).find((p) => p.id === a.author_id)?.full_name ?? "Bà con");
  return (
    <div className="flex flex-col gap-3">
      <Link href="/bao-nhanh/moi" className="flex min-h-16 items-center justify-center gap-2 rounded-2xl bg-red-700 px-3 text-lg font-bold text-white">
        <Ico e="📣" /> Báo nhanh cho bà con
      </Link>
      <Link href="/bao-nhanh/do-man" className="flex min-h-12 items-center justify-between rounded-2xl bg-sky-50 px-4 font-semibold text-sky-900">
        <Ico e="🌊" /> Độ mặn hôm nay quanh đây <span aria-hidden>›</span>
      </Link>
      {list.length === 0 ? (
        <p className="rounded-2xl bg-stone-50 p-4 text-lg text-stone-700">Quanh đây đang yên. Có chuyện gì thì báo cho bà con biết nhé.</p>
      ) : (
        <ul className="flex flex-col gap-3" data-testid="alert-list">
          {list.map((a) => (
            <li key={a.id}>
              <AlertCard a={a} author={nameOf(a)} />
            </li>
          ))}
        </ul>
      )}
      <p className="rounded-2xl bg-stone-50 p-3 text-sm text-stone-600">
        Tin mới hiện cho bà con trong {ALERT_NEAR_KM} cây số. Đủ 3 nhà xác nhận thì app báo cho cả vùng {ALERT_WIDE_KM} cây số. Tin tự hết sau {ALERT_HOURS / 24} ngày, tin mực nước hết sau 1 ngày.
      </p>
    </div>
  );
}

export default function AlertsPage() {
  return (
    <div className="flex flex-col gap-4 pt-4">
      <div>
        <Link href="/trang-chu" className="back"><Ico e="←" /> Tin xóm</Link>
        <h1 className="mt-2 text-3xl font-extrabold text-brand">Báo nhanh quanh xóm</h1>
      </div>
      <Suspense fallback={<Loading />}>
        <AlertList />
      </Suspense>
      <AppNav />
    </div>
  );
}
