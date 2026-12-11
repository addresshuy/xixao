import Link from "next/link";
import { daysBetween, findCrop } from "@/lib/crops";
import { todayVN } from "@/lib/constants";
import { farmScene } from "@/lib/farm-scene";
import { plotProgress, type Plot } from "@/lib/plots";
import type { activeMood } from "@/lib/moods";

/** Nhãn ngắn trên thửa: số ngày tới lúc thu hoạch. */
function shortLabel(p: Plot) {
  if (p.status === "harvested") return "✓";
  const n = daysBetween(todayVN(), p.harvest_date);
  return n <= 0 ? "Gặt!" : String(n);
}

function longLabel(p: Plot) {
  if (p.status === "harvested") return "đã thu hoạch";
  const n = daysBetween(todayVN(), p.harvest_date);
  return n <= 0 ? "tới ngày thu hoạch" : `còn ${n} ngày tới thu hoạch`;
}

/**
 * Cảnh nông trại: mỗi thửa là một ô ruộng, cây lớn dần theo mùa vụ.
 * Chạm vào thửa (hoặc nhãn) để mở kế hoạch; ô trống để thêm thửa mới.
 */
export function FarmScene({ plots, mood }: { plots: Plot[]; mood?: ReturnType<typeof activeMood> }) {
  const { svg, labels, farmer } = farmScene(
    plots.map((p) => ({ id: p.id, crop: p.crop, progress: plotProgress(p), harvested: p.status === "harvested" })),
  );
  const byId = new Map(plots.map((p) => [p.id, p]));

  return (
    <figure className="-mx-4 select-none">
    <div className="relative">
      {/* SVG chỉ chứa hình, không có chữ người dùng nhập */}
      <div className="[&>svg]:block [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
      {/* Hai bác nông dân đứng ở sân; bong bóng trạng thái trên đầu bác trai */}
      {[
        { src: "/nhan-vat/nong-dan-nu.webp", dx: -24, alt: "Bác nông dân nữ" },
        { src: "/nhan-vat/nong-dan-nam.webp", dx: 8, alt: "Bác nông dân nam" },
      ].map((c) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={c.src}
          src={c.src}
          alt={c.alt}
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-full drop-shadow-[0_3px_2px_rgba(0,0,0,0.25)]"
          style={{ left: `${farmer.x + c.dx * farmer.ux}%`, top: `${farmer.y}%`, height: `${118 * farmer.uy}%` }}
        />
      ))}
      {mood && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-full"
          style={{ left: `${farmer.x + 8 * farmer.ux}%`, top: `${farmer.y - 122 * farmer.uy}%` }}
          role="img"
          aria-label={`Trạng thái: ${mood.label}`}
        >
          <div className="relative rounded-2xl border-2 border-stone-200 bg-white px-2 py-1 text-2xl leading-none shadow-md">
            {mood.icon}
            <span className="absolute -bottom-[7px] left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 border-b-2 border-r-2 border-stone-200 bg-white" />
          </div>
        </div>
      )}
      {labels.map((l) => {
        const plot = l.id ? byId.get(l.id) : null;
        const href = plot ? `/ruong-cua-toi/${plot.id}` : "/ruong-cua-toi/them";
        const name = plot ? `${plot.name}, ${longLabel(plot)}` : "Thêm thửa mới";
        return (
          <div key={l.slot}>
            {/* vùng chạm hình thoi đúng bằng thửa */}
            <Link
              href={href}
              aria-label={name}
              tabIndex={-1}
              className="absolute inset-0"
              style={{ clipPath: `polygon(${l.hit.map(([x, y]) => `${x}% ${y}%`).join(",")})` }}
            />
            <Link
              href={href}
              className={`absolute flex -translate-x-1/2 -translate-y-1/2 items-center justify-center gap-1 whitespace-nowrap rounded-full font-bold shadow-md ring-2 ring-white ${
                plot ? "min-h-9 bg-white px-2 text-[16px] text-stone-900" : "h-11 w-11 bg-green-700 text-3xl leading-none text-white"
              }`}
              style={{ left: `${l.x}%`, top: `${l.y}%` }}
              aria-label={name}
            >
              {plot ? (
                <>
                  <span aria-hidden>{findCrop(plot.crop)?.icon ?? "🌱"}</span>
                  {shortLabel(plot)}
                </>
              ) : (
                "+"
              )}
            </Link>
          </div>
        );
      })}
    </div>
      <figcaption className="mt-1 px-4 text-center text-stone-600">
        Số trên mỗi thửa là <b>số ngày còn lại tới thu hoạch</b>. Chạm vào thửa để xem kế hoạch, chạm <b className="text-green-800">+</b> để thêm thửa.
      </figcaption>
    </figure>
  );
}
