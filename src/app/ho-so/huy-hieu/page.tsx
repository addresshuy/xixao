import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { ExpertBadge } from "@/components/expert-badge";
import { Loading } from "@/components/loading";
import { findCrop } from "@/lib/crops";
import { EXPERT_PERKS, EXPERT_WAYS } from "@/lib/feed";
import { getCurrentProfile } from "@/lib/supabase/server";
import { setNotifyQuestions } from "@/app/bang-tin/actions";

/** Huy hiệu Nông dân giỏi: mình đang ở đâu, được gì, làm sao để có. */
async function BadgeContent() {
  const { userId, profile } = await getCurrentProfile();
  if (!userId || !profile) redirect("/dang-nhap");
  const solved = profile.solved_count ?? 0;
  const helped = profile.helped_count ?? 0;
  const crops = ((profile.expert_crops ?? []) as string[]).map((c) => findCrop(c)).filter(Boolean);

  return (
    <div className="flex flex-col gap-5">
      {profile.expert ? (
        <section className="flex flex-col gap-2 rounded-3xl bg-amber-50 p-5">
          <ExpertBadge big note={profile.expert_note} />
          <p className="text-lg">Bạn là <b>Nông dân giỏi</b>. Cảm ơn bạn đã giúp bà con!</p>
          {crops.length > 0 && <p className="text-stone-700">Rành: {crops.map((c) => `${c!.icon} ${c!.label}`).join(", ")}</p>}
          <form action={setNotifyQuestions} className="mt-1">
            <input type="hidden" name="on" value={profile.notify_questions ? "0" : "1"} />
            <button className="btn-soft w-full">{profile.notify_questions ? <><Ico e="🔔" /> Đang nhận câu hỏi gần bạn, bấm để tắt</> : <><Ico e="🔕" /> Đã tắt câu hỏi gần bạn, bấm để bật lại</>}</button>
          </form>
        </section>
      ) : (
        <section className="flex flex-col gap-3 rounded-3xl bg-white p-5 border border-stone-200">
          <p className="text-lg">Bạn đã giúp <b>{solved}</b>/3 câu hỏi được giải quyết.</p>
          <div className="h-4 overflow-hidden rounded-full bg-stone-200" role="progressbar" aria-valuemin={0} aria-valuemax={3} aria-valuenow={Math.min(3, solved)}>
            <div className="h-full bg-amber-500" style={{ width: `${(Math.min(3, solved) / 3) * 100}%` }} />
          </div>
          <Link href="/bang-tin?loai=hoi" className="btn-primary text-center"><Ico e="🙋" /> Xem bà con đang hỏi gì</Link>
        </section>
      )}
      <p className="text-stone-700"><Ico e="🙌" /> {helped} lượt bà con nói cách của bạn giúp được họ, <Ico e="✅" /> {solved} câu trả lời được chọn</p>

      <section className="flex flex-col gap-2">
        <h2 className="text-xl font-bold">Quyền lợi của Nông dân giỏi</h2>
        {EXPERT_PERKS.map((x) => (
          <div key={x.title} className="flex gap-3 rounded-2xl bg-white p-4 border border-stone-200">
            <span className="text-3xl" aria-hidden><Ico e={x.icon} /></span>
            <span>
              <b className="block text-lg leading-tight">{x.title}</b>
              <span className="text-stone-700">{x.body}</span>
            </span>
          </div>
        ))}
      </section>
      <section className="rounded-2xl bg-stone-50 p-4">
        <h2 className="text-xl font-bold">Làm sao để có huy hiệu?</h2>
        <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-6 text-lg">
          {EXPERT_WAYS.map((w) => <li key={w}>{w}</li>)}
        </ul>
      </section>
    </div>
  );
}

export default function BadgePage() {
  return (
    <div className="flex flex-col gap-4 pt-4">
      <div>
        <Link href="/ho-so" className="back"><Ico e="←" /> Hồ sơ</Link>
        <h1 className="mt-2 text-3xl font-bold text-brand"><Ico e="🌟" /> Nông dân giỏi</h1>
        <p className="text-stone-600">Người có kinh nghiệm, có thành quả, chịu chỉ cho bà con.</p>
      </div>
      <Suspense fallback={<Loading />}>
        <BadgeContent />
      </Suspense>
      <AppNav />
    </div>
  );
}
