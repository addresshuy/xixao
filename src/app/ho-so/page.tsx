import { Suspense } from "react";
import { Loading } from "@/components/loading";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/supabase/server";
import { ROLES } from "@/lib/constants";
import { ProfileForm } from "./profile-form";

async function ProfilePageContent() {
  const { userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  if (!profile?.role) redirect("/chon-vai-tro");

  const role = ROLES.find((r) => r.value === profile.role)!;

  return (
    <div className="flex flex-col gap-6 pt-4">
      <div>
        <h1 className="text-3xl font-bold text-green-800">Hồ sơ của bạn</h1>
        <p className="mt-1 text-stone-600">
          {role.icon} {role.title} ·{" "}
          <Link href="/chon-vai-tro" className="text-green-800 underline">
            đổi
          </Link>
        </p>
      </div>
      <ProfileForm profile={profile} />
    </div>
  );
}

export default function ProfilePage() {
  return (
    <Suspense fallback={<Loading />}>
      <ProfilePageContent />
    </Suspense>
  );
}
