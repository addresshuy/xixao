"use client";

import { Check } from "lucide-react";
import { startTransition, useState } from "react";
import { DateQuick } from "@/components/date-quick";
import { Ico } from "@/components/ico";
import { formatVND } from "@/lib/money";
import { useFormAction } from "@/lib/use-form-action";
import { checkOffer, type OfferState } from "../../actions";
import { Pick } from "../../chot/deal-form";
import { PriceInput, QtyInput } from "../../form-parts";

type Tab = "hen" | "dat" | "khong";

/** Bên mua: hẹn coi hàng, coi rồi thì ghi đạt hay chưa từng yêu cầu, chốt giá hoặc nói rõ vì sao không nhận. */
export function CheckPanel({ id, today, price, kg, date, booked, needs, standard, truck }: { id: string; today: string; price: number; kg: number; date: string; booked: boolean; needs: { value: string; label: string }[]; standard: string | null; truck: "buyer" | "farmer" }) {
  const [tab, setTab] = useState<Tab>(booked ? "dat" : "hen");
  const [state, action, pending] = useFormAction<OfferState>(checkOffer, null);
  const [farm, setFarm] = useState<"1" | "0">("1");
  const [miss, setMiss] = useState<string[]>([]);
  const [who, setWho] = useState(truck);
  const ton = kg >= 1000;
  return (
    <section className="flex flex-col gap-4 rounded-3xl border border-brand bg-white p-4" data-testid="check-panel">
      <h2 className="text-2xl leading-tight font-extrabold text-brand">{booked ? "Coi hàng rồi, bạn thấy sao?" : "Bạn tính sao với lô này?"}</h2>
      <Pick<Tab> label="Bước kế tiếp" value={tab} onPick={setTab} options={[{ v: "hen", t: booked ? "Đổi ngày" : "Hẹn coi" }, { v: "dat", t: "Chốt giá" }, { v: "khong", t: "Không nhận" }]} />
      <form
        key={tab}
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          startTransition(() => action(fd));
        }}
        className="flex flex-col gap-4"
      >
        <input type="hidden" name="offer_id" value={id} />
        <input type="hidden" name="act" value={tab} />
        {tab === "hen" && (
          <>
            <div>
              <span className="label">Coi hàng ngày nào?</span>
              <DateQuick label="Ngày coi hàng" id="check_on" name="check_on" today={today} defaultValue={today} required />
            </div>
            <Pick label="Coi hàng ở đâu" name="at_farm" value={farm} onPick={setFarm} options={[{ v: "1", t: "Tôi tới ruộng" }, { v: "0", t: "Đem mẫu tới tôi" }]} />
            <input name="note" className="input" maxLength={300} placeholder="Ví dụ: khoảng 7 giờ sáng" aria-label="Dặn thêm" />
          </>
        )}
        {tab !== "hen" && needs.length > 0 && (
          <fieldset>
            <legend className="label">Hàng có đạt không? Chạm để đổi</legend>
            <div className="flex flex-col gap-2">
              {needs.map((n) => {
                const bad = miss.includes(n.value);
                return (
                  <button key={n.value} type="button" aria-pressed={!bad} data-testid="check-item" onClick={() => setMiss((c) => (bad ? c.filter((x) => x !== n.value) : [...c, n.value]))} className={`flex min-h-13 items-center justify-between rounded-2xl border px-4 text-left font-semibold ${bad ? "border-red-300 bg-red-50 text-red-800" : "border-brand bg-mint text-brand-dark"}`}>
                    {n.label} <b>{bad ? "Chưa đạt" : "Đạt"}</b>
                    {bad && <input type="hidden" name="miss" value={n.value} />}
                  </button>
                );
              })}
            </div>
          </fieldset>
        )}
        {tab !== "hen" && standard && <p className="text-stone-700"><Ico e="📏" /> Bạn đã ghi: {standard}</p>}
        {tab === "dat" && (
          <>
            <PriceInput name="price" label="Chốt giá nào?" defaultValue={price} hint={`Chủ ruộng muốn bán ${formatVND(price)}. Đổi giá thì họ phải bấm đồng ý mới chốt.`} />
            <QtyInput label="Lấy bao nhiêu?" defaultValue={ton ? String(Math.round(kg / 100) / 10).replace(".", ",") : kg} defaultTon={ton} />
            <div>
              <span className="label">Ngày lấy hàng</span>
              <DateQuick label="Ngày lấy hàng" id="pickup_date" name="pickup_date" today={today} defaultValue={date < today ? today : date} required />
            </div>
            <Pick label="Ai lo xe chở" name="truck" value={who} onPick={setWho} options={[{ v: "buyer", t: "Tôi tới lấy" }, { v: "farmer", t: "Chủ ruộng chở" }]} />
            <input name="note" className="input" maxLength={300} placeholder="Nhận xét về hàng (không bắt buộc)" aria-label="Nhận xét về hàng" />
          </>
        )}
        {tab === "khong" && (
          <label>
            <span className="label">Vì sao không nhận?</span>
            <textarea name="note" rows={2} maxLength={300} className="input" placeholder="Ví dụ: củ nhỏ, lá vàng nhiều" />
            <span className="text-stone-600">Chủ ruộng thấy lời này để lần sau làm tốt hơn.</span>
          </label>
        )}
        {state?.msg && <p role="status" className={state.ok ? "rounded-2xl bg-mint p-3 font-semibold text-brand-dark" : "font-semibold text-red-700"}>{state.msg}</p>}
        <button className="btn-primary" disabled={pending}><Check aria-hidden className="h-6 w-6" /> {pending ? "Đang gửi..." : tab === "hen" ? "Hẹn ngày coi hàng" : tab === "dat" ? "Chốt giá này" : "Báo không nhận"}</button>
      </form>
    </section>
  );
}
