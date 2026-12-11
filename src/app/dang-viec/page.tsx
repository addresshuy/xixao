import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Loading } from "@/components/loading";
import { getCurrentProfile } from "@/lib/supabase/server";
import { todayVN } from "@/lib/constants";
import { JobForm } from "./job-form";

async function NewJobContent() {
  const { userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  if (profile?.role !== "farmer") redirect("/trang-chu");

  return (
    <div className="flex flex-col gap-6 pt-4">
      <div>
        <Link href="/trang-chu" className="text-green-800 underline">← Quay lại</Link>
        <h1 className="mt-2 text-3xl font-bold text-green-800">Đăng việc cần người</h1>
      </div>
      <JobForm defaultCommune={profile.commune ?? ""} defaultLat={profile.lat} defaultLng={profile.lng} today={todayVN()} tomorrow={todayVN(1)} />
    </div>
  );
}

export default function NewJobPage() {
  return (
    <Suspense fallback={<Loading />}>
      <NewJobContent />
    </Suspense>
  );
}
