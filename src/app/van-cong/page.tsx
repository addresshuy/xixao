import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { formatDateVN, nextStepFor, SKILLS, todayVN } from "@/lib/constants";
import { getCurrentProfile } from "@/lib/supabase/server";
import { balances, fmtDays, initial, loadHamlet, SWAP_COLUMNS, type SwapEntry } from "@/lib/xom";
import { cancelSwap, confirmSwap } from "./actions";
import { AddSwapForm, PayForm } from "./forms";

type Person = { id: string; full_name: string | null };

/** Sổ vần công: ai nợ ai mấy công, nhắc qua phụ lại, ghi tay, xác nhận, nhóm xoay vòng. */
async function SwapContent() {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const next = nextStepFor(profile);
  if (next !== "/trang-chu") redirect(next);
  if (profile!.role === "buyer" || profile!.role === "hauler") redirect("/trang-chu");
  const hamlet = await loadHamlet(supabase, profile!.hamlet_id);

  const [entriesRes, groupsRes, appsRes, wagesRes] = await Promise.all([
    supabase.from("swap_entries").select(SWAP_COLUMNS).neq("status", "rejected").or(`debtor_id.eq.${userId},creditor_id.eq.${userId}`).order("created_at", { ascending: false }).limit(500),
    supabase.from("swap_group_members").select("group_id, g:swap_groups(id, name)").eq("user_id", userId),
    supabase.from("applications").select("status, job:jobs!inner(id, job_type, work_date, pay_kind, owner_id)").eq("worker_id", userId).in("status", ["pending", "chosen"]).neq("job.pay_kind", "tien"),
    supabase.from("jobs").select("wage_amount").eq("wage_unit", "ngay").not("wage_amount", "is", null).ilike("commune", profile!.commune ?? "").gte("work_date", todayVN(-90)).limit(200),
  ]);
  const entries = (entriesRes.data ?? []) as SwapEntry[];
  const { rows, owedToMe, iOwe } = balances(userId, entries);

  const hamletPeople: Person[] = hamlet
    ? (((await supabase.from("profiles").select("id, full_name").eq("hamlet_id", hamlet.id).eq("is_banned", false).neq("id", userId).not("full_name", "is", null).order("full_name").limit(300)).data ?? []) as Person[])
    : [];
  const otherIds = [...new Set(entries.flatMap((e) => [e.debtor_id, e.creditor_id]).filter((x) => x !== userId))];
  const missing = otherIds.filter((id) => !hamletPeople.some((p) => p.id === id));
  const extra: Person[] = missing.length ? (((await supabase.from("profiles").select("id, full_name").in("id", missing)).data ?? []) as Person[]) : [];
  const people = [...hamletPeople, ...extra];
  const nameOf = (id: string) => people.find((p) => p.id === id)?.full_name ?? "Bà con";

  // Tin đổi công đang mở của người mình đang nợ: nhắc qua phụ lại
  const owe = rows.filter((r) => r.net < 0);
  const { data: openSwap } = owe.length
    ? await supabase.from("jobs").select("id, job_type, work_date, owner_id").in("owner_id", owe.map((r) => r.other)).neq("pay_kind", "tien").eq("status", "open").gte("work_date", todayVN()).order("work_date").limit(5)
    : { data: [] };

  const wages = ((wagesRes.data ?? []) as { wage_amount: number }[]).map((w) => w.wage_amount).sort((a, b) => a - b);
  const wage = wages.length ? wages[Math.floor(wages.length / 2)] : null;

  const pendingForMe = entries.filter((e) => e.status === "pending" && e.created_by !== userId);
  const pendingByMe = entries.filter((e) => e.status === "pending" && e.created_by === userId);
  const groups = ((groupsRes.data ?? []) as unknown as { group_id: string; g: { id: string; name: string } | null }[]).filter((g) => g.g);
  const myApps = (appsRes.data ?? []) as unknown as { status: string; job: { id: string; job_type: string; work_date: string; owner_id: string } }[];
  const jobLabel = (t: string) => SKILLS.find((s) => s.value === t)?.label ?? "Việc đồng áng";
  const pendingText = (e: SwapEntry) => {
    const other = e.debtor_id === userId ? e.creditor_id : e.debtor_id;
    if (e.kind === "tra_tien") return e.debtor_id === userId ? `Mình trả ${nameOf(other)} ${Number(e.amount).toLocaleString("vi-VN")}đ thay ${fmtDays(e.days)} công` : `${nameOf(other)} trả mình ${Number(e.amount).toLocaleString("vi-VN")}đ thay ${fmtDays(e.days)} công`;
    return e.debtor_id === userId ? `Mình nợ ${nameOf(other)} ${fmtDays(e.days)} công` : `${nameOf(other)} nợ mình ${fmtDays(e.days)} công`;
  };

  return (
    <div className="flex flex-col gap-5 pt-1">
      <div>
        <Link href="/cua-toi" className="back">‹ Của tôi</Link>
        <h1 className="mt-1 text-3xl font-extrabold text-brand">Sổ đổi công</h1>
        <p className="text-stone-600">Đổi công với bà con{hamlet ? ` ${hamlet.name}` : ""}: tính bằng công (ngày làm), không giữ tiền.</p>
      </div>

      {!hamlet && (
        <Link href="/ap/chon?ve=/van-cong" className="rounded-2xl bg-amber-50 p-4 text-lg text-amber-950">
          Chọn ấp nhà mình để đổi công với bà con trong ấp <b className="text-brand underline">Chọn ấp ›</b>
        </Link>
      )}

      <div className="grid grid-cols-2 gap-3" data-testid="swap-totals">
        <div className="rounded-2xl bg-mint p-3">
          <p className="text-brand-dark">Bà con nợ mình</p>
          <p className="text-3xl font-extrabold text-brand-dark">{fmtDays(owedToMe)} công</p>
        </div>
        <div className="rounded-2xl bg-amber-100 p-3">
          <p className="text-amber-900">Mình nợ bà con</p>
          <p className="text-3xl font-extrabold text-amber-900">{fmtDays(iOwe)} công</p>
        </div>
      </div>

      {(openSwap ?? []).map((j) => {
        const r = owe.find((x) => x.other === j.owner_id)!;
        return (
          <div key={j.id} className="flex flex-col gap-2 rounded-2xl border-2 border-brand p-3" data-testid="swap-reminder">
            <p className="text-lg leading-snug font-bold">
              {nameOf(j.owner_id)} đang cần người {jobLabel(j.job_type).toLowerCase()} ngày {formatDateVN(j.work_date)}, đổi công. Mình đang nợ {fmtDays(-r.net)} công.
            </p>
            <div className="flex gap-2">
              <Link href={`/viec/${j.id}`} className="btn-primary flex-1">Qua phụ</Link>
              <a href={`#tra-${j.owner_id}`} className="btn-soft flex-1">Trả tiền</a>
            </div>
          </div>
        );
      })}

      {pendingForMe.length > 0 && (
        <section className="flex flex-col gap-2" data-testid="swap-pending">
          <h2 className="text-lg font-extrabold">Chờ mình xác nhận</h2>
          {pendingForMe.map((e) => (
            <div key={e.id} className="rounded-2xl bg-amber-50 p-3">
              <p className="font-bold">{pendingText(e)}</p>
              <p className="text-sm text-stone-600">{[e.task, formatDateVN(e.worked_on)].filter(Boolean).join(", ")}</p>
              <div className="mt-2 flex gap-2">
                <form action={confirmSwap} className="flex-1">
                  <input type="hidden" name="id" value={e.id} />
                  <input type="hidden" name="ok" value="1" />
                  <button className="btn-primary">Đúng rồi</button>
                </form>
                <form action={confirmSwap} className="flex-1">
                  <input type="hidden" name="id" value={e.id} />
                  <input type="hidden" name="ok" value="0" />
                  <button className="btn-soft w-full">Chưa đúng</button>
                </form>
              </div>
            </div>
          ))}
        </section>
      )}

      <section className="flex flex-col" data-testid="swap-rows">
        {rows.length === 0 && pendingByMe.length === 0 && (
          <p className="rounded-2xl bg-stone-50 p-4 text-stone-700">
            Sổ còn trống. Đăng việc chọn “Đổi công”, hoặc ghi tay bên dưới khi bà con qua giúp nhau.
          </p>
        )}
        {rows.map((r) => {
          const tone = r.net > 0 ? "bg-mint text-brand-dark" : r.net < 0 ? "bg-amber-100 text-amber-900" : "bg-stone-100 text-stone-600";
          const badge = r.net > 0 ? `Nợ mình ${fmtDays(r.net)}` : r.net < 0 ? `Mình nợ ${fmtDays(-r.net)}` : "Hết nợ";
          return (
            <div key={r.other} id={`tra-${r.other}`} className="border-b border-stone-100 py-3">
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-stone-100 text-lg font-extrabold text-brand-dark" aria-hidden>
                  {initial(nameOf(r.other))}
                </span>
                <span className="min-w-0 flex-1">
                  <Link href={`/nguoi/${r.other}`} className="block text-lg font-bold">{nameOf(r.other)}</Link>
                  <span className="text-sm text-stone-600">
                    {r.last.kind === "tra_tien" ? "Trả tiền" : r.last.task ?? "Làm giúp"}, {formatDateVN(r.last.worked_on)}
                  </span>
                </span>
                <span className={`shrink-0 rounded-xl px-2.5 py-1 font-extrabold whitespace-nowrap ${tone}`}>{badge}</span>
              </div>
              {r.net < 0 && (
                <details className="mt-1">
                  <summary className="cursor-pointer py-1 font-semibold text-brand underline">Trả tiền thay công</summary>
                  <PayForm other={r.other} days={-r.net} wage={wage} />
                </details>
              )}
            </div>
          );
        })}
        {pendingByMe.map((e) => (
          <div key={e.id} className="flex items-center gap-3 border-b border-stone-100 py-3 text-stone-600">
            <span className="min-w-0 flex-1">
              {pendingText(e)}<span className="text-sm">, chờ xác nhận</span>
            </span>
            <form action={cancelSwap}>
              <input type="hidden" name="id" value={e.id} />
              <button className="min-h-11 px-2 underline">Huỷ</button>
            </form>
          </div>
        ))}
        <p className="mt-2 text-sm text-stone-600">Việc đổi công xong thì app tự ghi. Ghi tay thì người kia bấm xác nhận. Trả bằng tiền thì tự ghi vào Sổ thu chi.</p>
      </section>

      {myApps.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-extrabold">Việc đổi công mình đã nhận</h2>
          {myApps.map((a) => (
            <Link key={a.job.id} href={`/viec/${a.job.id}`} className="rounded-2xl bg-stone-50 p-3">
              <b>{jobLabel(a.job.job_type)} cho {nameOf(a.job.owner_id)}</b>
              <span className="block text-sm text-stone-600">
                {formatDateVN(a.job.work_date)}, {a.status === "chosen" ? <><Ico e="✅" /> Đã hẹn</> : "Chưa hẹn"}
              </span>
            </Link>
          ))}
        </section>
      )}

      {hamlet && (
        <details className="card">
          <summary className="cursor-pointer text-lg font-extrabold text-brand"><Ico e="✍" /> Ghi tay một lần đổi công</summary>
          <div className="mt-3">
            <AddSwapForm people={people.map((p) => ({ id: p.id, name: p.full_name ?? "Bà con" }))} />
          </div>
        </details>
      )}

      {hamlet && (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-extrabold">Nhóm đổi công xoay vòng</h2>
          {groups.map((g) => (
            <Link key={g.group_id} href={`/van-cong/nhom/${g.group_id}`} className="flex min-h-13 items-center justify-between rounded-2xl bg-mint px-4 font-bold text-brand-dark">
              <Ico e="🤝" /> {g.g!.name} <span aria-hidden>›</span>
            </Link>
          ))}
          <Link href="/van-cong/nhom/moi" className="flex min-h-13 items-center justify-center rounded-2xl border-2 border-dashed border-brand font-bold text-brand">
            ＋ Lập nhóm đổi công
          </Link>
          {profile!.role === "farmer" && (
            <Link href="/dang-viec?tra=doi-cong" className="btn-soft">Đăng việc đổi công</Link>
          )}
        </section>
      )}
    </div>
  );
}

export default function SwapPage() {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <SwapContent />
      </Suspense>
      <AppNav />
    </>
  );
}
