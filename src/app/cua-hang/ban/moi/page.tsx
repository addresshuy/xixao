import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { todayVN } from "@/lib/constants";
import { uniqueCustomers } from "@/lib/shop-sales";
import { loadStock, loadSupplies } from "@/lib/supplies-load";
import { requireDealer } from "../../guard";
import { SaleForm } from "./sale-form";

async function NewSale({ searchParams }: { searchParams: Promise<{ mon?: string }> }) {
  const { supabase, userId } = await requireDealer();
  const { mon } = await searchParams;
  const [products, stock, { data: sales }, { data: calls }] = await Promise.all([
    loadSupplies(supabase, [userId]),
    loadStock(supabase, userId),
    supabase.from("shop_sales").select("buyer_name, buyer_phone").eq("owner_id", userId).not("buyer_name", "is", null).order("created_at", { ascending: false }).limit(500),
    supabase.from("contacts").select("from:profiles!contacts_from_id_fkey(full_name, phone)").eq("to_id", userId).order("created_at", { ascending: false }).limit(50),
  ]);
  if (!products.length)
    return <p className="rounded-2xl bg-stone-50 p-4 text-lg">Cửa hàng chưa có món nào. Bạn <Link href="/cua-hang/bang-hang" className="font-semibold text-brand underline">nhập hàng bằng Excel</Link> trước nhé.</p>;
  const callers = (calls ?? []) as unknown as { from: { full_name: string | null; phone: string | null } | null }[];
  const customers = uniqueCustomers([
    ...callers.slice(0, 5).map((c) => ({ name: c.from?.full_name ?? null, phone: c.from?.phone ?? null })),
    ...(sales ?? []).map((s) => ({ name: s.buyer_name as string, phone: s.buyer_phone as string | null })),
    ...callers.map((c) => ({ name: c.from?.full_name ?? null, phone: c.from?.phone ?? null })),
  ]);
  return <SaleForm products={products.map((p) => ({ id: p.id, name: p.name, pack: p.pack, price: p.price, have: stock.get(p.id)?.qty ?? null }))} customers={customers} today={todayVN()} start={mon ?? null} />;
}

export default function NewSalePage({ searchParams }: PageProps<"/cua-hang/ban/moi">) {
  return (
    <div className="flex flex-col gap-4 pt-4">
      <Link href="/cua-hang/ban" className="back"><Ico e="←" /> Sổ bán hàng</Link>
      <h1 className="text-3xl font-extrabold text-brand">Ghi bán hàng</h1>
      <Suspense fallback={<Loading />}>
        <NewSale searchParams={searchParams as Promise<{ mon?: string }>} />
      </Suspense>
      <AppNav />
    </div>
  );
}
