import { Ico } from "@/components/ico";
import Link from "next/link";
import { TileSheet } from "@/components/tile-sheet";
import { isLooking, type activeMood } from "@/lib/moods";
import { MoodCard } from "./mood-card";

const avatar = (
  // eslint-disable-next-line @next/next/no-img-element
  <img src="/nhan-vat/avatar-nam.webp" alt="" className="h-full w-full object-cover" />
);

/**
 * Đầu trang: ảnh đại diện (nông dân, người làm: chạm để đổi trạng thái; thương lái: mở Hồ sơ),
 * lời chào + tiêu đề, chuông thông báo.
 */
export function HomeHeader({
  name,
  title,
  unread,
  role,
  mood,
}: {
  name: string | null;
  title: string;
  unread: number;
  role: string | null;
  mood: ReturnType<typeof activeMood>;
}) {
  const worker = role === "worker";
  const hasMood = role === "farmer" || worker;
  const moodText = mood ? (worker ? (isLooking(mood) ? "Đang rảnh" : "Đang bận") : mood.label) : undefined;
  return (
    <header className="flex items-start gap-3">
      {hasMood ? (
        <TileSheet variant="avatar" icon={avatar} label="Trạng thái" value={moodText} sub={mood?.icon} title={worker ? "Trạng thái tìm việc" : "Trạng thái của bạn"}>
          <MoodCard mood={mood} role={role} />
        </TileSheet>
      ) : (
        <Link href="/ho-so" className="block h-13 w-13 shrink-0 overflow-hidden rounded-full border-3 border-mint" aria-label="Hồ sơ">
          {avatar}
        </Link>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-base font-medium text-stone-600">Chào {name}</p>
        <h1 className="text-2xl leading-tight font-extrabold text-brand">{title}</h1>
        {moodText && (
          // Trạng thái thành nhãn riêng, xuống dòng được, không bị cắt chữ
          <p className="mt-1 inline-flex max-w-full items-start gap-1 rounded-2xl bg-mint px-2 py-0.5 text-sm font-semibold text-brand-dark" data-testid="header-mood">
            {mood?.icon && <span aria-hidden><Ico e={mood.icon} /></span>}
            <span>{moodText}</span>
          </p>
        )}
      </div>
      <Link
        href="/thong-bao"
        className="relative flex h-13 w-13 shrink-0 items-center justify-center rounded-full bg-mint text-brand"
        aria-label={unread ? `Thông báo, ${unread} chưa đọc` : "Thông báo"}
      >
        <svg viewBox="0 0 24 24" aria-hidden className="h-6 w-6 fill-none stroke-current stroke-2">
          <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10 21a2 2 0 0 0 4 0" />
        </svg>
        {!!unread && (
          <span className="absolute -top-1 -right-1 min-w-6 rounded-full border-2 border-white bg-red-600 px-1 text-center text-xs leading-5 font-bold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </Link>
    </header>
  );
}
