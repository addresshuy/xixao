import { Ico } from "@/components/ico";
import Link from "next/link";
import type { ForPerson } from "@/lib/help";

/** Ô "Đang đăng cho: Cô Sáu" ở đầu form đăng việc / đăng bán, kèm chọn số để người xem gọi. */
export function ForPersonBox({ person, back }: { person: ForPerson; back: string }) {
  return (
    <fieldset className="rounded-2xl border-2 border-amber-400 bg-amber-50 p-4" data-testid="for-person">
      <input type="hidden" name="for_person" value={person.id} />
      <legend className="sr-only">Đăng giúp</legend>
      <p className="text-lg font-bold"><Ico e="🤝" /> Đang đăng cho: {person.name}</p>
      <p className="text-stone-700">Tin hiện “bạn đăng giúp {person.name}”. Bạn vẫn là người chọn người làm, trả lời người mua.</p>
      <p className="mt-2 font-semibold">Người xem tin gọi ai?</p>
      <div className="mt-1 flex flex-col gap-2">
        <label className="flex min-h-12 items-center gap-3 rounded-xl bg-white px-3">
          <input type="radio" name="for_contact" value="me" defaultChecked className="h-5 w-5" /> Gọi tôi
        </label>
        <label className={`flex min-h-12 items-center gap-3 rounded-xl bg-white px-3 ${person.phone ? "" : "opacity-50"}`}>
          <input type="radio" name="for_contact" value="person" disabled={!person.phone} className="h-5 w-5" />
          Gọi thẳng {person.name}{person.phone ? ` (${person.phone})` : " (chưa có số)"}
        </label>
      </div>
      <Link href={back} className="mt-2 inline-block text-brand underline">Đăng cho chính tôi</Link>
    </fieldset>
  );
}
