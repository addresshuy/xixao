import { Ico, Txt } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { ShareButton } from "@/components/share-button";
import { formatDateVN } from "@/lib/constants";
import { communityKind, hhmm, pumpShares, TASK_COLUMNS, type CommunityTask, type Member } from "@/lib/community";
import { formatVND, CONG_PER_UNIT } from "@/lib/money";
import { getCurrentProfile } from "@/lib/supabase/server";
import { initial } from "@/lib/xom";
import { cancelTask, finishTask, leaveTask } from "../actions";
import { JoinForm } from "./join-form";

const STATUS = { open: null, done: "✅ Đã xong", cancelled: "❌ Đã hoãn" } as const;

async function TaskDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ moi?: string }> }) {
  const { supabase, userId } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const sp = await searchParams;
  const { data } = await supabase.from("community_tasks").select(TASK_COLUMNS).eq("id", id).maybeSingle();
  const t = data as CommunityTask | null;
  if (!t) notFound();
  const kind = communityKind(t.kind)!;
  const pump = t.kind === "bom_nuoc";
  const [{ data: rows }, { data: myPlots }] = await Promise.all([
    supabase.from("community_task_members").select("task_id, user_id, role, note, area, credited").eq("task_id", id).order("created_at"),
    pump ? supabase.from("plots").select("area, area_unit").eq("owner_id", userId).eq("status", "growing") : Promise.resolve({ data: [] }),
  ]);
  const members = (rows ?? []) as Member[];
  const ids = [...new Set([t.author_id, ...members.map((m) => m.user_id)])];
  const { data: people } = await supabase.from("profiles").select("id, full_name").in("id", ids);
  const name = (u: string) => (people ?? []).find((p) => p.id === u)?.full_name ?? "Bà con";
  const joins = members.filter((m) => m.role === "join");
  const gives = members.filter((m) => m.role === "give");
  const mine = members.filter((m) => m.user_id === userId);
  const myJoin = mine.find((m) => m.role === "join");
  const myGive = mine.find((m) => m.role === "give");
  const isAuthor = t.author_id === userId;
  const shares = pumpShares(t.fee, joins);
  const myArea = (myPlots ?? []).reduce((s, p) => s + Number(p.area ?? 0) * CONG_PER_UNIT[(p.area_unit as keyof typeof CONG_PER_UNIT) ?? "cong"], 0);
  const open = t.status === "open";

  return (
    <div className="flex flex-col gap-4">
      {sp.moi && <p className="rounded-2xl bg-mint p-3 font-semibold text-brand-dark" role="status"><Ico e="✅" /> Đã báo cho bà con trong ấp.</p>}
      <div className="rounded-3xl bg-mint p-4">
        <p className="font-semibold text-brand-dark"><Ico e={kind.icon} /> {kind.label}</p>
        <h1 className="text-2xl font-extrabold">{t.title}</h1>
        <p className="mt-1 text-lg">
          <Ico e="📅" /> {formatDateVN(t.work_date)}
          {hhmm(t.work_time) ? `, ${hhmm(t.work_time)}` : ""}
          {t.place ? <>, <Ico e="📍" /> {t.place}</> : ""}
        </p>
        <p className="text-stone-700">Người rủ: {name(t.author_id)}</p>
        {STATUS[t.status] && <p className="mt-2 text-lg font-bold" data-testid="task-status"><Txt t={STATUS[t.status]} /></p>}
      </div>
      {t.note && <p className="whitespace-pre-line text-lg">{t.note}</p>}
      {t.bring && <p className="rounded-2xl bg-amber-50 p-3 text-lg"><Ico e="🧰" /> Mang theo: <b>{t.bring}</b></p>}

      <section className="flex flex-col gap-2" data-testid="task-joins">
        <h2 className="text-xl font-bold">
          {pump ? "Nhà bơm chung" : "Bà con tham gia"} ({joins.length}
          {t.people_needed ? `/${t.people_needed}` : ""})
        </h2>
        {t.people_needed && !pump && (
          <span className="h-3 overflow-hidden rounded-full bg-stone-200">
            <span className="block h-full rounded-full bg-brand" style={{ width: `${Math.min(100, (joins.length / t.people_needed) * 100)}%` }} />
          </span>
        )}
        {pump && t.fee && <p className="text-stone-700">Tiền bơm {formatVND(t.fee)} chia cho {shares.total.toLocaleString("vi-VN")} công</p>}
        <ul className="flex flex-wrap gap-2">
          {joins.map((m) => (
            <li key={m.user_id} className="flex items-center gap-2 rounded-full bg-white py-1 pr-3 pl-1 border border-stone-200" data-testid="task-member">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-sky-100 font-bold text-sky-900">{initial(name(m.user_id))}</span>
              <Link href={`/nguoi/${m.user_id}`}>{name(m.user_id)}</Link>
              {pump && m.area && <span className="text-stone-600">{Number(m.area).toLocaleString("vi-VN")} công{shares.shareOf(m.area) ? `, ${formatVND(shares.shareOf(m.area)!)}` : ""}</span>}
              {m.credited && <span aria-label="đã ghi công"><Ico e="✅" /></span>}
            </li>
          ))}
        </ul>
      </section>
      {gives.length > 0 && (
        <section className="flex flex-col gap-1" data-testid="task-gives">
          <h2 className="text-xl font-bold"><Ico e="💚" /> Nhà góp</h2>
          {gives.map((m) => (
            <p key={m.user_id} className="rounded-xl bg-stone-50 px-3 py-2">
              <b>{name(m.user_id)}</b>: {m.note}
            </p>
          ))}
        </section>
      )}

      {open && <JoinForm task={t.id} pump={pump} area={myArea ? Math.round(myArea * 10) / 10 : null} joined={!!myJoin} gave={myGive?.note ?? null} />}
      {open &&
        mine.map((m) => (
          <form key={m.role} action={leaveTask} className="text-center">
            <input type="hidden" name="task" value={t.id} />
            <input type="hidden" name="role" value={m.role} />
            <button className="text-stone-500 underline">{m.role === "join" ? "Rút, tôi không đi được" : "Bỏ phần góp"}</button>
          </form>
        ))}

      {isAuthor && open && (
        <section className="flex flex-col gap-3 rounded-3xl border border-stone-200 p-4" data-testid="task-finish">
          <h2 className="text-lg font-bold">Làm xong rồi?</h2>
          <form action={finishTask} className="flex flex-col gap-2">
            <input type="hidden" name="task" value={t.id} />
            {joins.length > 0 && <p className="text-stone-600">Bỏ tick người không tới. Người có tới được ghi “đã góp sức” trên hồ sơ.</p>}
            {joins.map((m) => (
              <label key={m.user_id} className="flex items-center gap-2 text-lg">
                <input type="hidden" name="member" value={m.user_id} />
                <input type="checkbox" name="came" value={m.user_id} defaultChecked className="h-6 w-6 accent-brand" />
                {name(m.user_id)}
              </label>
            ))}
            <button className="min-h-13 rounded-full bg-brand text-lg font-bold text-white"><Ico e="✅" /> Báo đã xong</button>
          </form>
          <form action={cancelTask}>
            <input type="hidden" name="task" value={t.id} />
            <button className="w-full text-stone-500 underline">Hoãn việc này</button>
          </form>
        </section>
      )}
      {t.kind !== "dam_tang" && open && (
        <ShareButton title={t.title} text={`${kind.icon} ${t.title} ngày ${formatDateVN(t.work_date)}, bà con ra phụ nha`} path={`/viec-chung/${t.id}`} className="min-h-12 rounded-full border border-stone-300 font-bold" />
      )}
    </div>
  );
}

export default function TaskPage({ params, searchParams }: PageProps<"/viec-chung/[id]">) {
  return (
    <div className="flex flex-col gap-4 pt-4">
      <Link href="/viec-chung" className="back"><Ico e="←" /> Việc chung của xóm</Link>
      <Suspense fallback={<Loading />}>
        <TaskDetail params={params} searchParams={searchParams as Promise<{ moi?: string }>} />
      </Suspense>
      <AppNav />
    </div>
  );
}
