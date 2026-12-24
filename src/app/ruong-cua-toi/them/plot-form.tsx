"use client";

import { Ico } from "@/components/ico";
import { startTransition, useState } from "react";
import { useFormAction } from "@/lib/use-form-action";
import { LocationPicker } from "@/components/location-picker";
import { addDays, CROP_GROUPS, CROPS, CUSTOM_ICONS, CUSTOM_SUGGESTIONS, daysBetween, defaultHarvest, findCrop, HARVEST_QUICK, OTHER_CROP, stageOf, suggestTasks } from "@/lib/crops";
import { weekdayVN } from "@/lib/constants";
import { lunarShort } from "@/lib/lunar";
import { TaskEditor, type EditTask } from "@/components/task-editor";
import { createPlot, type PlotFormState } from "../actions";

/** Thứ và ngày âm của ngày đang chọn, để cô chú dễ đối chiếu. */
function DayNote({ iso }: { iso: string }) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  return <p className="mt-1 text-stone-700">{weekdayVN(iso)}, {lunarShort(iso)}</p>;
}

export function PlotForm({
  today,
  defaultLat,
  defaultLng,
  previous = [],
}: {
  today: string;
  defaultLat: number | null;
  defaultLng: number | null;
  /** Cây tự thêm đã trồng trước đây, kèm lịch việc cũ. */
  previous?: { name: string; icon: string; days: number; tasks: EditTask[] }[];
}) {
  const [state, action, pending] = useFormAction<PlotFormState>(createPlot, null);
  const [cropValue, setCropValue] = useState<string | null>(null);
  const [start, setStart] = useState(today);
  const [harvest, setHarvest] = useState("");
  const [harvestEdited, setHarvestEdited] = useState(false);
  const crop = cropValue ? findCrop(cropValue) : undefined;
  const custom = cropValue === OTHER_CROP;
  const [customName, setCustomName] = useState("");
  const [customIcon, setCustomIcon] = useState<string>("🌱");
  const [quickDays, setQuickDays] = useState<number | null>(null);
  const [group, setGroup] = useState("la");
  // Lịch việc đã sửa tay; null = dùng lịch gợi ý (đổi theo tên, nhóm cây, số ngày).
  const [edited, setEdited] = useState<EditTask[] | null>(null);

  /** Chọn "bao lâu thì thu hoạch": điền ngày thu hoạch từ ngày trồng. */
  const pickDays = (days: number) => {
    setQuickDays(days);
    setHarvest(addDays(start, days));
    setHarvestEdited(true);
  };

  // Tự tính ngày thu hoạch theo lịch mẫu, trừ khi chủ ruộng đã tự chỉnh.
  const autoHarvest = crop && start ? defaultHarvest(crop, start) : "";
  const shownHarvest = harvestEdited ? harvest : autoHarvest;
  const customDays = custom && start && shownHarvest && shownHarvest >= start ? daysBetween(start, shownHarvest) : 0;
  const tasks: EditTask[] =
    edited ?? (customDays ? suggestTasks(customName, group, customDays).map((t) => ({ ...t, stage: stageOf(t), on: true })) : []);

  return (
    <form
      action={action}
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="flex flex-col gap-5"
    >
      <fieldset>
        <legend className="label">1. Trồng cây gì?</legend>
        <div className="grid grid-cols-2 gap-3">
          {CROPS.map((c) => (
            <label
              key={c.value}
              className="flex cursor-pointer flex-col items-center gap-1 rounded-2xl border border-stone-200 bg-white p-3 text-center has-[:checked]:border-green-700 has-[:checked]:bg-green-50"
            >
              <input
                type="radio"
                name="crop"
                value={c.value}
                className="sr-only"
                required
                onChange={() => {
                  setCropValue(c.value);
                  // Ngày thu hoạch lấy từ "Cây khác" thì bỏ, để tính lại theo lịch mẫu.
                  if (quickDays != null) {
                    setQuickDays(null);
                    setHarvestEdited(false);
                  }
                }}
              />
              <span className="text-4xl"><Ico e={c.icon} /></span>
              <span className="font-semibold leading-tight">{c.label}</span>
            </label>
          ))}
          <label className="flex cursor-pointer flex-col items-center gap-1 rounded-2xl border-2 border-dashed border-green-700 bg-white p-3 text-center has-[:checked]:border-solid has-[:checked]:bg-green-50">
            <input
              type="radio"
              name="crop"
              value={OTHER_CROP}
              className="sr-only"
              required
              onChange={() => {
                setCropValue(OTHER_CROP);
                setHarvestEdited(false);
              }}
            />
            <span className="text-4xl"><Ico e="➕" /></span>
            <span className="font-semibold leading-tight">Cây khác</span>
            <span className="text-sm leading-tight text-stone-600">Tự gõ tên cây</span>
          </label>
        </div>
      </fieldset>

      {custom && (
        <section className="-mt-2 flex flex-col gap-4 rounded-2xl bg-green-50 p-4">
          <div>
            <label className="label" htmlFor="crop_name">Tên cây bạn đang trồng</label>
            <input
              id="crop_name"
              name="crop_name"
              className="input"
              placeholder="Ví dụ: Ớt, Dưa leo, Sầu riêng"
              maxLength={40}
              required
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
            />
            {previous.length > 0 && (
              <>
                <p className="mt-2 text-stone-700">Cây bạn đã trồng (dùng lại lịch việc cũ):</p>
                <div className="mt-1 flex flex-wrap gap-2">
                  {previous.map((p) => (
                    <button
                      key={p.name}
                      type="button"
                      className={`rounded-full border-2 px-3 py-2 font-semibold ${customName === p.name ? "border-green-700 bg-white" : "border-green-700/30 bg-white"}`}
                      onClick={() => {
                        setCustomName(p.name);
                        setCustomIcon(p.icon);
                        pickDays(p.days);
                        setEdited(p.tasks);
                      }}
                    >
                      <Ico e={p.icon} /> {p.name}
                    </button>
                  ))}
                </div>
              </>
            )}
            <p className="mt-2 text-stone-700">Hoặc chạm chọn nhanh:</p>
            <div className="mt-1 flex flex-wrap gap-2">
              {CUSTOM_SUGGESTIONS.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  className={`rounded-full border-2 px-3 py-2 font-semibold ${customName === s.label ? "border-green-700 bg-white" : "border-transparent bg-white/70"}`}
                  onClick={() => {
                    setCustomName(s.label);
                    setCustomIcon(s.icon);
                    setGroup(s.group);
                    setEdited(null);
                    pickDays(s.days);
                  }}
                >
                  <Ico e={s.icon} /> {s.label}
                </button>
              ))}
            </div>
          </div>

          <fieldset>
            <legend className="label">Chọn hình cho cây</legend>
            <input type="hidden" name="crop_icon" value={customIcon} />
            <div className="grid grid-cols-6 gap-2">
              {CUSTOM_ICONS.map((ic) => (
                <button
                  key={ic}
                  type="button"
                  aria-label={`Hình ${ic}`}
                  aria-pressed={customIcon === ic}
                  className={`flex h-12 items-center justify-center rounded-xl border-2 text-2xl ${customIcon === ic ? "border-green-700 bg-white" : "border-transparent bg-white/60"}`}
                  onClick={() => setCustomIcon(ic)}
                >
                  {ic}
                </button>
              ))}
            </div>
          </fieldset>

          <div>
            <span className="label">Trồng bao lâu thì thu hoạch?</span>
            <div className="grid grid-cols-3 gap-2">
              {HARVEST_QUICK.map((q) => (
                <button
                  key={q.days}
                  type="button"
                  className={`rounded-xl border-2 py-3 font-semibold ${quickDays === q.days ? "border-green-700 bg-white" : "border-transparent bg-white/70"}`}
                  onClick={() => {
                    setEdited(null);
                    pickDays(q.days);
                  }}
                >
                  {q.label}
                </button>
              ))}
            </div>
            <p className="mt-1 text-stone-600">Không chắc thì chọn gần đúng, sau này sửa ngày thu hoạch được.</p>
          </div>

          <div>
            <span className="label">Việc cần làm cho cây này</span>
            {customDays ? (
              <>
                <p className="text-stone-700">Cây thuộc nhóm nào? App gợi ý việc theo nhóm.</p>
                <div className="mt-1 flex flex-wrap gap-2">
                  {CROP_GROUPS.map((g) => (
                    <button
                      key={g.value}
                      type="button"
                      aria-pressed={group === g.value}
                      className={`rounded-full border-2 px-3 py-2 font-semibold ${group === g.value ? "border-green-700 bg-green-700 text-white" : "border-transparent bg-white/70"}`}
                      onClick={() => {
                        setGroup(g.value);
                        setEdited(null);
                      }}
                    >
                      <Ico e={g.icon} /> {g.label}
                    </button>
                  ))}
                </div>
                <TaskEditor tasks={tasks} onChange={setEdited} start={start} />
              </>
            ) : (
              <p className="rounded-xl bg-white/70 p-3 text-stone-700">Chọn trồng bao lâu thì thu hoạch ở trên, app sẽ gợi ý các việc cần làm.</p>
            )}
          </div>

          <div>
            <label className="label" htmlFor="kg">Dự kiến thu bao nhiêu ký? (không bắt buộc)</label>
            <input id="kg" name="kg" inputMode="decimal" className="input" placeholder="Ví dụ: 2000" />
          </div>
        </section>
      )}

      <div>
        <label className="label" htmlFor="name">2. Đặt tên thửa</label>
        <input id="name" name="name" className="input" placeholder="Ví dụ: Ruộng sau nhà" maxLength={60} />
      </div>

      <div>
        <span className="label">3. Diện tích</span>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
          <input name="area" aria-label="Diện tích" inputMode="decimal" className="input" placeholder="Ví dụ: 5" />
          <select name="area_unit" aria-label="Đơn vị diện tích" className="input w-28" defaultValue="cong">
            <option value="cong">công</option>
            <option value="ha">ha</option>
            <option value="m2">m²</option>
          </select>
        </div>
        <p className="mt-1 text-stone-600">1 công khoảng 1.000 m² (công tầm lớn khoảng 1.300 m²).</p>
      </div>

      {/* Mỗi ô một hàng: nhãn dài hay chữ to cũng không làm hai ô lệch nhau */}
      <div className="flex flex-col gap-5">
        <div>
          <label className="label" htmlFor="start_date">4. {crop?.startLabel ?? (custom ? "Ngày trồng" : "Ngày xuống giống")}</label>
          <input
            id="start_date"
            name="start_date"
            type="date"
            className="input"
            value={start}
            onChange={(e) => {
              setStart(e.target.value);
              // Đã chọn "bao lâu thu hoạch" thì dời ngày thu hoạch theo ngày trồng mới.
              if (custom && quickDays && e.target.value) setHarvest(addDays(e.target.value, quickDays));
            }}
            required
          />
          <DayNote iso={start} />
        </div>
        <div>
          <label className="label" htmlFor="harvest_date">5. Ngày thu hoạch dự kiến</label>
          <input
            id="harvest_date"
            name="harvest_date"
            type="date"
            className="input"
            min={start}
            value={shownHarvest}
            onChange={(e) => {
              setHarvest(e.target.value);
              setHarvestEdited(true);
              setQuickDays(null);
            }}
            required
          />
          <DayNote iso={shownHarvest} />
        </div>
      </div>
      {crop && (
        <p className="-mt-3 rounded-xl bg-amber-50 p-3 text-amber-900">
          <Ico e={crop.icon} /> {crop.label} thường thu hoạch sau {crop.harvestDays[0]} đến {crop.harvestDays[1]} ngày. Bạn chỉnh lại ngày cho đúng giống của mình nhé.
        </p>
      )}

      <LocationPicker
        defaultLat={defaultLat}
        defaultLng={defaultLng}
        title="Thửa ở đâu?"
        hint="Mặc định là vị trí trong hồ sơ. Chọn trên bản đồ nếu thửa này ở chỗ khác."
      />

      <div>
        <label className="label" htmlFor="note">Ghi chú (không bắt buộc)</label>
        <textarea id="note" name="note" rows={2} className="input" placeholder="Ví dụ: giống OM18, ruộng gò" />
      </div>

      {state?.error && <p className="font-semibold text-red-700">{state.error}</p>}
      <button className="btn-primary" disabled={pending}>
        {pending ? "Đang lưu..." : "Lưu và xem kế hoạch"}
      </button>
    </form>
  );
}
