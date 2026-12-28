import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { todayVN } from "@/lib/constants";
import { loadStock, loadSupplies } from "@/lib/supplies-load";
import { requireDealer } from "../guard";
import { SheetImport } from "./sheet-import";

async function Import() {
  const { supabase, userId } = await requireDealer();
  const [current, stock, { data: shop }, { data: papers }] = await Promise.all([
    loadSupplies(supabase, [userId]),
    loadStock(supabase, userId),
    supabase.from("shops").select("licensed_until").eq("owner_id", userId).maybeSingle(),
    supabase.from("shop_papers").select("sheet_id").eq("owner_id", userId).maybeSingle(),
  ]);
  return <SheetImport current={current} stock={stock} licensed={!!shop?.licensed_until && shop.licensed_until >= todayVN()} savedSheet={papers?.sheet_id ?? null} />;
}

/** Nhập hàng, cập nhật nhiều món một lần bằng file Excel, CSV hoặc Google Sheet. */
export default function ImportPage() {
  return (
    <div className="flex flex-col gap-4 pt-4">
      <Link href="/cua-hang" className="back"><Ico e="←" /> Cửa hàng</Link>
      <h1 className="text-3xl font-extrabold text-brand">Nhập hàng bằng Excel</h1>
      <Suspense fallback={<Loading />}>
        <Import />
      </Suspense>
      <AppNav />
    </div>
  );
}
