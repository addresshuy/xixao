import { Ico } from "@/components/ico";
import { MessageCircle, PhoneIncoming } from "lucide-react";
import { Suspense } from "react";
import Link from "next/link";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { localPhone, todayVN } from "@/lib/constants";
import { findCrop } from "@/lib/crops";
import { nextFert } from "@/lib/supplies";
import { requireDealer } from "../cua-hang/guard";

type Call = { id: number; from_id: string; channel: string; created_at: string; from: { full_name: string | null; phone: string | null; commune: string | null } | null; product: { id: string; name: string; pack: string | null } | null };
const AHEAD = 7;

function ago(iso: string) {
  const m = Math.floor((Date.now() - Date.parse(iso)) / 60_000);
  if (m < 60) return `${Math.max(1, m)} phút trước`;
  if (m < 60 * 24) return `${Math.floor(m / 60)} giờ trước`;
  const d = Math.floor(m / 1440);
  return d === 1 ? "Hôm qua" : `${d} ngày trước`;
}

/** Đại lý coi quanh đây sắp cần phân gì, và ai vừa gọi hỏi món nào. */
async function Leads() {
  const { supabase, userId, profile } = await requireDealer();
  const [{ data: ages }, { data: calls }] = await Promise.all([
    supabase.rpc("supply_demand"),
    supabase
      .from("contacts")
      .select("id, from_id, channel, created_at, from:profiles!contacts_from_id_fkey(full_name, phone, commune), product:supply_products(id, name, pack)")
      .eq("to_id", userId)
      .gte("created_at", `${todayVN(-30)}T00:00:00+07:00`)
      .order("created_at", { ascending: false })
      .limit(200),
  ]);
  const need = new Map<string, { crop: string; step: string; n: number }>();
  for (const a of (ages ?? []) as { crop: string; age: number; n: number }[]) {
    const step = nextFert(a.crop, a.age, AHEAD);
    if (!step) continue;
    const k = `${a.crop}|${step.name}`;
    need.set(k, { crop: findCrop(a.crop)?.label.toLowerCase() ?? a.crop, step: step.name.toLowerCase(), n: (need.get(k)?.n ?? 0) + a.n });
  }
  const top = [...need.values()].sort((a, b) => b.n - a.n).slice(0, 6);
  // Một người hỏi cùng một món nhiều lần thì chỉ hiện lần mới nhất
  const seen = new Set<string>();
  const rows = ((calls ?? []) as unknown as Call[]).filter((c) => {
    const k = `${c.from_id}|${c.product?.id ?? ""}`;
    return !seen.has(k) && !!seen.add(k);
  });

  return (
    <>
      <section className="card flex flex-col gap-3" data-testid="demand">
        <h2 className="text-xl font-bold">{AHEAD} ngày tới quanh đây cần</h2>
        {top.length > 0 ? (
          <ul className="grid grid-cols-2 gap-2">
            {top.map((t) => <li key={t.crop + t.step} className="rounded-2xl bg-mint p-3 text-center"><b className="block text-3xl text-brand-dark">{t.n}</b>thửa {t.crop} tới đợt {t.step}</li>)}
          </ul>
        ) : (
          <p>{profile.lat == null ? <>Cửa hàng chưa có vị trí nên chưa tính được. <Link href="/ho-so#sua" className="font-semibold text-brand underline">Chọn vị trí</Link></> : "Chưa có thửa nào quanh đây sắp tới đợt bón."}</p>
        )}
        <p className="text-stone-600">Tính trong 15 cây số, theo lịch bón gợi ý. Chỉ hiện số thửa, không hiện tên ai.</p>
      </section>
      <h2 className="text-xl font-bold">Vừa hỏi bạn</h2>
      {rows.length === 0 && <p className="rounded-2xl bg-stone-50 p-4 text-lg">Chưa có ai gọi từ app trong 30 ngày qua.</p>}
      <ul className="flex flex-col gap-3">
        {rows.map((c) => {
          const Icon = c.channel === "zalo" ? MessageCircle : PhoneIncoming;
          return (
            <li key={c.id} className="card flex flex-col gap-3" data-testid="lead">
              <div className="flex items-start gap-3">
                <Icon aria-hidden className="mt-0.5 h-7 w-7 shrink-0 text-brand" />
                <div className="min-w-0 flex-1">
                  <p className="flex items-baseline justify-between gap-2"><b className="text-lg leading-tight">{c.from?.full_name ?? "Bà con"}</b><span className="shrink-0 text-stone-600">{ago(c.created_at)}</span></p>
                  <p>{c.product ? `Hỏi ${[c.product.name, c.product.pack?.toLowerCase()].filter(Boolean).join(", ")}` : "Gọi cửa hàng"}</p>
                  {c.from?.commune && <p className="text-stone-700">{c.from.commune}</p>}
                </div>
              </div>
              {c.from?.phone && <a href={`tel:+84${localPhone(c.from.phone).slice(1)}`} className="btn-primary"><Ico e="📞" /> Gọi lại</a>}
            </li>
          );
        })}
      </ul>
    </>
  );
}

export default function LeadsPage() {
  return (
    <div className="flex flex-col gap-4 pt-4">
      <h1 className="text-3xl font-extrabold text-brand">Khách hỏi</h1>
      <Suspense fallback={<Loading />}>
        <Leads />
      </Suspense>
      <AppNav />
    </div>
  );
}
