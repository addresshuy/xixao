import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { fmtMeasure, salinityTone } from "@/lib/alerts";
import { timeAgo } from "@/lib/feed";
import { getCurrentProfile } from "@/lib/supabase/server";

type Row = { place: string; now_avg: number; prev_avg: number | null; n_now: number; last_at: string };

/** Độ mặn bà con đo được trong 24 giờ qua, theo ấp, so với hôm trước. */
async function Board() {
  const { supabase, userId } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const { data } = await supabase.rpc("salinity_board", { p_km: 20 });
  const rows = (data ?? []) as Row[];
  if (!rows.length)
    return (
      <p className="rounded-2xl bg-stone-50 p-4 text-lg text-stone-700" data-testid="salt-empty">
        Hôm nay chưa ai quanh đây báo độ mặn. Nhà nào có máy đo thì báo giúp bà con nhé.
      </p>
    );
  return (
    <ul className="flex flex-col gap-2" data-testid="salt-board">
      {rows.map((r) => {
        const t = salinityTone(Number(r.now_avg));
        const diff = r.prev_avg == null ? null : Math.round((Number(r.now_avg) - Number(r.prev_avg)) * 10) / 10;
        return (
          <li key={r.place} className={`flex items-center gap-3 rounded-2xl border border-stone-200 bg-white p-3 ${t.text}`} data-testid="salt-row">
            <span className={`h-12 w-2 rounded-full ${t.bar}`} aria-hidden />
            <div className="flex-1">
              <p className="text-lg font-bold">{r.place}</p>
              <p className="text-sm">{t.label}, {r.n_now} lần đo, {timeAgo(r.last_at)}</p>
            </div>
            <div className="text-right">
              <p className="text-2xl font-extrabold">{fmtMeasure(Number(r.now_avg))}</p>
              {diff != null && diff !== 0 && (
                <p className="text-sm font-bold">{diff > 0 ? "▲" : "▼"} {fmtMeasure(Math.abs(diff))} so với hôm qua</p>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export default function SalinityPage() {
  return (
    <div className="flex flex-col gap-4 pt-4">
      <Link href="/bao-nhanh" className="back"><Ico e="←" /> Báo nhanh quanh xóm</Link>
      <h1 className="text-2xl font-extrabold"><Ico e="🌊" /> Độ mặn hôm nay quanh đây</h1>
      <p className="text-stone-700">Số bà con tự đo trong 24 giờ qua, trong khoảng 20 cây số. Trên 2 phần ngàn thì đừng lấy nước tưới lúa.</p>
      <Suspense fallback={<Loading />}>
        <Board />
      </Suspense>
      <Link href="/bao-nhanh/moi?loai=man" className="flex min-h-14 items-center justify-center rounded-2xl bg-sky-700 text-lg font-bold text-white">
        Tôi vừa đo nước
      </Link>
      <AppNav />
    </div>
  );
}
