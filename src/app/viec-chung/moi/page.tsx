import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { nextStepFor, todayVN } from "@/lib/constants";
import { getCurrentProfile } from "@/lib/supabase/server";
import { TaskForm } from "./task-form";

async function NewTask() {
  const { userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const next = nextStepFor(profile);
  if (next !== "/trang-chu") redirect(next);
  if (!profile!.hamlet_id) {
    return (
      <div className="flex flex-col gap-3 rounded-3xl bg-amber-50 p-4 text-lg" data-testid="need-hamlet">
        <p>Việc chung báo cho bà con trong ấp. Bạn chọn ấp của mình trước nhé.</p>
        <Link href="/ap/chon" className="min-h-13 rounded-full bg-brand px-5 py-3 text-center font-bold text-white">Chọn ấp của tôi</Link>
      </div>
    );
  }
  return <TaskForm minDate={todayVN()} defaultDate={todayVN(2)} />;
}

export default function NewTaskPage() {
  return (
    <div className="flex flex-col gap-4 pt-4">
      <Link href="/viec-chung" className="back"><Ico e="←" /> Việc chung của xóm</Link>
      <div>
        <h1 className="text-2xl font-extrabold text-brand"><Ico e="🤝" /> Rủ bà con làm việc chung</h1>
        <p className="text-stone-600">Nạo vét kênh, đắp bờ bao, bơm nước, sửa cầu, đám tiệc, đám tang cần phụ.</p>
      </div>
      <Suspense fallback={<Loading />}>
        <NewTask />
      </Suspense>
      <AppNav />
    </div>
  );
}
