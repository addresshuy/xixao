"use client";

import { Ico } from "@/components/ico";
import { DateQuick } from "@/components/date-quick";
import { Review, type ReviewRow } from "@/components/review";
import { ForPersonBox } from "@/components/for-person-box";
import type { ForPerson } from "@/lib/help";

import { startTransition, useState } from "react";
import { useFormAction } from "@/lib/use-form-action";
import { LocationPicker } from "@/components/location-picker";
import { formatDateFull, SKILLS } from "@/lib/constants";
import { lunarShort } from "@/lib/lunar";
import { formatWage, parseWageInput, WAGE_UNITS } from "@/lib/wage";
import { PAY_KINDS } from "@/lib/xom";
import Link from "next/link";
import { createJob, type JobFormState } from "./actions";
import { VoiceTextarea } from "./voice-input";
import { addChore, EXTRA_CHORES } from "@/lib/job-note";

export function JobForm({
  defaultCommune,
  defaultLat,
  defaultLng,
  defaultType,
  defaultDate,
  defaultWorkers,
  today,
  plotId = null,
  tasks = [],
  defaultWage = null,
  hamletName = null,
  defaultPay = "tien",
  forPerson = null,
}: {
  defaultCommune: string;
  defaultLat: number | null;
  defaultLng: number | null;
  defaultType: string | null;
  defaultDate: string;
  defaultWorkers: number;
  today: string;
  plotId?: string | null;
  tasks?: { key: string; title: string; dateLabel: string }[];
  /** Tiền công lần đăng trước (ngàn đồng), điền sẵn cho nhanh. */
  defaultWage?: number | null;
  /** Ấp của người đăng: có ấp mới đăng việc đổi công được. */
  hamletName?: string | null;
  defaultPay?: string;
  /** Đăng giúp cô chú (?cho=id). */
  forPerson?: ForPerson | null;
}) {
  const [state, action, pending] = useFormAction<JobFormState>(createJob, null);
  const [workers, setWorkers] = useState(defaultWorkers);
  const [pay, setPay] = useState(hamletName ? defaultPay : "tien");
  const [extra, setExtra] = useState("");
  const [wage, setWage] = useState(defaultWage != null ? String(defaultWage) : "");
  const [unit, setUnit] = useState<string>("ngay");
  const [rows, setRows] = useState<ReviewRow[] | null>(null);
  const parsed = parseWageInput(wage);
  const read = typeof parsed === "number" ? formatWage(parsed, unit) : null;
  const fromPlan = tasks.length > 0;
  const skill = SKILLS.find((s) => s.value === defaultType);
  const readBack = (fd: FormData): ReviewRow[] => {
    const get = (k: string) => String(fd.get(k) ?? "").trim();
    const date = get("work_date");
    const kind = get("pay_kind");
    const picked = tasks.filter((t) => fd.getAll("task_keys").includes(t.key)).map((t) => t.title);
    const money = kind === "doi_cong" ? null : read ? `${read.amount} ${read.unit}` : "Thoả thuận qua điện thoại";
    return [
      { label: "Đăng giúp", value: forPerson?.name },
      { label: "Làm việc gì", value: picked.length ? picked.join(", ") : SKILLS.find((s) => s.value === get("job_type"))?.label, big: true },
      { label: "Ngày làm", value: date ? `${formatDateFull(date)} (${lunarShort(date)})` : null },
      { label: "Cần", value: `${get("workers_needed")} người` },
      { label: "Trả công", value: kind === "tien" ? money : ["Đổi công, một ngày làm là một công", kind === "ca_hai" ? money : null].filter(Boolean).join("\n") },
      { label: "Ghi thêm về tiền công", value: kind === "doi_cong" ? null : get("wage_note") },
      { label: "Chỗ làm", value: get("commune") },
      { label: "Ghi chú", value: get("note") },
    ];
  };
  const typeGrid = (
    <div className="grid grid-cols-3 gap-2">
      {SKILLS.map((s) => (
        <label
          key={s.value}
          className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border border-stone-200 bg-white px-1 py-3 text-center has-[:checked]:border-brand has-[:checked]:bg-mint"
        >
          <input type="radio" name="job_type" value={s.value} className="sr-only" required defaultChecked={defaultType === s.value} />
          <span className="text-4xl"><Ico e={s.icon} /></span>
          <span className="font-semibold leading-tight">{s.label}</span>
        </label>
      ))}
    </div>
  );

  return (
    <form
      action={action}
      onSubmit={(e) => {
        // Gửi qua startTransition để React không xoá dữ liệu đã nhập khi server báo lỗi.
        e.preventDefault();
        const formData = new FormData(e.currentTarget);
        if (!rows) return setRows(readBack(formData));
        startTransition(() => action(formData));
      }}
    >
      {rows && <Review rows={rows} submit="Đăng việc" pending={pending} error={state?.error} onEdit={() => setRows(null)} />}
      <div hidden={!!rows} className="flex flex-col gap-6 [&[hidden]]:hidden">
      {forPerson && <ForPersonBox person={forPerson} back="/dang-viec" />}
      {plotId && <input type="hidden" name="plot_id" value={plotId} />}
      {tasks.length > 0 && (
        <fieldset className="rounded-2xl bg-amber-50 p-4">
          <legend className="sr-only">Các việc trong tin này</legend>
          <p className="text-lg font-bold"><Ico e="📋" /> Người làm sẽ làm {tasks.length > 1 ? `${tasks.length} việc` : "việc"} này</p>
          <p className="text-stone-600">Bỏ chọn việc nào không cần thuê.</p>
          <ul className="mt-2 flex flex-col gap-2">
            {tasks.map((t) => (
              <li key={t.key}>
                <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl bg-white px-3 py-2">
                  <input type="checkbox" name="task_keys" value={t.key} defaultChecked className="h-6 w-6 accent-green-700" />
                  <span className="min-w-0 flex-1">
                    <b className="block leading-tight">{t.title}</b>
                    <span className="text-stone-600">{t.dateLabel}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          {tasks.length > 1 && (
            <p className="mt-2 text-sm text-stone-600">Ngày làm điền sẵn là ngày của việc sớm nhất. Làm nhiều ngày thì ghi thêm bên dưới.</p>
          )}
          <label className="mt-4 block text-lg font-bold" htmlFor="note">Ghi thêm việc phát sinh (nếu có)</label>
          <p className="text-stone-600">Để người xem tin hình dung được công việc. Bấm để thêm nhanh:</p>
          <div className="mt-2 flex flex-wrap gap-2" data-testid="extra-chores">
            {EXTRA_CHORES.map((c) => (
              <button
                key={c}
                type="button"
                className="min-h-11 rounded-full bg-white px-4 font-semibold text-brand-dark border border-stone-200"
                onClick={() => setExtra((v) => addChore(v, c))}
              >
                + {c}
              </button>
            ))}
          </div>
          <div className="mt-2">
            <VoiceTextarea id="note" name="note" aria-label="Ghi thêm việc" value={extra} onValueChange={setExtra} placeholder="Ví dụ: tưới nước sau khi thắp đèn, mang theo bình xịt" />
          </div>
          <details className="mt-3">
            <summary className="cursor-pointer py-2 text-stone-700">
              Loại việc: <b>{skill ? skill.label : "chưa chọn"}</b>. <span className="text-brand underline">Đổi</span>
            </summary>
            <p className="mb-2 text-sm text-stone-600">Dùng để báo cho người làm có nghề này.</p>
            {typeGrid}
          </details>
        </fieldset>
      )}
      {!fromPlan && (
        <fieldset>
          <legend className="label">Làm việc gì?</legend>
          {typeGrid}
        </fieldset>
      )}

      <div>
        <label className="label" htmlFor="work_date">Ngày nào làm?</label>
        <DateQuick label="Ngày làm" id="work_date" name="work_date" today={today} defaultValue={defaultDate} required />
      </div>

      <div>
        <span className="label">Cần mấy người?</span>
        <div className="flex items-center gap-3">
          <button type="button" className="h-14 w-20 shrink-0 rounded-2xl bg-brand text-3xl text-white" onClick={() => setWorkers((n) => Math.max(1, n - 1))} aria-label="Bớt 1 người">−</button>
          <input name="workers_needed" aria-label="Số người cần" type="number" min={1} max={100} inputMode="numeric" className="input text-center text-2xl font-bold" value={workers} onChange={(e) => setWorkers(Math.max(1, Number(e.target.value) || 1))} />
          <button type="button" className="h-14 w-20 shrink-0 rounded-2xl bg-brand text-3xl text-white" onClick={() => setWorkers((n) => Math.min(100, n + 1))} aria-label="Thêm 1 người">+</button>
        </div>
      </div>

      <fieldset>
        <legend className="label">Trả công sao?</legend>
        {hamletName ? (
          <>
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Trả công bằng gì">
              {PAY_KINDS.map((k) => (
                <label key={k.value} className="flex min-h-18 cursor-pointer flex-col items-center justify-center rounded-2xl border border-stone-200 bg-white p-2 text-center has-[:checked]:border-brand has-[:checked]:bg-mint">
                  <input type="radio" name="pay_kind" value={k.value} checked={pay === k.value} onChange={() => setPay(k.value)} className="sr-only" />
                  <span className="text-lg font-extrabold">{k.label}</span>
                  <span className="text-sm text-stone-600">{k.sub}</span>
                </label>
              ))}
            </div>
            {pay !== "tien" && (
              <p className="mt-2 rounded-2xl bg-amber-50 p-3 text-amber-950" data-testid="swap-hint">
                Ai qua làm thì mình nợ người đó <b>1 công mỗi ngày</b>, ghi vào Sổ đổi công. Sau này mình qua phụ lại, hoặc trả tiền.
                <br />
                <b>Tin đổi công chỉ hiện cho bà con trong {hamletName}.</b>
              </p>
            )}
          </>
        ) : (
          <p className="rounded-2xl bg-stone-50 p-3 text-stone-700">
            <input type="hidden" name="pay_kind" value="tien" />
            Trả bằng tiền. Muốn đổi công với bà con trong ấp?{" "}
            <Link href="/ap/chon" className="font-semibold text-brand underline">Chọn ấp nhà mình</Link>
          </p>
        )}
      </fieldset>

      <fieldset hidden={pay === "doi_cong"}>
        <legend className="label">Tiền công</legend>
        <div className="flex items-center gap-2">
          <input
            id="wage_amount"
            name="wage_amount"
            aria-label="Tiền công (ngàn đồng)"
            inputMode="decimal"
            className="input text-2xl font-bold"
            placeholder="350"
            aria-describedby="wage_hint"
            value={wage}
            onChange={(e) => setWage(e.target.value)}
          />
          <span className="shrink-0 text-lg font-semibold">ngàn đồng</span>
        </div>
        <p id="wage_hint" className={`mt-2 ${read ? "rounded-2xl bg-mint p-3 text-brand-dark" : "text-stone-600"}`} aria-live="polite">
          {read ? <>Trả <b>{read.amount}</b> {read.unit}</> : "Gõ 350 là 350.000đ. Để trống nếu muốn thoả thuận qua điện thoại."}
        </p>
        <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label="Tính theo">
          {WAGE_UNITS.map((u) => (
            <label key={u.value} className="cursor-pointer rounded-full bg-mint px-4 py-2 font-semibold text-brand-dark has-[:checked]:bg-brand has-[:checked]:text-white">
              <input type="radio" name="wage_unit" value={u.value} checked={unit === u.value} onChange={() => setUnit(u.value)} className="sr-only" />
              {u.value === "tron_goi" ? "Trọn gói" : `Một ${u.label}`}
            </label>
          ))}
        </div>
        <input name="wage_note" aria-label="Ghi thêm về tiền công" className="input mt-2" placeholder="Ghi thêm: bao cơm trưa, trả cuối ngày..." maxLength={100} />
      </fieldset>

      <div>
        <label className="label" htmlFor="commune">Ở xã nào?</label>
        <input id="commune" name="commune" className="input" defaultValue={defaultCommune} required />
      </div>

      <LocationPicker
        defaultLat={defaultLat}
        defaultLng={defaultLng}
        title="Chỗ làm việc"
        hint="Mặc định là vị trí trong hồ sơ. Chọn trên bản đồ nếu ruộng cần làm ở chỗ khác."
      />

      {!fromPlan && (
        <div>
          <span className="label">Ghi chú (bấm <Ico e="🎤" /> để nói)</span>
          <VoiceTextarea name="note" aria-label="Ghi chú" placeholder="Ví dụ: 3 công lúa, có bao cơm trưa" />
        </div>
      )}

      <button className="btn-primary" disabled={pending}>
        Xem lại rồi đăng
      </button>
      </div>
    </form>
  );
}
