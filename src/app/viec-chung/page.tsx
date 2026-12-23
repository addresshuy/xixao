import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { todayVN } from "@/lib/constants";
import { TaskRow } from "@/components/task-row";
import { loadUpcoming, TASK_COLUMNS, type CommunityTask } from "@/lib/community";
import { getCurrentProfile } from "@/lib/supabase/server";
import { loadHamlet } from "@/lib/xom";

async function Tasks() {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const hamlet = await loadHamlet(supabase, profile?.hamlet_id);
  const today = todayVN();
  const [upcoming, { data: doneRows }] = await Promise.all([
    loadUpcoming(supabase, today, 30),
    supabase.from("community_tasks").select(TASK_COLUMNS).eq("status", "done").order("work_date", { ascending: false }).limit(5),
  ]);
  const all = [...upcoming, ...((doneRows ?? []) as CommunityTask[])];
  const { data: m } = all.length ? await supabase.from("community_task_members").select("task_id").eq("role", "join").in("task_id", all.map((t) => t.id)) : { data: [] };
  const count = (id: string) => (m ?? []).filter((x) => x.task_id === id).length;
  const mineHamlet = upcoming.filter((t) => t.hamlet_id === profile?.hamlet_id);
  const commune = upcoming.filter((t) => t.hamlet_id !== profile?.hamlet_id);
  return (
    <div className="flex flex-col gap-5">
      {!hamlet && (
        <Link href="/ap/chon" className="rounded-2xl bg-amber-50 px-4 py-3 text-lg text-amber-950">
          Bạn chưa chọn ấp. <b className="underline">Chọn ấp</b> để thấy việc chung của bà con trong ấp.
        </Link>
      )}
      <Link href="/viec-chung/moi" className="flex min-h-14 items-center justify-center rounded-full bg-brand text-lg font-bold text-white">
        ＋ Rủ bà con làm việc chung
      </Link>
      <section className="flex flex-col gap-2" data-testid="tasks-hamlet">
        <h2 className="text-xl font-bold">Trong {hamlet?.name ?? "ấp"}</h2>
        {mineHamlet.length === 0 && <p className="text-stone-600">Chưa có việc chung nào sắp tới.</p>}
        {mineHamlet.map((t) => <TaskRow key={t.id} t={t} count={count(t.id)} />)}
      </section>
      {commune.length > 0 && (
        <section className="flex flex-col gap-2" data-testid="tasks-commune">
          <h2 className="text-xl font-bold">Các ấp khác trong xã</h2>
          {commune.map((t) => <TaskRow key={t.id} t={t} count={count(t.id)} />)}
        </section>
      )}
      {(doneRows ?? []).length > 0 && (
        <section className="flex flex-col gap-2 opacity-80">
          <h2 className="text-xl font-bold">Đã làm xong</h2>
          {((doneRows ?? []) as CommunityTask[]).map((t) => <TaskRow key={t.id} t={t} count={count(t.id)} />)}
        </section>
      )}
    </div>
  );
}

export default function TasksPage() {
  return (
    <div className="flex flex-col gap-4 pt-4">
      <h1 className="text-3xl font-extrabold text-brand"><Ico e="🤝" /> Việc chung của xóm</h1>
      <p className="-mt-2 text-stone-600">Nạo vét kênh, đắp bờ bao, bơm nước, sửa cầu, đám tiệc, đám tang: cả xóm cùng ra tay.</p>
      <Suspense fallback={<Loading />}>
        <Tasks />
      </Suspense>
      <AppNav />
    </div>
  );
}
