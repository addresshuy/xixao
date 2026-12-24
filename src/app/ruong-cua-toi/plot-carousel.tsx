"use client";

import { Ico, Txt } from "@/components/ico";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

export type CarouselPlot = {
  id: string;
  name: string;
  icon: string;
  cropLabel: string;
  variety: string | null;
  area: string | null;
  /** Số ngày tới thu hoạch (âm = đã tới ngày). */
  daysLeft: number;
  harvestDate: string;
  progress: number;
  /** Giai đoạn hiện tại, chỉ số trong `stages`. */
  stage: number;
  value: string | null;
  next: { title: string; when: string; late: boolean }[];
  hireHref: string | null;
  /** Hình minh hoạ nông sản theo giai đoạn (SVG do app vẽ, không có chữ người dùng nhập); null = cây tự thêm, dùng biểu tượng. */
  art: string | null;
  /** Ảnh nông sản theo giai đoạn (ưu tiên hơn `art`). */
  photo: string | null;
  /** Ảnh của từng giai đoạn, cùng thứ tự với `stages`. */
  photos: (string | null)[];
};

type Stage = { icon: string; label: string };

function harvestBadge(n: number) {
  if (n <= 0) return { text: "🧺 Thu hoạch được rồi!", tone: "bg-red-600 text-white animate-pulse" };
  if (n <= 7) return { text: `🧺 Còn ${n} ngày thu`, tone: "bg-amber-400 text-stone-900" };
  return { text: `🧺 Còn ${n} ngày thu`, tone: "bg-white/95 text-brand-dark" };
}

/**
 * Ruộng kiểu cảnh nông trại: mỗi thửa là một cảnh vẽ, vuốt ngang (hoặc bấm ‹ ›) để qua thửa khác,
 * chạm vào cảnh để xem cây đang ở giai đoạn nào, việc sắp tới, rồi mở thửa.
 */
