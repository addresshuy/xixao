import { AppNav } from "@/components/app-nav";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CROPS, findCrop } from "@/lib/crops";
import { KIND_LABEL, pestsOf } from "@/lib/pests";
import { PestRow } from "../pest-row";

export function generateStaticParams() {
  return CROPS.map((c) => ({ cay: c.value }));
}

export default async function CropPestsPage({ params }: PageProps<"/so-tay/[cay]">) {
  const { cay } = await params;
  const crop = findCrop(cay);
  if (!crop) notFound();
  const pests = pestsOf(cay);
  const kinds = (["sau", "benh", "khac"] as const).filter((k) => pests.some((p) => p.kind === k));

  return (
    <div className="flex flex-col gap-5 pt-4">
      <div>
        <Link href="/so-tay" className="text-green-800 underline">← Sâu bệnh</Link>
        <h1 className="mt-2 text-3xl font-bold text-green-800">{crop.icon} {crop.label}</h1>
        <p className="text-stone-600">Sâu bệnh hay gặp, xếp theo thứ tự trong vụ.</p>
      </div>
      {kinds.map((k) => (
        <section key={k} className="flex flex-col gap-2">
          <h2 className="text-xl font-bold">{KIND_LABEL[k]}</h2>
          {pests.filter((p) => p.kind === k).sort((a, b) => a.fromDay - b.fromDay).map((p) => <PestRow key={p.key} p={p} />)}
        </section>
      ))}
      <AppNav />
    </div>
  );
}
