import { Ico, Txt } from "@/components/ico";
import { AppNav } from "@/components/app-nav";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Loading } from "@/components/loading";
import { PushToggle } from "@/components/push-toggle";
import { getCurrentProfile } from "@/lib/supabase/server";
import { markAllRead, saveNotifySettings } from "./actions";

const ago = (iso: string) => {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (m < 1) return "vừa xong";
  if (m < 60) return `${m} phút trước`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} giờ trước`;
  return `${Math.round(h / 24)} ngày trước`;
};

async function NotificationsContent() {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  if (!profile?.role) redirect("/chon-vai-tro");

  const { data } = await supabase
    .from("notifications")
    .select("id, kind, title, body, read_at, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(50);
  const list = data ?? [];
  const unread = list.filter((n) => !n.read_at).length;

  return (
    <div className="flex flex-col gap-5 pt-4">
      <div>
        <Link href="/trang-chu" className="back"><Ico e="←" /> Tin xóm</Link>
        <h1 className="mt-2 text-3xl font-bold text-green-800">Thông báo</h1>
      </div>

      <PushToggle />

      {profile.role === "worker" && (
        <form action={saveNotifySettings} className="flex flex-col gap-3 rounded-2xl bg-white p-4 border border-stone-200">
          <label className="flex items-center gap-3 text-lg font-semibold">
            <input type="checkbox" name="notify_new_jobs" defaultChecked={profile.notify_new_jobs} className="h-6 w-6 accent-green-700" />
            Báo khi có việc mới đúng việc tôi làm
          </label>
          <label className="flex items-center gap-2">
            <span>Trong vòng</span>
            <select name="notify_radius_km" defaultValue={String(profile.notify_radius_km)} className="input w-28">
              {[3, 5, 10, 15, 20, 30].map((k) => (
                <option key={k} value={k}>
                  {k} cây số
                </option>
              ))}
            </select>
            <span>quanh nhà</span>
          </label>
          <button className="rounded-xl bg-stone-100 px-3 py-3 font-semibold">Lưu cài đặt</button>
        </form>
      )}

      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold">Mới nhất {unread > 0 && <span className="text-red-700">({unread} chưa đọc)</span>}</h2>
        {unread > 0 && (
          <form action={markAllRead}>
            <button className="py-2 text-green-800 underline">Đã đọc hết</button>
          </form>
        )}
      </div>
      {list.length === 0 ? (
        <p className="rounded-2xl bg-white p-6 text-center text-stone-600">Chưa có thông báo nào.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {list.map((n) => (
            <li key={n.id}>
              <a
                href={`/thong-bao/${n.id}`}
                className={`block rounded-2xl p-4 border border-stone-200 ${n.read_at ? "bg-white text-stone-700" : "bg-green-50 ring-2 ring-green-600"}`}
              >
                <p className={`text-lg leading-snug ${n.read_at ? "" : "font-bold"}`}><Txt t={n.title} /></p>
                {n.body && <p className="text-stone-600"><Txt t={n.body} /></p>}
                <p className="mt-1 text-sm text-stone-500">{ago(n.created_at)}</p>
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function NotificationsPage() {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <NotificationsContent />
      </Suspense>
      <AppNav />
    </>
  );
}