export function PlotCarousel({ plots, stages }: { plots: CarouselPlot[]; stages: Stage[] }) {
  const track = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const [open, setOpen] = useState<CarouselPlot | null>(null);
  // Chạm một giai đoạn để xem trước cây lúc đó
  const [look, setLook] = useState<{ id: string; stage: number } | null>(null);
  const total = plots.length + 1; // + ô "Thêm thửa"

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const onScroll = () => {
      const w = el.firstElementChild?.getBoundingClientRect().width ?? el.clientWidth;
      setAt(Math.max(0, Math.min(total - 1, Math.round(el.scrollLeft / (w + 12)))));
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, [total]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const go = (k: number) => {
    const el = track.current;
    const card = el?.children[Math.max(0, Math.min(total - 1, k))] as HTMLElement | undefined;
    if (el && card) el.scrollTo({ left: card.offsetLeft - el.offsetLeft - 16, behavior: "smooth" });
  };

  return (
    <section aria-roledescription="dải thửa ruộng" aria-label="Các thửa ruộng, vuốt ngang để xem" className="-mx-5">
      <div className="flex items-center justify-between px-5 pb-2">
        <p className="text-lg font-semibold text-stone-700">
          {at < plots.length ? (
            <>
              Thửa <b className="text-brand">{at + 1}</b> / {plots.length}
            </>
          ) : (
            "Thêm thửa mới"
          )}
        </p>
        <div className="flex gap-2">
          <button type="button" onClick={() => go(at - 1)} disabled={at === 0} aria-label="Thửa trước" className="flex h-12 w-12 items-center justify-center rounded-full bg-mint text-2xl font-bold text-brand-dark disabled:opacity-30">
            ‹
          </button>
          <button type="button" onClick={() => go(at + 1)} disabled={at >= total - 1} aria-label="Thửa sau" className="flex h-12 w-12 items-center justify-center rounded-full bg-mint text-2xl font-bold text-brand-dark disabled:opacity-30">
            ›
          </button>
        </div>
      </div>

      <div ref={track} className="flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 pb-3 [scrollbar-width:none]" data-testid="plot-carousel">
        {plots.map((p, k) => {
          const seen = look?.id === p.id ? look.stage : p.stage;
          const photo = p.photos[seen] ?? p.photo;
          const badge = harvestBadge(p.daysLeft);
          return (
            <article key={p.id} className="w-[86%] shrink-0 snap-start overflow-hidden rounded-3xl bg-gradient-to-b from-amber-50 to-mint shadow-sm" aria-label={`${p.name}, ${p.cropLabel}`} data-plot={p.id}>
              <div className="flex items-start justify-between gap-2 px-4 pt-3">
                <h2 className="min-w-0 text-xl leading-tight font-extrabold text-stone-900">
                  <span aria-hidden><Ico e={p.icon} /></span> {p.name}
                </h2>
                {p.area && <span className="shrink-0 rounded-full bg-white/80 px-2 py-0.5 font-semibold text-stone-700">{p.area}</span>}
              </div>
              <button type="button" onClick={() => setOpen(p)} className="relative block w-full active:scale-[.98]" aria-label={`Xem cây ở ${p.name}`}>
                <div className="mx-auto flex h-52 items-center justify-center pt-8">
                  {photo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={photo} alt="" data-testid="plot-photo" className="block h-full w-auto object-contain drop-shadow-sm" />
                  ) : p.art ? (
                    <div className="h-full [&>svg]:block [&>svg]:h-full [&>svg]:w-auto" dangerouslySetInnerHTML={{ __html: p.art }} />
                  ) : (
                    <span className="text-[7rem] leading-none drop-shadow-sm" aria-hidden><Ico e={p.icon} /></span>
                  )}
                </div>
                <span className={`absolute top-1 left-3 rounded-full px-3 py-1 text-base font-bold shadow ${badge.tone}`}><Txt t={badge.text} /></span>
                {k === 0 && <span className="absolute right-3 bottom-1 rounded-full bg-stone-900/70 px-3 py-1 text-sm font-semibold text-white">👆 Chạm xem</span>}
              </button>
              <div className="px-4 pb-4">
                <ol className="flex justify-between gap-1" aria-label={`Giai đoạn: ${stages[p.stage]?.label}`}>
                  {stages.map((s, i) => (
                    <li key={s.label} className="flex flex-1">
                      <button
                        type="button"
                        aria-pressed={i === seen}
                        aria-label={`${s.label}${i === p.stage ? ", đang ở đây" : ""}, xem cây lúc này`}
                        onClick={() => setLook({ id: p.id, stage: i })}
                        className={`flex w-full flex-col items-center gap-0.5 rounded-xl py-1 text-center text-sm font-semibold leading-tight ${i === seen ? "ring-2 ring-amber-400" : ""} ${i === p.stage ? "bg-brand text-white" : i < p.stage ? "bg-white/80 text-brand-dark" : "bg-white/60 text-stone-600"}`}
                      >
                        {p.photos[i] ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={p.photos[i]} alt="" className={`h-10 w-10 rounded-lg object-contain ${i === p.stage ? "bg-white" : ""}`} />
                        ) : (
                          <span className="flex h-10 items-center text-2xl leading-none" aria-hidden><Ico e={s.icon} /></span>
                        )}
                        {s.label}
                      </button>
                    </li>
                  ))}
                </ol>
                {p.next[0] ? (
                  <p className="mt-2 rounded-2xl bg-white/90 px-3 py-2 text-lg leading-snug">
                    Việc tới: <b>{p.next[0].title}</b>, <span className={p.next[0].late ? "font-semibold text-red-700" : "text-stone-600"}>{p.next[0].when}</span>
                  </p>
                ) : (
                  <p className="mt-2 rounded-2xl bg-white/90 px-3 py-2 text-lg"><Ico e="🎉" /> Hết việc, chờ thu hoạch</p>
                )}
              </div>
            </article>
          );
        })}
        <Link href="/ruong-cua-toi/them" className="flex w-[86%] shrink-0 snap-start flex-col items-center justify-center gap-2 rounded-3xl border-4 border-dashed border-brand/50 bg-white p-6 text-center text-brand">
          <span className="text-6xl leading-none" aria-hidden>＋</span>
          <b className="text-2xl">Thêm thửa mới</b>
          <span className="text-stone-600">Lúa, rau, cây trái hay cây gì cũng được</span>
        </Link>
      </div>

      <div className="flex justify-center gap-2" aria-hidden>
        {Array.from({ length: total }, (_, k) => (
          <span key={k} className={`h-2.5 rounded-full transition-all ${k === at ? "w-6 bg-brand" : "w-2.5 bg-stone-300"}`} />
        ))}
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/40" onClick={() => setOpen(null)}>
          <div role="dialog" aria-modal="true" aria-label={`Cây ở ${open.name}`} className="max-h-[85vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 pb-8" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start gap-3">
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-mint text-4xl [&>svg]:h-14 [&>svg]:w-14" aria-hidden {...(open.photo
                  ? { children: <img src={open.photo} alt="" className="h-14 w-14 object-contain" /> } // eslint-disable-line @next/next/no-img-element
                  : open.art
                    ? { dangerouslySetInnerHTML: { __html: open.art } }
                    : { children: open.icon })} />
              <div className="min-w-0 flex-1">
                <h3 className="text-2xl leading-tight font-extrabold">{open.cropLabel}{open.variety ? `, ${open.variety}` : ""}</h3>
                <p className="text-stone-600">{open.name}{open.area ? `, ${open.area}` : ""}</p>
              </div>
              <button type="button" onClick={() => setOpen(null)} aria-label="Đóng" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-stone-100 text-2xl">✕</button>
            </div>
            <p className="mt-4 text-xl">
              {stages[open.stage]?.icon} Đang <b>{stages[open.stage]?.label.toLowerCase()}</b>
            </p>
            <div className="mt-2 h-4 overflow-hidden rounded-full bg-stone-200" aria-label={`Đã qua ${open.progress}% mùa vụ`}>
              <div className="h-full rounded-full bg-green-600" style={{ width: `${open.progress}%` }} />
            </div>
            <p className="mt-1 text-stone-600">
              Đã qua {open.progress}% mùa vụ, thu hoạch {open.harvestDate}
            </p>
            {open.value && <p className="mt-2 text-lg font-semibold text-amber-800"><Ico e="💰" /> Dự kiến {open.value}</p>}
            {open.next.length > 0 && (
              <>
                <p className="mt-4 font-bold">Việc sắp tới</p>
                <ul className="mt-1 flex flex-col gap-1">
                  {open.next.map((t) => (
                    <li key={t.title + t.when} className="flex justify-between gap-2 rounded-xl bg-stone-50 px-3 py-2 text-lg">
                      <span>{t.title}</span>
                      <span className={`shrink-0 ${t.late ? "font-semibold text-red-700" : "text-stone-600"}`}>{t.when}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <div className="mt-5 flex flex-col gap-2">
              <Link href={`/ruong-cua-toi/${open.id}`} className="btn-primary text-center">Mở thửa này</Link>
              {open.hireHref && <Link href={open.hireHref} className="btn-soft text-center"><Ico e="👥" /> Thuê người làm việc tới</Link>}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
