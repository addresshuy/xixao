"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { askAi, type AskState } from "./actions";
import { AnswerView } from "./answer-view";
import { VoiceTextarea } from "../dang-viec/voice-input";

/** Thu nhỏ ảnh trên điện thoại (cạnh dài 1280px, JPEG) để gửi nhanh qua mạng 3G/4G. */
async function shrink(file: File): Promise<Blob> {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  img.close();
  return new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error("toBlob"))), "image/jpeg", 0.82));
}

export function AskForm({
  crops,
  defaultCrop,
  plotId,
  plotName,
  left,
}: {
  crops: { value: string; icon: string; label: string }[];
  defaultCrop: string | null;
  plotId: string | null;
  plotName: string | null;
  left: number;
}) {
  const [state, formAction, pending] = useActionState<AskState, FormData>(askAi, null);
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState(false);
  const [crop, setCrop] = useState(defaultCrop ?? "");
  const answerRef = useRef<HTMLDivElement>(null);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  useEffect(() => {
    if (state?.answer) answerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [state]);

  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    try {
      const b = await shrink(f);
      setPhoto(b);
      setPhotoError(false);
      setPreview(URL.createObjectURL(b));
    } catch {
      setPhotoError(true);
    }
  }

  return (
    <>
      <form
        action={(fd) => {
          if (photo) fd.set("photo", photo, "anh.jpg");
          formAction(fd);
        }}
        className="flex flex-col gap-4"
      >
        {plotId && <input type="hidden" name="thua" value={plotId} />}
        <input type="hidden" name="crop" value={crop} />

        <label className={`flex min-h-40 cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-3xl border-2 border-dashed text-center ${preview ? "border-green-700 bg-white" : "border-stone-400 bg-white"}`}>
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="Ảnh vừa chụp" className="max-h-72 w-full object-contain" />
          ) : (
            <>
              <span className="text-6xl" aria-hidden>📷</span>
              <b className="text-xl">Chụp ảnh lá, trái, gốc bị bệnh</b>
              <span className="text-stone-600">Chụp gần, đủ sáng, rõ chỗ bị</span>
            </>
          )}
          <input type="file" accept="image/*" capture="environment" onChange={pick} className="sr-only" />
        </label>
        {preview && (
          <button type="button" onClick={() => { setPhoto(null); setPreview(null); }} className="-mt-2 text-stone-600 underline">
            Bỏ ảnh này, chụp lại
          </button>
        )}
        {photoError && <p className="text-red-700">Không mở được ảnh này. Chụp lại nhé.</p>}

        {plotName ? (
          <p className="rounded-2xl bg-white p-3 text-lg">Thửa: <b>{plotName}</b></p>
        ) : (
          <fieldset>
            <legend className="label">Cây gì?</legend>
            <div className="flex flex-wrap gap-2">
              {crops.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  aria-pressed={crop === c.value}
                  onClick={() => setCrop(crop === c.value ? "" : c.value)}
                  className={`min-h-12 rounded-full px-4 text-lg font-semibold ${crop === c.value ? "bg-green-700 text-white" : "bg-white shadow-sm"}`}
                >
                  {c.icon} {c.label}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        <div>
          <label className="label" htmlFor="question">Hỏi gì? (bấm 🎤 để nói)</label>
          <VoiceTextarea name="question" placeholder="Ví dụ: lá lúa có đốm nâu, mấy hôm nay lan nhanh" />
        </div>

        {state?.error && <p className="rounded-2xl bg-red-50 p-4 text-lg text-red-900" role="alert">{state.error}</p>}
        <button className="btn-primary" disabled={pending || left <= 0}>
          {pending ? "⏳ AI đang xem, đợi chút..." : "🤖 Hỏi AI"}
        </button>
        <p className="-mt-2 text-center text-stone-600">Hôm nay còn {left} lượt hỏi</p>
      </form>

      {state?.answer && (
        <section ref={answerRef} key={state.askedAt} className="scroll-mt-4 rounded-3xl bg-stone-100 p-4" aria-live="polite">
          <h2 className="mb-2 text-xl font-bold text-green-800">🤖 AI trả lời</h2>
          <AnswerView a={state.answer} />
        </section>
      )}
    </>
  );
}
