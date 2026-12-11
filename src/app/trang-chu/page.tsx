import { Suspense } from "react";
import { Loading } from "@/components/loading";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/supabase/server";
import { nextStepFor, ROLES } from "@/lib/constants";
import { signOut } from "./actions";

async function HomeFeedContent() {
  const { userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const next = nextStepFor(profile);
  if (next !== "/trang-chu") redirect(next);

  const role = ROLES.find((r) => r.value === profile!.role)!;

  return (
    <div className="flex flex-1 flex-col gap-6 pt-4">
      <header className="flex items-center justify-between">
        <div>
          <p className="text-stone-600">Xin chào</p>
          <h1 className="text-2xl font-bold">{profile!.full_name}</h1>
        </div>
        <Link href="/ho-so" className="rounded-full bg-white p-3 text-3xl shadow-sm" aria-label="Hồ sơ">
          {role.icon}
        </Link>
      </header>

      {profile!.role === "farmer" ? (
        <section className="flex flex-col gap-3">
          <Link href="/dang-viec" className="btn-primary text-center">
            + Đăng việc cần người
          </Link>
          <Link
            href="/viec-cua-toi"
            className="rounded-2xl bg-white px-5 py-4 text-center text-lg font-semibold shadow-sm"
          >
            📋 Việc tôi đã đăng
          </Link>
        </section>
      ) : (
        <section className="rounded-2xl border-2 border-dashed border-stone-300 bg-white p-6 text-center">
          <p className="text-lg font-semibold">Danh sách việc gần bạn</p>
          <p className="mt-2 text-stone-600">Sắp có trong bản tiếp theo.</p>
        </section>
      )}

      <form action={signOut} className="mt-auto">
        <button className="w-full py-3 text-stone-600 underline">Đăng xuất</button>
      </form>
    </div>
  );
}

export default function HomeFeed() {
  return (
    <Suspense fallback={<Loading />}>
      <HomeFeedContent />
    </Suspense>
  );
}
