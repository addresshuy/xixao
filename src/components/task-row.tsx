import { Ico } from "@/components/ico";
import Link from "next/link";
import { formatDateVN } from "@/lib/constants";
import { communityKind, hhmm, type CommunityTask } from "@/lib/community";

/** Một dòng việc chung của xóm: loại, tên, ngày giờ, số người đã nhận. */
export function TaskRow({ t, count }: { t: CommunityTask; count: number }) {
  const k = communityKind(t.kind)!;
  return (
    <Link href={`/viec-chung/${t.id}`} className="flex min-h-18 items-center gap-3 rounded-2xl border border-stone-200 bg-white p-3" data-testid="task-row">
      <span className="text-4xl" aria-hidden><Ico e={k.icon} /></span>
      <span className="min-w-0 flex-1">
        <b className="block text-lg leading-tight">{t.title}</b>
        <span className="text-stone-600">
          {formatDateVN(t.work_date)}
          {hhmm(t.work_time) ? `, ${hhmm(t.work_time)}` : ""}
          {count >= 0 ? `, ${count}${t.people_needed ? `/${t.people_needed}` : ""} người` : ""}
        </span>
      </span>
      <span aria-hidden>›</span>
    </Link>
  );
}

