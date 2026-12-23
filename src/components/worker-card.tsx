import { Ico } from "@/components/ico";
import Link from "next/link";
import { ContactButtons } from "@/components/contact-buttons";
import { ExpertBadge } from "@/components/expert-badge";
import { ReportButton } from "@/components/report-button";
import { skillLabel } from "@/lib/constants";
import { activeMood, isLooking } from "@/lib/moods";
import { experienceLabel, formatRating, reliabilityLabel, specialtyIcon } from "@/lib/specialties";

export type Worker = {
  id: string;
  full_name: string | null;
  phone?: string | null;
  commune: string | null;
  district: string | null;
  lat: number | null;
  lng: number | null;
  skills: string[];
  specialties: string[];
  experience_years: number | null;
  has_tools: boolean | null;
  price_note: string | null;
  bio: string | null;
  rating_avg: number | null;
  rating_count: number;
  kept_count?: number;
  no_show_count?: number;
  mood: string | null;
  mood_note: string | null;
  mood_at: string | null;
  expert?: boolean;
  expert_note?: string | null;
  vouch_count?: number;
};

export const WORKER_COLUMNS =
  "id, full_name, phone, commune, district, lat, lng, skills, specialties, experience_years, has_tools, price_note, bio, rating_avg, rating_count, kept_count, no_show_count, mood, mood_note, mood_at, expert, expert_note, vouch_count";

/** Thẻ người lao động: trạng thái tìm việc, sao, kinh nghiệm, sở trường, nút gọi. */
export function WorkerCard({ worker: w, distance, contact = true, link = true }: { worker: Worker; distance?: string | null; contact?: boolean; link?: boolean }) {
  const mood = activeMood(w);
  const looking = isLooking(mood);
  const rating = formatRating(w.rating_avg, w.rating_count);
  const exp = experienceLabel(w.experience_years);
  const rel = reliabilityLabel(w.kept_count, w.no_show_count);
  return (
    <article className="rounded-2xl bg-white p-4 border border-stone-200">
      <div className="flex items-start justify-between gap-2">
        <h3 className="flex min-w-0 flex-wrap items-center gap-2 text-xl font-bold">
          {link ? <Link href={`/nguoi/${w.id}`} className="underline decoration-stone-300 underline-offset-4">{w.full_name}</Link> : w.full_name}
          {w.expert && <ExpertBadge />}
        </h3>
        <span className="shrink-0 font-semibold text-amber-700">{rating ?? "Chưa có sao"}</span>
      </div>
      {mood && (
        <p className={`mt-2 rounded-2xl px-3 py-2 font-semibold ${looking ? "bg-green-50 text-green-900" : "bg-stone-100 text-stone-700"}`}>
          <span aria-hidden><Ico e={mood.icon} /></span> “{mood.label}”
          {mood.note && <span className="block font-normal">{mood.note}</span>}
        </p>
      )}
      <ul className="mt-2 space-y-1 text-stone-700">
        {w.expert && w.expert_note && <li className="font-semibold text-amber-900"><Ico e="🏆" /> {w.expert_note}</li>}
        {!!w.vouch_count && (
          <li className="font-semibold text-brand-dark" data-testid="vouch-line"><Ico e="🏡" /> {w.vouch_count} nhà quanh đây biết nhà này</li>
        )}
        {exp && <li><Ico e="🧰" /> {exp}</li>}
        {rel && <li className={rel.good ? "font-semibold text-green-800" : "font-semibold text-red-700"}>{rel.good ? <Ico e="⏰" /> : <Ico e="⚠" />} {rel.text}</li>}
        <li>
          <Ico e="📍" /> {w.commune}
          {w.district ? `, ${w.district}` : ""}
          {distance && <b className="text-green-800">, {distance}</b>}
        </li>
        {w.skills.length > 0 && <li>{w.skills.map(skillLabel).join(", ")}</li>}
        {w.has_tools && <li><Ico e="✅" /> Có dụng cụ riêng</li>}
        {w.price_note && <li><Ico e="💰" /> {w.price_note}</li>}
      </ul>
      {w.specialties.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Sở trường">
          {w.specialties.map((s) => (
            <li key={s} className="rounded-full bg-amber-50 px-3 py-1 text-sm font-semibold text-amber-900">
              {specialtyIcon(s)} {s}
            </li>
          ))}
        </ul>
      )}
      {w.bio && <p className="mt-2 rounded-xl bg-stone-50 p-3">{w.bio}</p>}
      {contact && (
        <div className="mt-3 flex gap-2">
          <ContactButtons toId={w.id} phone={w.phone ?? null} />
        </div>
      )}
      {contact && (
        <div className="mt-1">
          <ReportButton profileId={w.id} what="người này" />
        </div>
      )}
    </article>
  );
}
