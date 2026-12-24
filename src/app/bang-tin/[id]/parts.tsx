"use client";

import { Ico } from "@/components/ico";
import { startTransition, useRef } from "react";
import { useFormAction } from "@/lib/use-form-action";
import Link from "next/link";
import { PhotoPicker, usePhotos } from "@/components/photo-picker";
import { addComment, markSolved, type FormState, type SolveState } from "../actions";

/** Ô trả lời / bình luận, kèm 1 ảnh. */
export function CommentForm({ postId, question, onSent, autoFocus = false }: { postId: string; question: boolean; onSent?: () => void; autoFocus?: boolean }) {
  const photos = usePhotos(1);
  const formRef = useRef<HTMLFormElement>(null);
  const clearPhotos = photos.clear;
  const [state, action, pending] = useFormAction<FormState>(async (prev, fd) => {
    const r = await addComment(prev, fd);
    if (!r?.error) {
      formRef.current?.reset();
      clearPhotos();
      onSent?.();
    }
    return r;
  }, null);
  return (
    <form
      ref={formRef}
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        fd.delete("photo_pick");
        photos.photos.forEach((x) => fd.append("photo", x.blob, "anh.jpg"));
        startTransition(() => action(fd));
      }}
      className="flex flex-col gap-3 rounded-2xl bg-white p-4 border border-stone-200"
    >
      <input type="hidden" name="post_id" value={postId} />
      <label className="label" htmlFor={`comment-body-${postId}`}>{question ? "Bạn biết cách? Trả lời giúp bà con" : "Viết bình luận"}</label>
      <textarea id={`comment-body-${postId}`} name="body" rows={3} autoFocus={autoFocus} maxLength={1000} required className="input" placeholder={question ? "Mình từng bị vậy, mình làm thế này..." : "Viết gì đó..."} />
      <PhotoPicker state={photos} label="Thêm ảnh" small />
      {state?.error && <p role="alert" className="font-semibold text-red-700">{state.error}</p>}
      <button disabled={pending} className="btn-primary">{pending ? "Đang gửi..." : "Gửi"}</button>
    </form>
  );
}

/** Người hỏi bấm: câu trả lời này đã giải quyết được → lưu vào sổ tay. */
export function SolveButton({ postId, commentId, defaultTitle }: { postId: string; commentId: number; defaultTitle: string }) {
  const [state, action, pending] = useFormAction<SolveState>(markSolved, null);
  if (state?.ok)
    return (
      <p className="rounded-xl bg-green-50 p-3 font-semibold text-green-900">
        <Ico e="✅" /> Đã lưu vào Sổ tay. {state.tipId && <Link href={`/so-tay/kinh-nghiem/${state.tipId}`} className="underline">Xem bài</Link>}
      </p>
    );
  return (
    <details className="rounded-xl bg-green-50">
      <summary className="cursor-pointer px-3 py-3 font-bold text-green-900"><Ico e="✅" /> Cách này đã giải quyết được</summary>
      <form action={action} className="flex flex-col gap-2 px-3 pb-3">
        <input type="hidden" name="post_id" value={postId} />
        <input type="hidden" name="comment_id" value={commentId} />
        <label className="font-semibold" htmlFor={`title-${commentId}`}>Đặt tên ngắn cho bài trong sổ tay</label>
        <input id={`title-${commentId}`} name="title" className="input" maxLength={120} defaultValue={defaultTitle} required minLength={3} />
        <p className="text-sm text-stone-700">Câu hỏi và câu trả lời này sẽ lưu vào Sổ tay nhà nông, ghi tên người trả lời. Ai hỏi giống sẽ được chỉ tới bài này.</p>
        {state?.error && <p role="alert" className="font-semibold text-red-700">{state.error}</p>}
        <button disabled={pending} className="rounded-xl bg-green-700 px-3 py-3 font-semibold text-white disabled:opacity-60">
          {pending ? "Đang lưu..." : "Lưu vào sổ tay"}
        </button>
      </form>
    </details>
  );
}
