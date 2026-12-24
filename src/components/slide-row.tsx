"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/**
 * Hàng thẻ trượt ngang: vuốt bằng tay, kéo bằng chuột, hoặc bấm nút ‹ › . Chấm tròn cho biết còn thẻ phía sau.
 * Con là các <li>. `label`: tên hàng, đọc trong nút cho trình đọc màn hình.
 */
export function SlideRow({ label, children }: { label: string; children: React.ReactNode }) {
  const track = useRef<HTMLUListElement>(null);
  const [page, setPage] = useState({ at: 0, total: 1 });
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const measure = () => {
      const room = el.scrollWidth - el.clientWidth;
      const total = room > 4 ? Math.ceil(room / step(el)) + 1 : 1;
      setPage({ at: room > 4 ? Math.round((el.scrollLeft / room) * (total - 1)) : 0, total });
    };
    measure();
    el.addEventListener("scroll", measure, { passive: true });
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", measure);
      ro.disconnect();
    };
  }, [children]);

  const go = (dir: 1 | -1) => {
    const el = track.current;
    el?.scrollBy({ left: dir * step(el), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  const arrow = "flex h-12 w-12 items-center justify-center rounded-full bg-mint text-brand-dark disabled:opacity-30";
  return (
    <>
      <ul
        ref={track}
        className="-mx-5 flex snap-x scroll-px-5 gap-2.5 overflow-x-auto px-5 pb-1 [scrollbar-width:none]"
        onPointerDown={(e) => {
          if (e.pointerType === "mouse" && e.button === 0) drag.current = { x: e.clientX, left: e.currentTarget.scrollLeft, moved: false };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          if (!e.buttons) {
            drag.current = null;
            e.currentTarget.style.scrollSnapType = "";
            return;
          }
          if (Math.abs(e.clientX - d.x) > 5) d.moved = true;
          if (d.moved) {
            e.currentTarget.style.scrollSnapType = "none";
            e.currentTarget.scrollLeft = d.left - (e.clientX - d.x);
          }
        }}
        // Vừa kéo bằng chuột thì không tính là bấm vào thẻ
        onClickCapture={(e) => {
          if (drag.current?.moved) {
            e.preventDefault();
            e.stopPropagation();
          }
          drag.current = null;
          e.currentTarget.style.scrollSnapType = "";
        }}
        onDragStart={(e) => e.preventDefault()}
      >
        {children}
      </ul>
      {page.total > 1 && (
        <div className="mt-2 flex items-center justify-between">
          <button type="button" onClick={() => go(-1)} disabled={page.at === 0} aria-label={`${label}: xem thẻ trước`} className={arrow}>
            <ChevronLeft aria-hidden className="h-7 w-7" />
          </button>
          <div className="flex gap-2" aria-hidden data-testid="slide-dots">
            {Array.from({ length: page.total }, (_, i) => (
              <span key={i} className={`h-2.5 rounded-full transition-all ${i === page.at ? "w-6 bg-brand" : "w-2.5 bg-stone-300"}`} />
            ))}
          </div>
          <button type="button" onClick={() => go(1)} disabled={page.at === page.total - 1} aria-label={`${label}: xem thẻ sau`} className={arrow}>
            <ChevronRight aria-hidden className="h-7 w-7" />
          </button>
        </div>
      )}
    </>
  );
}

/** Mỗi lần bấm trượt qua số thẻ vừa khung nhìn (ít nhất một thẻ). */
function step(el: HTMLElement) {
  const card = (el.firstElementChild?.getBoundingClientRect().width ?? el.clientWidth) + 10;
  return Math.max(1, Math.floor((el.clientWidth - 40) / card)) * card;
}
