import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Loading } from "@/components/loading";
import { getCurrentProfile } from "@/lib/supabase/server";

async function Go() {
  const { userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  redirect(profile?.hamlet_id ? `/ap/${profile.hamlet_id}` : "/ap/chon");
  return null;
}

/** /ap: vào trang ấp của mình, chưa chọn ấp thì hỏi. */
export default function MyHamletPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Go />
    </Suspense>
  );
}
