import { Ico } from "@/components/ico";
import { Suspense } from "react";
import { Loading } from "@/components/loading";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/supabase/server";
import { MAIN_ROLES, ROLES, type Role } from "@/lib/constants";
import { chooseRole } from "./actions";

async function ChooseRolePageContent() {
  const { userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");

  const role = (value: Role, small = false) => {
    const r = ROLES.find((x) => x.value === value)!;
    return (
      <button
        key={r.value}
        name="role"
        value={r.value}
        className={`flex items-center gap-4 rounded-2xl border bg-white text-left active:bg-mint ${small ? "p-3" : "p-5"} ${profile?.role === r.value ? "border-brand bg-mint!" : "border-stone-200"}`}
      >
        <span className={`text-brand ${small ? "text-3xl" : "text-5xl"}`}><Ico e={r.icon} /></span>
        <span>
          <span className={`block font-bold ${small ? "text-lg" : "text-xl"}`}>{r.title}</span>
          <span className="block text-stone-600">{r.desc}</span>
        </span>
      </button>
    );
  };

  return (
    <div className="flex flex-col gap-6 pt-8">
      <h1 className="text-3xl font-bold text-green-800">Bạn là ai?</h1>
      <p className="text-stone-600">Chọn một. Bạn có thể đổi lại sau.</p>
      <form action={chooseRole} className="flex flex-col gap-4">
        {MAIN_ROLES.map((v) => role(v))}
        <h2 className="mt-2 text-xl font-bold">Hoặc bạn làm dịch vụ cho nhà nông</h2>
        {ROLES.filter((r) => !MAIN_ROLES.includes(r.value)).map((r) => role(r.value, true))}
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
