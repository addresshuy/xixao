import { Ico } from "@/components/ico";
import { Suspense } from "react";
import { Loading } from "@/components/loading";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/supabase/server";
import { ROLES } from "@/lib/constants";
import { chooseRole } from "./actions";

async function ChooseRolePageContent() {
  const { userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");

  return (
    <div className="flex flex-col gap-6 pt-8">
      <h1 className="text-3xl font-bold text-green-800">Bạn là ai?</h1>
      <p className="text-stone-600">Chọn một. Bạn có thể đổi lại sau.</p>
      <form action={chooseRole} className="flex flex-col gap-4">
        {ROLES.map((r) => (
          <button
            key={r.value}
            name="role"
            value={r.value}
            className={`flex items-center gap-4 rounded-2xl border-2 bg-white p-5 text-left shadow-sm active:bg-green-50 ${
              profile?.role === r.value ? "border-green-700" : "border-stone-200"
            }`}
          >
            <span className="text-5xl"><Ico e={r.icon} /></span>
            <span>
              <span className="block text-xl font-bold">{r.title}</span>
              <span className="block text-stone-600">{r.desc}</span>
            </span>
          </button>
        ))}
      </form>
    </div>
  );
}

export default function ChooseRolePage() {
  return (
    <Suspense fallback={<Loading />}>
      <ChooseRolePageContent />
    </Suspense>
  );
}
