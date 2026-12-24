"use client";

import { Ico } from "@/components/ico";
import { startTransition, useEffect, useRef, useState } from "react";
import { formatVND } from "@/lib/money";
import { useFormAction } from "@/lib/use-form-action";
import { parseVarietyForm, type Variety, type VarietyErrors } from "@/lib/variety";
import { removeVariety, updateVariety, type VarietyFormState } from "../actions";

type Props = { plotId: string; cropLabel: string; traitHints: string[]; dishHints: string[]; variety: Variety | null };

function Chips({ items, tone }: { items: string[]; tone: string }) {
  return (
    <ul className="mt-1 flex flex-wrap gap-2">
      {items.map((t) => (
        <li key={t} className={`rounded-full px-3 py-1 font-semibold ${tone}`}>
          {t}
        </li>
      ))}
    </ul>
  );
}

/** Giống đang trồng: tên, công ty, đặc điểm, món ngon, giá giống. */
export function VarietyCard(p: Props) {
  const { variety } = p;
  const [editing, setEditing] = useState(!variety);
  const [saved, setSaved] = useState(false);
  const [asking, setAsking] = useState(false);
  const [removeState, remove, removing] = useFormAction<VarietyFormState>(async (prev, fd) => {
    const r = await removeVariety(prev, fd);
    if (r?.ok) {
      setAsking(false);
      setSaved(false);
      setEditing(true);
    }
    return r;
  }, null);

  return (
    <section className="rounded-2xl bg-white p-4 border border-stone-200">
      {saved && <p className="mb-3 rounded-xl bg-green-50 p-3 font-semibold text-green-900" role="status"><Ico e="✅" /> Đã lưu giống</p>}
      {variety ? (
        <>
          <h3 className="text-2xl font-bold leading-tight">{variety.name}</h3>
          {variety.company && <p className="text-stone-700"><Ico e="🏷" /> {variety.company}</p>}
          {variety.traits.length > 0 && (
            <div className="mt-3">
              <p className="font-semibold">Đặc điểm</p>
              <Chips items={variety.traits} tone="bg-green-50 text-green-900" />
            </div>
          )}
          {variety.dishes.length > 0 && (
            <div className="mt-3">
              <p className="font-semibold">Món ngon</p>
              <Chips items={variety.dishes} tone="bg-orange-50 text-orange-900" />
            </div>
          )}
          {variety.seed_price != null && (
            <p className="mt-3 text-lg">
              <Ico e="💵" /> Giá giống: <b>{formatVND(variety.seed_price)}</b>
              {variety.seed_qty ? ` / ${variety.seed_qty}` : ""}
            </p>
          )}
        </>
      ) : (
        <p className="text-stone-700">Ghi lại để mùa sau nhớ. Chỉ cần tên giống là lưu được.</p>
      )}

      {editing ? (
        <VarietyForm
          {...p}
          onSaved={() => {
            setSaved(true);
            setEditing(false);
          }}
        />
      ) : asking ? (
        <form
          className="mt-4 flex flex-col gap-2 rounded-2xl bg-red-50 p-4"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            startTransition(() => remove(fd));
          }}
        >
          <input type="hidden" name="id" value={p.plotId} />
          <p className="font-semibold text-red-900">Xoá giống {variety?.name}?</p>
          {removeState?.error && <p className="text-red-700" role="alert">{removeState.error}</p>}
          <button disabled={removing} className="min-h-13 rounded-full bg-red-700 px-4 font-bold text-white">{removing ? "Đang xoá..." : "Xoá"}</button>
          <button type="button" onClick={() => setAsking(false)} className="btn-soft">Không xoá</button>
        </form>
      ) : (
        <div className="mt-4 flex flex-col gap-2">
          <button
            type="button"
            onClick={() => {
              setSaved(false);
              setEditing(true);
            }}
            className="btn-soft"
          >
            <Ico e="✏" /> Sửa giống
          </button>
          <button type="button" onClick={() => setAsking(true)} className="min-h-12 text-red-700 underline">Xoá giống này</button>
        </div>
      )}
    </section>
  );
}

const Optional = () => <span className="font-normal text-stone-600"> (không bắt buộc)</span>;

function FieldError({ id, text }: { id: string; text?: string }) {
  return text ? <p id={id} className="mt-1 font-semibold text-red-700" role="alert">{text}</p> : null;
}

