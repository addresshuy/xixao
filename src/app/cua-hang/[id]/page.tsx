import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { todayVN } from "@/lib/constants";
import { SUPPLY_COLUMNS, type Supply } from "@/lib/supplies";
import { deleteProduct } from "../actions";
import { requireDealer } from "../guard";
import { ProductForm } from "../product-form";

async function EditProduct({ params }: { params: Promise<{ id: string }> }) {
  const { supabase, userId } = await requireDealer();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [{ data }, { data: shop }] = await Promise.all([
    supabase.from("supply_products").select(SUPPLY_COLUMNS).eq("id", id).eq("owner_id", userId).maybeSingle(),
    supabase.from("shops").select("licensed_until").eq("owner_id", userId).maybeSingle(),
  ]);
  if (!data) notFound();
  const p = data as Supply;
  return (
    <>
      <ProductForm p={p} licensed={!!shop?.licensed_until && shop.licensed_until >= todayVN()} />
      <details className="rounded-2xl border border-stone-200 p-4">
        <summary className="cursor-pointer font-semibold text-red-700">Xoá món này</summary>
        <form action={deleteProduct} className="mt-3 flex flex-col gap-2">
          <input type="hidden" name="id" value={p.id} />
          <p>Xoá rồi không lấy lại được. Nếu chỉ tạm hết, bạn chọn Hết hàng.</p>
          <button className="min-h-13 rounded-2xl bg-red-700 px-4 py-3 text-lg font-bold text-white">Xoá {p.name}</button>
        </form>
      </details>
    </>
  );
}

export default function EditProductPage({ params }: PageProps<"/cua-hang/[id]">) {
  return (
    <div className="flex flex-col gap-4 pt-4">
      <Link href="/cua-hang" className="back"><Ico e="←" /> Cửa hàng</Link>
      <h1 className="text-3xl font-extrabold text-brand">Sửa món hàng</h1>
      <Suspense fallback={<Loading />}>
        <EditProduct params={params} />
      </Suspense>
      <AppNav />
    </div>
  );
}
