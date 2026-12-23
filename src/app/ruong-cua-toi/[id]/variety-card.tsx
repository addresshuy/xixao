import { Ico } from "@/components/ico";
import type { Crop } from "@/lib/crops";
import { formatVND } from "@/lib/money";
import type { Variety } from "@/lib/variety";
import { updateVariety } from "../actions";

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
export function VarietyCard({ plotId, crop, variety }: { plotId: string; crop: Crop; variety: Variety | null }) {
  const traitOpts = [...new Set([...crop.traitHints, ...(variety?.traits ?? [])])];
  const dishOpts = [...new Set([...crop.dishHints, ...(variety?.dishes ?? [])])];
  return (
    <section className="rounded-2xl bg-white p-4 border border-stone-200">
      {variety ? (
        <>
          <p className="text-stone-600"><Ico e="🌱" /> Giống đang trồng</p>
          <h2 className="text-2xl font-bold leading-tight">{variety.name}</h2>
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
        <h2 className="text-xl font-bold"><Ico e="🌱" /> Ghi giống đang trồng</h2>
      )}

      <details className="mt-3" open={!variety}>
        <summary className="cursor-pointer font-semibold text-green-800 underline">{variety ? <><Ico e="✏" /> Sửa giống</> : "Ghi lại để mùa sau nhớ"}</summary>
        <form action={updateVariety} className="mt-3 flex flex-col gap-3">
          <input type="hidden" name="id" value={plotId} />
          <label className="block">
            <span className="font-semibold">Tên giống</span>
            <input name="v_name" defaultValue={variety?.name ?? ""} className="input mt-1" placeholder={`Ví dụ: ${crop.label} Thần Nông`} maxLength={60} />
          </label>
          <label className="block">
            <span className="font-semibold">Công ty / nơi mua</span>
            <input name="v_company" defaultValue={variety?.company ?? ""} className="input mt-1" placeholder="Ví dụ: Công ty giống ..." maxLength={80} />
          </label>
          <fieldset>
            <legend className="font-semibold">Đặc điểm (chạm để chọn)</legend>
            <div className="mt-1 flex flex-wrap gap-2">
              {traitOpts.map((t) => (
                <label key={t} className="cursor-pointer rounded-full border border-stone-200 px-3 py-2 font-semibold has-[:checked]:border-green-700 has-[:checked]:bg-green-50">
                  <input type="checkbox" name="trait" value={t} defaultChecked={variety?.traits.includes(t)} className="sr-only" />
                  {t}
                </label>
              ))}
            </div>
            <input name="traits_extra" className="input mt-2" placeholder="Thêm đặc điểm khác, cách nhau dấu phẩy" />
          </fieldset>
          <fieldset>
            <legend className="font-semibold">Món ngon (chạm để chọn)</legend>
            <div className="mt-1 flex flex-wrap gap-2">
              {dishOpts.map((t) => (
                <label key={t} className="cursor-pointer rounded-full border border-stone-200 px-3 py-2 font-semibold has-[:checked]:border-orange-600 has-[:checked]:bg-orange-50">
                  <input type="checkbox" name="dish" value={t} defaultChecked={variety?.dishes.includes(t)} className="sr-only" />
                  {t}
                </label>
              ))}
            </div>
            <input name="dishes_extra" className="input mt-2" placeholder="Thêm món khác, cách nhau dấu phẩy" />
          </fieldset>
          <div>
            <span className="font-semibold">Giá giống</span>
            <div className="mt-1 flex items-center gap-2">
              <input
                name="seed_price"
                inputMode="decimal"
                aria-label="Giá giống, ngàn đồng"
                defaultValue={variety?.seed_price != null ? String(variety.seed_price / 1000).replace(".", ",") : ""}
                className="input min-w-0 flex-1 text-center text-xl font-bold"
                placeholder="30"
              />
              <span className="shrink-0 whitespace-nowrap">ngàn /</span>
              <input name="seed_qty" aria-label="Lượng giống" defaultValue={variety?.seed_qty ?? ""} className="input min-w-0 flex-1" placeholder="100 gram" maxLength={30} />
            </div>
          </div>
          <button className="btn-primary">Lưu giống</button>
          <p className="text-sm text-stone-600">Để trống tên giống rồi bấm Lưu là xoá.</p>
        </form>
      </details>
    </section>
  );
}
