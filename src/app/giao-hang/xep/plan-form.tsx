"use client";

import { Check, Search, Truck, User, Users, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { startTransition, useState } from "react";
import { DateQuick } from "@/components/date-quick";
import { TRIP_TIMES } from "@/lib/haul";
import { useFormAction } from "@/lib/use-form-action";
import { planDelivery, type PlanState } from "../actions";

export type Driver = { driver_name: string; driver_phone: string | null };
type Who = "nguoi" | "toi" | "thue";

const CHOICES: { v: Who; t: string; s: string; icon: LucideIcon }[] = [
  { v: "nguoi", t: "Người của mình", s: "Tài xế, nhân viên, xe quen", icon: Users },
  { v: "toi", t: "Tôi tự chở", s: "Bạn chạy xe tới ruộng lấy", icon: User },
  { v: "thue", t: "Thuê xe trên app", s: "Người có xe quanh ruộng gọi cho bạn", icon: Search },
];

export function PlanForm({
  offers,
  replace,
  today,
  date,
  time,
  to,
  hours,
  drivers,
  who: who0,
  name: name0,
  phone: phone0,
}: {
  offers: string[];
  replace: string | null;
  today: string;
  date: string;
  time: string | null;
  to: string;
  hours: string | null;
  drivers: Driver[];
  who: Who | null;
  name: string;
  phone: string;
}) {
  const [state, action, pending] = useFormAction<PlanState>(planDelivery, null);
  const [who, setWho] = useState(who0);
  const [name, setName] = useState(name0);
  const [phone, setPhone] = useState(phone0);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="flex flex-col gap-5"
      aria-label="Xếp người đi lấy hàng"
    >
      {offers.map((id) => <input key={id} type="hidden" name="don" value={id} />)}
      <input type="hidden" name="thay" value={replace ?? ""} />
      <input type="hidden" name="who" value={who ?? ""} />
      <div className="flex flex-col gap-2" role="group" aria-label="Ai đi lấy hàng">
        {CHOICES.map(({ v, t, s, icon: Icon }) => (
          <button key={v} type="button" aria-pressed={who === v} onClick={() => setWho(v)} className={`flex min-h-16 items-center gap-3 rounded-2xl border px-4 py-3 text-left leading-tight ${who === v ? "border-brand bg-brand text-white" : "border-stone-300 bg-white"}`}>
            <Icon aria-hidden className="h-8 w-8 shrink-0" />
            <span><b className="block text-lg leading-tight">{t}</b>{s}</span>
          </button>
        ))}
      </div>

      {who === "nguoi" && (
        <div className="flex flex-col gap-4">
          {drivers.length > 0 && (
            <div>
              <span className="label">Người đã chở cho bạn</span>
              <div className="flex flex-wrap gap-2">
                {drivers.map((d) => {
                  const on = d.driver_name === name && (d.driver_phone ?? "") === phone;
                  return <button key={d.driver_name + d.driver_phone} type="button" aria-pressed={on} onClick={() => { setName(d.driver_name); setPhone(d.driver_phone ?? ""); }} className={`chip ${on ? "bg-brand! text-white!" : ""}`}>{d.driver_name}</button>;
                })}
              </div>
            </div>
          )}
          <label>
            <span className="label text-lg!">Tên người chở</span>
            <input name="driver_name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ví dụ: Anh Nam" maxLength={60} required />
          </label>
          <label>
            <span className="label text-lg!">Số điện thoại người chở</span>
            <input name="driver_phone" type="tel" inputMode="tel" className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="09..." />
          </label>
          <p className="rounded-2xl bg-mint p-3 text-brand-dark">Chủ ruộng nhận tên, số này để biết ai tới lấy. Người chở có dùng app thì được báo, thấy chỗ lấy và số chủ ruộng. Chưa dùng app thì bạn gửi qua Zalo.</p>
        </div>
      )}

      {(who === "nguoi" || who === "toi") && (
        <>
          <div>
            <span className="label text-lg!">Ngày nào đi lấy?</span>
            <DateQuick label="Ngày đi lấy" name="ship_date" today={today} defaultValue={date} required />
          </div>
          <fieldset>
            <legend className="label text-lg!">Giờ nào</legend>
            <div className="flex flex-wrap gap-2">
              {TRIP_TIMES.map((t, i) => (
                <label key={t} className="chip cursor-pointer has-[:checked]:bg-brand has-[:checked]:text-white">
                  <input type="radio" name="ship_time" value={t} defaultChecked={time ? t === time : i === 1} className="sr-only" />
                  {t}
                </label>
              ))}
            </div>
          </fieldset>
          <label>
            <span className="label text-lg!">Chở về đâu?</span>
            <input name="to_place" className="input" defaultValue={to} placeholder="Ví dụ: Kho rau siêu thị An Phú, cổng số 2" maxLength={120} />
            {hours && <span className="mt-1 block text-stone-600">Giờ nhận hàng: {hours}</span>}
          </label>
          {state?.error && <p className="font-semibold text-red-700" role="alert">{state.error}</p>}
          <button className="btn-primary" disabled={pending}><Check aria-hidden className="h-6 w-6" /> {pending ? "Đang lưu..." : "Xong, báo chủ ruộng"}</button>
        </>
      )}
      {who === "thue" && (
        <>
          <p className="rounded-2xl bg-mint p-3 text-brand-dark">App đăng chuyến cho người có xe quanh ruộng. Họ gọi cho bạn, hai bên tự thoả giá chở.</p>
          <Link href={`/xe-cho/dang?giao=${offers.join(",")}${replace ? `&thay=${replace}` : ""}`} className="btn-primary"><Truck aria-hidden className="h-6 w-6" /> Đăng tìm xe</Link>
        </>
      )}
    </form>
  );
}
