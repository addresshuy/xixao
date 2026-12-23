import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { TipList } from "@/components/tip-list";
import { notFound } from "next/navigation";
import { findCrop } from "@/lib/crops";
import { findPest, PESTS, SAFETY } from "@/lib/pests";
import { aiEnabled } from "@/lib/ai";
import { pestPhotos } from "@/lib/pest-photos";
import { PestGallery } from "@/components/pest-gallery";

export function generateStaticParams() {
  return PESTS.map((p) => ({ cay: p.crop, benh: p.key }));
}

function Block({ icon, title, items, tone = "bg-white" }: { icon: string; title: string; items: string[]; tone?: string }) {
  return (
    <section className={`rounded-2xl p-4 shadow-sm ${tone}`}>
      <h2 className="text-xl font-bold"><Ico e={icon} /> {title}</h2>
      <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-6 text-lg">
        {items.map((s) => <li key={s}>{s}</li>)}
      </ul>
    </section>
  );
}

export default async function PestPage({ params }: PageProps<"/so-tay/[cay]/[benh]">) {
  const { cay, benh } = await params;
  const p = findPest(cay, benh);
  const crop = findCrop(cay);
  if (!p || !crop) notFound();

  return (
    <div className="flex flex-col gap-4 pt-4">
      <div>
        <Link href={`/so-tay/${crop.value}`} className="back"><Ico e="←" /> Sâu bệnh {crop.label.toLowerCase()}</Link>
        <h1 className="mt-2 text-3xl font-bold text-green-800"><Ico e={p.icon} /> {p.name}</h1>
        <p className="text-stone-600"><Ico e={crop.icon} /> {crop.label}{p.aka?.length ? `, còn gọi: ${p.aka.join(", ")}` : ""}</p>
      </div>
      <PestGallery photos={pestPhotos(p.key)} name={p.name} />
      <Block icon="👀" title="Dấu hiệu" items={p.signs} />
      <Block icon="📅" title="Hay gặp khi" items={[p.when]} />
      <Block icon="🛡️" title="Cách phòng" items={p.prevent} tone="bg-green-50" />
      <Block icon="💊" title="Cách xử lý" items={p.treat} tone="bg-amber-50" />
      {p.actives && (
        <section className="rounded-2xl bg-white p-4 border border-stone-200">
          <h2 className="text-xl font-bold"><Ico e="🧪" /> Hoạt chất tham khảo</h2>
          <p className="mt-1 text-lg">{p.actives.join(", ")}</p>
          <p className="mt-1 text-stone-600">Đưa tên thuốc cho đại lý thuốc để chọn thuốc phù hợp.</p>
          <Link href={`/thuoc/${crop.value}/${p.key}`} className="btn-soft mt-3"><Ico e="💊" /> Xem thuốc, giá, ngày ngưng thuốc</Link>
        </section>
      )}
      <section className="rounded-2xl bg-red-50 p-4 text-red-950">
        <h2 className="text-xl font-bold"><Ico e="⚠" /> An toàn khi dùng thuốc</h2>
        <ul className="mt-2 flex list-disc flex-col gap-1 pl-6">
          {SAFETY.map((s) => <li key={s}>{s}</li>)}
        </ul>
      </section>
      {p.spray && (
        <Link href="/dang-viec?loai=phun_thuoc" className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-amber-100 px-3 text-lg font-bold text-amber-900">
          <Ico e="👥" /> Thuê người phun thuốc
        </Link>
      )}
      {aiEnabled() && (
        <Link href={`/hoi-ai?cay=${crop.value}`} className="btn-primary text-center"><Ico e="📷" /> Không chắc? Chụp ảnh hỏi AI</Link>
      )}
      <Suspense>
        <TipList crop={cay} pest={benh} title="Bà con đã trị được" />
      </Suspense>
      <Link href={`/bang-tin/dang?loai=hoi&cay=${crop.value}&benh=${p.key}`} className="btn-soft text-center"><Ico e="🙋" /> Hỏi bà con trong xóm</Link>
      <p className="text-sm text-stone-600">Thông tin tham khảo. Khi bệnh nặng hoặc lan nhanh, hỏi cán bộ khuyến nông xã.</p>
    </div>
  );
}