function VarietyForm({ plotId, cropLabel, traitHints, dishHints, variety, onSaved }: Props & { onSaved: () => void }) {
  const form = useRef<HTMLFormElement>(null);
  const [errors, setErrors] = useState<VarietyErrors>({});
  const draftKey = `xx-giong-${plotId}`;

  const showErrors = (e: VarietyErrors) => {
    setErrors(e);
    const first = Object.keys(e)[0];
    if (first) form.current?.querySelector<HTMLInputElement>(`[name="${first}"]`)?.focus();
  };

  const [state, action, pending] = useFormAction<VarietyFormState>(
    async (prev, fd) => {
      const r = await updateVariety(prev, fd);
      if (r?.fields) showErrors(r.fields);
      if (r?.ok) onSaved();
      return r;
    },
    null,
    // App lên bản mới giữa chừng: cất chữ đang gõ, tải lại xong mở đúng bảng này và điền lại
    (fd) => {
      try {
        sessionStorage.setItem(draftKey, JSON.stringify([...fd].filter(([, v]) => typeof v === "string")));
      } catch {}
      return `${location.pathname}?mo=giong`;
    },
  );

  useEffect(() => {
    let draft: [string, string][] = [];
    try {
      draft = JSON.parse(sessionStorage.getItem(draftKey) ?? "[]");
      sessionStorage.removeItem(draftKey);
    } catch {}
    if (!draft.length) return;
    for (const el of form.current?.querySelectorAll("input") ?? []) {
      const vals = draft.filter(([k]) => k === el.name).map(([, v]) => v);
      if (el.type === "checkbox") el.checked = vals.includes(el.value);
      else if (vals.length) el.value = vals[0];
    }
  }, [draftKey]);

  const groups = [
    { name: "trait", title: "Đặc điểm", options: [...new Set([...traitHints, ...(variety?.traits ?? [])])], picked: variety?.traits, extra: "traits_extra", example: "Ví dụ: giòn, ngọt", on: "has-[:checked]:border-green-700 has-[:checked]:bg-green-50" },
    { name: "dish", title: "Món ngon", options: [...new Set([...dishHints, ...(variety?.dishes ?? [])])], picked: variety?.dishes, extra: "dishes_extra", example: "Ví dụ: xào tỏi, nấu canh", on: "has-[:checked]:border-orange-600 has-[:checked]:bg-orange-50" },
  ];
  const bad = (k: keyof VarietyErrors) => (errors[k] ? { "aria-invalid": true, "aria-describedby": `loi-${k}` } : {});
  const box = (k: keyof VarietyErrors) => `input ${errors[k] ? "border-2 border-red-700" : ""}`;

  return (
    <form
      ref={form}
      noValidate
      className="mt-4 flex flex-col gap-4"
      onChange={(e) => {
        const n = (e.target as unknown as HTMLInputElement).name;
        if (n in errors) setErrors({ ...errors, [n]: undefined });
      }}
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const { errors: found } = parseVarietyForm(fd);
        showErrors(found ?? {});
        if (!found) startTransition(() => action(fd));
      }}
    >
      <input type="hidden" name="id" value={plotId} />
      <div>
        <label htmlFor="v_name" className="font-semibold">Tên giống <span className="text-red-700">(bắt buộc)</span></label>
        <input id="v_name" name="v_name" defaultValue={variety?.name ?? ""} className={`${box("v_name")} mt-1`} placeholder={`Ví dụ: ${cropLabel} Thần Nông`} maxLength={60} required {...bad("v_name")} />
        <FieldError id="loi-v_name" text={errors.v_name} />
      </div>
      <label className="block">
        <span className="font-semibold">Mua ở đâu<Optional /></span>
        <input name="v_company" defaultValue={variety?.company ?? ""} className="input mt-1" placeholder="Tên công ty hoặc chỗ bán" maxLength={80} />
      </label>
      {groups.map((g) => (
        <fieldset key={g.name}>
          <legend className="font-semibold">{g.title}<Optional /></legend>
          {g.options.length > 0 && (
            <>
              <p className="text-stone-700">Chạm để chọn, hoặc gõ thêm ở ô dưới.</p>
              <div className="mt-1 mb-2 flex flex-wrap gap-2">
                {g.options.map((t) => (
                  <label key={t} className={`flex min-h-12 cursor-pointer items-center rounded-full border border-stone-300 px-4 font-semibold ${g.on} has-[:focus-visible]:outline-2`}>
                    <input type="checkbox" name={g.name} value={t} defaultChecked={g.picked?.includes(t)} className="sr-only" />
                    {t}
                  </label>
                ))}
              </div>
            </>
          )}
          <input name={g.extra} aria-label={`${g.title} khác`} className="input mt-1" placeholder={g.example} />
        </fieldset>
      ))}
      <fieldset>
        <legend className="font-semibold">Giá giống<Optional /></legend>
        <div className="mt-1 flex items-center gap-2">
          <input
            name="seed_price"
            inputMode="decimal"
            aria-label="Giá giống, ngàn đồng"
            defaultValue={variety?.seed_price != null ? String(variety.seed_price / 1000).replace(".", ",") : ""}
            className={`${box("seed_price")} min-w-0 flex-1 text-center text-xl font-bold`}
            placeholder="30"
            {...bad("seed_price")}
          />
          <span className="shrink-0 whitespace-nowrap">ngàn, được</span>
          <input name="seed_qty" aria-label="Lượng giống" defaultValue={variety?.seed_qty ?? ""} className={`${box("seed_qty")} min-w-0 flex-1`} placeholder="100 gram" maxLength={30} {...bad("seed_qty")} />
        </div>
        <FieldError id="loi-seed_price" text={errors.seed_price} />
        <FieldError id="loi-seed_qty" text={errors.seed_qty} />
      </fieldset>
      {state?.error && <p className="rounded-xl bg-red-50 p-3 font-semibold text-red-700" role="alert">{state.error}</p>}
      <button className="btn-primary" disabled={pending}>{pending ? "Đang lưu..." : "Lưu giống"}</button>
    </form>
  );
}
