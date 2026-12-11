import { MOODS, type activeMood } from "@/lib/moods";
import { setMood } from "./actions";

const TONE_STYLE = {
  lo: "bg-orange-50 text-orange-900",
  vui: "bg-green-50 text-green-900",
  ranh: "bg-sky-50 text-sky-900",
} as const;

/** "Hôm nay bác thấy sao?": chạm 1 nút là xong, tự ẩn sau 24 giờ. */
export function MoodCard({ mood }: { mood: ReturnType<typeof activeMood> }) {
  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm">
      {mood ? (
        <div className={`flex items-center gap-3 rounded-2xl p-3 ${TONE_STYLE[mood.tone]}`}>
          <span className="text-4xl" aria-hidden>
            {mood.icon}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm">Trạng thái của bạn hôm nay</p>
            <p className="text-lg font-bold leading-tight">{mood.label}</p>
            {mood.note && <p className="mt-1 break-words">“{mood.note}”</p>}
          </div>
        </div>
      ) : (
        <h2 className="text-xl font-bold">Hôm nay bạn thấy sao?</h2>
      )}
      <details className="mt-3" open={!mood}>
        <summary className="cursor-pointer font-semibold text-green-800 underline">{mood ? "Đổi trạng thái" : "Chọn 1 cái"}</summary>
        <form action={setMood} className="mt-3 flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2">
            {MOODS.map((m) => (
              <button
                key={m.value}
                name="mood"
                value={m.value}
                className={`flex min-h-14 items-center gap-2 rounded-xl px-3 py-2 text-left font-semibold leading-tight ${TONE_STYLE[m.tone]} ${
                  mood?.value === m.value ? "ring-2 ring-green-700" : ""
                }`}
              >
                <span className="text-2xl" aria-hidden>
                  {m.icon}
                </span>
                {m.label}
              </button>
            ))}
          </div>
          <label className="block">
            <span className="text-stone-600">Thêm một câu (không bắt buộc), rồi chạm trạng thái ở trên</span>
            <input name="note" maxLength={80} defaultValue={mood?.note ?? ""} className="input mt-1" placeholder="Ví dụ: rầy nâu lên nhiều quá" />
          </label>
          {mood && (
            <button name="mood" value="" className="py-2 text-stone-600 underline">
              Xoá trạng thái
            </button>
          )}
        </form>
      </details>
      <p className="mt-2 text-sm text-stone-600">Người làm thuê thấy trạng thái này trên tin việc của bạn. Tự ẩn sau 24 giờ.</p>
    </section>
  );
}
