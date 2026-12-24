import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { todayVN } from "@/lib/constants";
import { requireDealer } from "../guard";
import { ProductForm } from "../product-form";

async function AddProduct() {
  const { supabase, userId } = await requireDealer();
  const { data: shop } = await supabase.from("shops").select("licensed_until").eq("owner_id", userId).maybeSingle();
  return <ProductForm p={null} licensed={!!shop?.licensed_until && shop.licensed_until >= todayVN()} />;
}

export default function AddProductPage() {
  return (
    <div className="flex flex-col gap-4 pt-4">
      <Link href="/cua-hang" className="back"><Ico e="←" /> Cửa hàng</Link>
      <h1 className="text-3xl font-extrabold text-brand">Thêm món hàng</h1>
      <Suspense fallback={<Loading />}>
        <AddProduct />
      </Suspense>
      <AppNav />
    </div>
  );
}
