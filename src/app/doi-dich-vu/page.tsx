import { Ico } from "@/components/ico";
import { AppNav } from "@/components/app-nav";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ContactButtons } from "@/components/contact-buttons";
import { ReportButton } from "@/components/report-button";
import { FilterChips } from "@/components/filter-chips";
import { Loading } from "@/components/loading";
import { MACHINES } from "@/lib/constants";
import { formatDistance, rankByProximity } from "@/lib/geo";
import { getCurrentProfile } from "@/lib/supabase/server";

type ServiceTeam = {
  id: string;
  full_name: string | null;
  phone: string | null;
  commune: string | null;
  district: string | null;
  lat: number | null;
  lng: number | null;
  machine_types: string[];
  machine_count: number | null;
  service_radius_km: number | null;
  price_note: string | null;
  bio: string | null;
  rating_avg: number | null;
  rating_count: number;
};

const machineLabel = (v: string) => {
  const m = MACHINES.find((x) => x.value === v);
  return m ? `${m.icon} ${m.label}` : v;
};

/** US-08: chủ ruộng tìm đội máy gặt, drone, máy cày gần mình. */
async function ServiceTeamsContent({ searchParams }: { searchParams: Promise<{ may?: string }> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  if (profile?.role !== "farmer") redirect("/trang-chu");

  const { may } = await searchParams;
  const machine = MACHINES.some((m) => m.value === may) ? may! : null;

  let query = supabase
    .from("profiles")
    .select(
      "id, full_name, phone, commune, district, lat, lng, machine_types, machine_count, service_radius_km, price_note, bio, rating_avg, rating_count",
    )
    .eq("role", "service")
    .eq("is_banned", false)
    .not("full_name", "is", null)
    .limit(200);
  if (machine) query = query.contains("machine_types", [machine]);

  const { data, error } = await query;
  const ranked = rankByProximity(profile, (data ?? []) as ServiceTeam[]);

  return (
    <div className="flex flex-col gap-5 pt-4">
      <div>
        <Link href="/cua-toi" className="back"><Ico e="←" /> Ruộng của tôi</Link>
        <h1 className="mt-2 text-3xl font-bold text-green-800">Đội máy gần bạn</h1>
      </div>
      <FilterChips basePath="/doi-dich-vu" param="may" active={machine} options={MACHINES} />

      {error && <p className="text-red-700">Chưa tải được danh sách. Bạn thử lại nhé.</p>}
      {ranked.length === 0 && !error && (
        <p className="rounded-2xl bg-white p-6 text-center text-stone-600">
          Chưa có đội máy nào{machine ? " loại này" : ""} quanh bạn.
        </p>
      )}

      {ranked.map(({ item: team, km, sameCommune }) => {
        const distance = formatDistance(km, sameCommune);
        const outOfRange = km != null && team.service_radius_km != null && km > team.service_radius_km;
        return (
          <article key={team.id} className="rounded-2xl bg-white p-4 border border-stone-200">
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-xl font-bold">{team.full_name}</h3>
              <span className="shrink-0 font-semibold text-amber-700">
                {team.rating_count > 0 ? <><Ico e="⭐" /> {Number(team.rating_avg).toFixed(1)} ({team.rating_count})</> : "Chưa có đánh giá"}
              </span>
            </div>
            <ul className="mt-2 space-y-1 text-stone-700">
              <li>
                {team.machine_types.map(machineLabel).join(", ")}
                {team.machine_count ? `, ${team.machine_count} máy` : ""}
              </li>
              <li>
                <Ico e="📍" /> {team.commune}
                {team.district ? `, ${team.district}` : ""}
                {distance && <b className="text-green-800">, {distance}</b>}
              </li>
              {team.service_radius_km != null && <li><Ico e="🧭" /> Phục vụ trong {team.service_radius_km} cây số</li>}
              {team.price_note && <li><Ico e="💰" /> {team.price_note}</li>}
            </ul>
            {outOfRange && (
              <p className="mt-2 rounded-xl bg-amber-50 p-2 text-amber-800">
                Bạn ở ngoài khu vực đội này thường phục vụ, nên gọi hỏi trước.
              </p>
            )}
            {team.bio && <p className="mt-2 rounded-xl bg-stone-50 p-3">{team.bio}</p>}
            <div className="mt-3 flex gap-2">
              <ContactButtons toId={team.id} phone={team.phone} />
            </div>
            <div className="mt-1">
              <ReportButton profileId={team.id} what="đội này" />
            </div>
          </article>
        );
      })}
    </div>
  );
}

export default function ServiceTeamsPage({ searchParams }: PageProps<"/doi-dich-vu">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <ServiceTeamsContent searchParams={searchParams as Promise<{ may?: string }>} />
      </Suspense>
      <AppNav />
    </>
  );
}
