import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Loading } from "@/components/loading";

async function Go({ searchParams }: { searchParams: PageProps<"/cho/can-mua">["searchParams"] }): Promise<never> {
  const { loai } = await searchParams;
  redirect(`/cho/thu-mua${typeof loai === "string" ? `?loai=${encodeURIComponent(loai)}` : ""}`);
}

/** Đường dẫn cũ: tin cần mua nay nằm trong Nơi thu mua. */
export default function RequestsPage({ searchParams }: PageProps<"/cho/can-mua">) {
  return (
    <Suspense fallback={<Loading />}>
      <Go searchParams={searchParams} />
    </Suspense>
  );
}
