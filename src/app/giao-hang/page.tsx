import { ChevronRight, Truck } from "lucide-react";
import Form from "next/form";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { MyHauls } from "@/components/my-hauls";
import { nextStepFor } from "@/lib/constants";
import type { Deal } from "@/lib/deal";
import { getCurrentProfile } from "@/lib/supabase/server";
import { loadIncoming } from "./load";
import { DealLine, DeliveryCard } from "./parts";

function DealList({ title, sub, deals, me, testid }: { title: string; sub: string; deals: Deal[]; me: string; testid: string }) {
  if (!deals.length) return null;
  return (
    <section className="flex flex-col gap-2" data-testid={testid}>
      <h2 className="text-xl font-bold">{title}</h2>
      <p className="text-stone-600">{sub}</p>
      <ul className="card py-1!">
        {deals.map((d) => (
          <li key={d.id} className="border-b border-stone-200 last:border-0">
            <Link href={`/cho/don/${d.id}`} className="flex items-center gap-3 py-3"><DealLine d={d} me={me} /><ChevronRight aria-hidden className="h-6 w-6 shrink-0 text-stone-500" /></Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Hàng về: đơn nào chưa có người chở, chuyến nào đang chạy, chủ ruộng nào tự chở tới. Người chở thì thấy chuyến mình được giao. */
async function Incoming() {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const next = nextStepFor(profile);
  if (next !== "/trang-chu") redirect(next);
  if (profile!.role !== "buyer")
    return (
      <div className="flex flex-col gap-4 pt-2">
        <h1 className="text-3xl font-extrabold text-brand">Hàng bạn được giao chở</h1>
        <MyHauls title={null} empty="Chưa có chuyến nào. Khi nơi mua giao cho bạn đi lấy hàng, app báo bạn ngay." />
      </div>
    );
  const x = await loadIncoming(supabase, userId);
  const none = !x.todo.length && !x.trips.length && !x.byFarmer.length && !x.arrived.length;
  return (
    <div className="flex flex-col gap-5 pt-2">
      <h1 className="text-3xl font-extrabold text-brand">Hàng về</h1>
      <MyHauls />
      {none && <p className="rounded-2xl bg-stone-50 p-4 text-lg text-stone-700">Chưa có hàng nào sắp về. Chốt giá với chủ ruộng xong thì đơn hiện ở đây để bạn xếp người đi lấy.</p>}
      {x.todo.length > 0 && (
        <section className="flex flex-col gap-2 rounded-3xl border border-amber-300 bg-amber-50 p-4" data-testid="need-driver">
          <h2 className="text-xl font-bold">Chưa có người đi lấy ({x.todo.length})</h2>
          {x.todo.length > 1 && <p>Đánh dấu các đơn đi chung một chuyến.</p>}
          <Form action="/giao-hang/xep" className="flex flex-col gap-3">
            {x.todo.map((d) => (
              <label key={d.id} className="flex cursor-pointer items-center gap-3 rounded-2xl bg-white p-3">
                <input type="checkbox" name="don" value={d.id} defaultChecked={d.pickup_date === x.todo[0].pickup_date} className="h-7 w-7 shrink-0 accent-brand" />
                <DealLine d={d} me={userId} />
              </label>
            ))}
            <button className="btn-primary"><Truck aria-hidden className="h-6 w-6" /> Xếp người đi lấy</button>
          </Form>
        </section>
      )}
      <DealList testid="arrived" title="Hàng tới rồi, chờ cân" sub="Bấm vào đơn để cân, nhận hàng." deals={x.arrived} me={userId} />
      {x.trips.length > 0 && (
        <section className="flex flex-col gap-3" data-testid="deliveries">
          <h2 className="text-xl font-bold">Đang có người chở</h2>
          {x.trips.map(({ d, deals }) => <DeliveryCard key={d.id} d={d} deals={deals} me={userId} />)}
        </section>
      )}
      <DealList testid="by-farmer" title="Chủ ruộng chở tới" sub={profile!.receive_place ? `Tới ${profile!.receive_place}` : "Chủ ruộng lo xe."} deals={x.byFarmer} me={userId} />
      {!profile!.receive_place && <Link href="/ho-so/noi-nhan" className="btn-line">Ghi chỗ nhận, giờ nhận hàng</Link>}
    </div>
  );
}

export default function IncomingPage() {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <Incoming />
      </Suspense>
      <AppNav />
    </>
  );
}
