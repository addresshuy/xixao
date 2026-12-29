import { CircleAlert, CircleCheck } from "lucide-react";
import Link from "next/link";
import { Ico } from "@/components/ico";
import { SeedForm } from "@/components/seed-form";
import { formatDateVN } from "@/lib/constants";
import { photoUrl } from "@/lib/market";
import { findPest } from "@/lib/pests";
import { hasSeed, seedKg, seedTimes, type Seed } from "@/lib/seed";
import { numVN, safeFrom } from "@/lib/thuoc";

type Log = { kind: "thuoc" | "phan"; item: string; item_label: string; pest_key: string | null; qty: number; unit: string; phi_days: number; used_on: string };
type Photo = { path: string; note: string | null; taken_on: string };
export type Diary = { start_date: string; harvest_date: string; logs: Log[]; photos: Photo[] };

const dm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const days = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

function Thumbs({ paths, alt }: { paths: string[]; alt: string }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {paths.map((p, i) => (
        <a key={p} href={photoUrl(p)} target="_blank" rel="noopener noreferrer" aria-label={`Xem to ${alt.toLowerCase()} ${i + 1}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photoUrl(p)} alt={`${alt} ${i + 1}`} loading="lazy" className="aspect-square w-full rounded-2xl object-cover" />
        </a>
      ))}
    </div>
  );
}

/** Giống lấy ở đâu, trồng lại vụ thứ mấy. Người mua coi ngay; chủ ruộng chưa ghi thì được nhắc ghi. */
function SeedPart({ seed, variety, mine, listingId }: { seed: Seed; variety: string | null; mine: boolean; listingId: string }) {
  const t = seedTimes(seed.seed_times);
  return (
    <section className="card flex flex-col gap-3" data-testid="seed-part">
      <h2 className="text-xl font-bold"><Ico e="🌱" /> Giống</h2>
      {hasSeed(seed) || variety ? (
        <dl className="flex flex-col gap-1.5 [&>div]:flex [&>div]:justify-between [&>div]:gap-3 [&_dd]:text-right [&_dd]:font-bold [&_dt]:shrink-0 [&_dt]:text-stone-700">
          {variety && <div><dt>Tên giống</dt><dd>{variety}</dd></div>}
          <div><dt>Lấy ở đâu</dt><dd>{seed.seed_from ?? "Chưa ghi"}</dd></div>
          <div><dt>Trồng</dt><dd>{t ? (t.value === 1 ? "Giống mới, vụ đầu" : t.label) : "Chưa ghi"}</dd></div>
          {seed.seed_kg && <div><dt>Lượng giống</dt><dd>{seedKg(seed.seed_kg)}</dd></div>}
        </dl>
      ) : (
        <p className="text-stone-700">{mine ? "Người mua hay hỏi giống lấy ở đâu, trồng lại mấy vụ rồi. Ghi vô đây cho họ yên tâm." : "Chủ ruộng chưa ghi giống lấy ở đâu, trồng lại mấy vụ. Gọi thì hỏi thêm nhé."}</p>
      )}
      {seed.seed_photos.length > 0 && <Thumbs paths={seed.seed_photos} alt="Hình giống" />}
      {mine && (
        <details data-testid="edit-seed">
          <summary className={hasSeed(seed) ? "btn-line cursor-pointer" : "btn-soft cursor-pointer"}>{hasSeed(seed) ? "Sửa phần giống" : "Ghi giống lấy ở đâu"}</summary>
          <div className="pt-4"><SeedForm listingId={listingId} seed={seed} /></div>
        </details>
      )}
    </section>
  );
}

/** Lịch sử trồng: xuống giống, từng lần bón, phun, hình ruộng, xếp theo ngày; đã qua ngày ngưng thuốc chưa. */
function HistoryPart({ diary, crop, readyFrom, mine, plotId }: { diary: Diary; crop: string; readyFrom: string; mine: boolean; plotId: string }) {
  const photos = diary.photos ?? [];
  const safe = safeFrom(diary.logs);
  const ok = !safe || safe <= readyFrom;
  const n = (k: Log["kind"]) => diary.logs.filter((l) => l.kind === k).length;
  const rows = [...diary.logs.map((l) => ({ day: l.used_on, l, p: null })), ...photos.map((p) => ({ day: p.taken_on, l: null, p }))].sort((a, b) => a.day.localeCompare(b.day));
  return (
    <section className="card flex flex-col gap-3" data-testid="farm-diary">
      <h2 className="text-xl font-bold"><Ico e="📝" /> Lịch sử trồng</h2>
      {diary.logs.length > 0 && (
        <p className="grid grid-cols-2 gap-2 text-center" data-testid="diary-count">
          <span className="rounded-2xl bg-mint p-2"><b className="block text-2xl">{n("phan")}</b>lần bón phân</span>
          <span className="rounded-2xl bg-mint p-2"><b className="block text-2xl">{n("thuoc")}</b>lần phun thuốc</span>
        </p>
      )}
      {safe && (
        <p className={`flex gap-2 text-lg leading-snug font-bold ${ok ? "text-green-800" : "text-red-800"}`} data-testid="diary-phi">
          {ok ? <CircleCheck aria-hidden className="h-6 w-6 shrink-0" /> : <CircleAlert aria-hidden className="h-6 w-6 shrink-0" />}
          {ok ? `Đã ngưng thuốc đủ ngày khi bán (an toàn từ ${formatDateVN(safe)})` : `An toàn từ ${formatDateVN(safe)}, sau ngày bán. Hỏi lại chủ ruộng.`}
        </p>
      )}
      <ol className="flex flex-col gap-3 border-l-2 border-stone-200 pl-3">
        <li className="flex gap-3"><b className="w-14 shrink-0">{dm(diary.start_date)}</b><span><Ico e="🌱" /> Xuống giống</span></li>
        {rows.map(({ day, l, p }, i) => (
          <li key={i} className="flex gap-3">
            <b className="w-14 shrink-0">{dm(day)}</b>
            {l ? (
              <span>
                {l.kind === "thuoc" ? <><Ico e="💧" /> Phun</> : <><Ico e="🧪" /> Bón</>} {l.item_label},
                <span className="text-stone-600">
                  {" "}{numVN(Number(l.qty))} {l.unit}
                  {l.pest_key ? `, trị ${findPest(crop, l.pest_key)?.name.toLowerCase() ?? ""}` : ""}
                  {l.kind === "thuoc" ? `, ngưng ${l.phi_days} ngày` : ""}
                </span>
              </span>
            ) : (
              <a href={photoUrl(p!.path)} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1" data-testid="diary-photo">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photoUrl(p!.path)} alt={p!.note ?? `Ruộng ngày ${dm(day)}`} loading="lazy" className="aspect-4/3 w-full rounded-2xl object-cover" />
                <span className="text-stone-700">{days(diary.start_date, day) > 0 ? `${days(diary.start_date, day)} ngày tuổi` : "Lúc mới trồng"}{p!.note ? `, ${p!.note}` : ""}</span>
              </a>
            )}
          </li>
        ))}
        <li className="flex gap-3"><b className="w-14 shrink-0">{dm(diary.harvest_date)}</b><span><Ico e="🧺" /> Thu hoạch, {days(diary.start_date, diary.harvest_date)} ngày sau khi trồng</span></li>
      </ol>
      {!diary.logs.length && !mine && <p className="text-stone-700">Chủ ruộng chưa ghi lần bón, phun nào. Gọi thì hỏi thêm nhé.</p>}
      {mine && (
        <div className="grid grid-cols-2 gap-2">
          <Link href={`/ruong-cua-toi/${plotId}?mo=nhat-ky`} className="btn-soft px-2!" data-testid={diary.logs.length ? undefined : "diary-empty"}>Ghi phân, thuốc</Link>
          <Link href={`/ruong-cua-toi/${plotId}?mo=hinh`} className="btn-soft px-2!">Thêm hình ruộng</Link>
        </div>
      )}
    </section>
  );
}

/** Phần người mua coi trước khi gọi: giống và lịch sử trồng. Chủ ruộng tự ghi, app không kiểm. */
export function FarmDiary({ listingId, seed, variety, diary, crop, readyFrom, mine, plotId }: { listingId: string; seed: Seed; variety: string | null; diary: Diary | null; crop: string; readyFrom: string; mine: boolean; plotId: string | null }) {
  return (
    <>
      <SeedPart seed={seed} variety={variety} mine={mine} listingId={listingId} />
      {diary && plotId && <HistoryPart diary={diary} crop={crop} readyFrom={readyFrom} mine={mine} plotId={plotId} />}
      {!diary && !mine && <p className="rounded-2xl bg-stone-50 p-4 text-stone-700">Tin này chưa gắn với thửa ruộng nên chưa có lịch sử trồng. Gọi thì hỏi thêm phân, thuốc nhé.</p>}
      <p className="-mt-2 text-sm text-stone-600">Giống, phân, thuốc và hình do chủ ruộng tự ghi, app chưa kiểm tra.</p>
    </>
  );
}
