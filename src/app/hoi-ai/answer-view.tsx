import { Ico } from "@/components/ico";
import Link from "next/link";
import type { AiAnswer } from "@/lib/ai";
import { PESTS } from "@/lib/pests";
import { findArticle } from "@/lib/wiki";

const CONF = { cao: "bg-red-100 text-red-900", "vừa": "bg-amber-100 text-amber-900", "thấp": "bg-stone-200 text-stone-800" } as const;

/** Câu trả lời của AI, chữ to, chia mục bằng icon. Dùng cho câu vừa hỏi và lịch sử. */
export function AnswerView({ a }: { a: AiAnswer }) {
  const article = !a.off_topic && a.article ? findArticle(a.article) : undefined;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-xl font-semibold leading-snug">{a.summary}</p>
      {!a.off_topic && a.likely.length > 0 && (
        <ul className="flex flex-col gap-2">
          {a.likely.map((l) => {
            const [crop, key] = l.handbook.split("/");
            const pest = l.handbook ? PESTS.find((p) => p.crop === crop && p.key === key) : undefined;
            return (
              <li key={l.name} className="flex items-center gap-3 rounded-2xl bg-white p-3 border border-stone-200">
                <span className="text-3xl" aria-hidden>{pest?.icon ?? <Ico e="🔎" />}</span>
                <span className="min-w-0 flex-1">
                  <b className="block text-lg leading-tight">{l.name}</b>
                  <span className={`mt-1 inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-sm font-semibold ${CONF[l.confidence] ?? CONF["thấp"]}`}>khả năng {l.confidence}</span>
                </span>
                {pest && (
                  <Link href={`/so-tay/${pest.crop}/${pest.key}`} className="shrink-0 rounded-xl bg-green-50 px-3 py-2 font-semibold text-green-800"><Ico e="📖" /> Xem</Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {a.do_now.length > 0 && (
        <section className="rounded-2xl bg-amber-50 p-4">
          <h3 className="text-lg font-bold"><Ico e="✅" /> Làm ngay</h3>
          <ul className="mt-1 flex list-disc flex-col gap-1 pl-6 text-lg">{a.do_now.map((s) => <li key={s}>{s}</li>)}</ul>
        </section>
      )}
      {a.prevent.length > 0 && (
        <section className="rounded-2xl bg-green-50 p-4">
          <h3 className="text-lg font-bold"><Ico e="🛡" /> Phòng lần sau</h3>
          <ul className="mt-1 flex list-disc flex-col gap-1 pl-6 text-lg">{a.prevent.map((s) => <li key={s}>{s}</li>)}</ul>
        </section>
      )}
      {article && (
        <Link href={`/so-tay/bai/${article.slug}`} className="flex items-center gap-3 rounded-2xl bg-white p-3 border border-stone-200">
          <span className="text-3xl" aria-hidden><Ico e={article.icon} /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm text-stone-600"><Ico e="📖" /> Đọc thêm trong sổ tay</span>
            <b className="block text-lg leading-tight">{article.title}</b>
          </span>
        </Link>
      )}
      {a.see_expert && <p className="rounded-2xl bg-red-50 p-4 text-lg text-red-950"><Ico e="☎" /> {a.see_expert}</p>}
      {a.need_spray && (
        <Link href="/dang-viec?loai=phun_thuoc" className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-amber-100 px-3 text-lg font-bold text-amber-900">
          <Ico e="👥" /> Thuê người phun thuốc
        </Link>
      )}
      {!a.off_topic && (
        <Link href="/bang-tin/dang?loai=hoi" className="btn-soft text-center"><Ico e="🙋" /> Chưa chắc? Hỏi bà con trong xóm</Link>
      )}
      <p className="text-sm text-stone-600">AI có thể đoán sai. Đọc kỹ nhãn thuốc; bệnh nặng thì hỏi cán bộ khuyến nông.</p>
    </div>
  );
}
