"use client";

import { Ico } from "@/components/ico";
import { useEffect, useOptimistic, useRef, useState, startTransition } from "react";
import Link from "next/link";
import { postPhotoUrl, timeAgo } from "@/lib/feed";
import { loadComments, toggleLike, type SheetComment } from "./actions";
import { CommentForm } from "./[id]/parts";

/**
 * Hàng nút dưới thẻ bài trên bảng tin: bấm "Hay" ngay tại chỗ, bấm "Bình luận" mở khung từ dưới lên
 * (xem bình luận + viết), không chuyển trang.
 */
export function PostActions({
  postId,
  likes,
  comments,
  liked,
  question,
}: {
  postId: string;
  likes: number;
  comments: number;
  liked: boolean;
  question: boolean;
}) {
  const [like, setLike] = useOptimistic({ on: liked, n: likes });
  const [count, setCount] = useState(comments);
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<SheetComment[] | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const word = question ? "trả lời" : "bình luận";

  const reload = async () => {
    const rows = await loadComments(postId);
    setList(rows);
    setCount(rows.length);
  };

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const press = () => {
    const on = !like.on;
    startTransition(async () => {
      setLike({ on, n: like.n + (on ? 1 : -1) });
      const fd = new FormData();
      fd.set("post_id", postId);
      fd.set("on", on ? "1" : "0");
      await toggleLike(fd);
    });
  };

  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={press}
          aria-pressed={like.on}
          className={`flex min-h-12 items-center justify-center gap-2 rounded-2xl font-bold ${like.on ? "bg-brand text-white" : "bg-mint text-brand-dark"}`}
        >
          <Ico e="👍" /> Hay{like.n ? ` (${like.n})` : ""}
        </button>
        <button
          type="button"
          onClick={() => {
            setOpen(true);
            void reload();
          }}
          className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-mint font-bold text-brand-dark"
        >
          <Ico e="💬" /> {count ? `${count} ${word}` : question ? "Trả lời" : "Bình luận"}
        </button>
      </div>

      <dialog
        ref={dialog}
        onClose={() => setOpen(false)}
        onClick={(e) => {
          if (e.target === e.currentTarget) setOpen(false); // chạm ra ngoài khung thì đóng
        }}
        aria-label={question ? "Trả lời" : "Bình luận"}
        className="m-0 mt-auto max-h-[85dvh] w-full max-w-none rounded-t-3xl bg-stone-50 p-0 backdrop:bg-black/40 sm:mx-auto sm:max-w-lg"
      >
        {open && (
          <div className="flex max-h-[85dvh] flex-col">
            <div className="flex items-center justify-between gap-2 border-b border-stone-200 bg-white px-4 py-2">
              <p className="text-lg font-bold"><Ico e="💬" /> {count} {word}</p>
              <button type="button" onClick={() => setOpen(false)} className="min-h-11 min-w-11 rounded-full text-2xl text-stone-600" aria-label="Đóng">
                ✕
              </button>
            </div>
            <div className="flex flex-col gap-3 overflow-y-auto p-4" data-testid="comment-sheet">
              {list == null && <p className="text-stone-600">Đang tải…</p>}
              {list?.length === 0 && <p className="text-stone-600">Chưa có ai {word}. Bạn là người đầu tiên nhé.</p>}
              {list?.map((c) => (
                <div key={c.id} className={`flex flex-col gap-1 rounded-2xl p-3 ${c.solution ? "border-2 border-green-600 bg-green-50" : "bg-white"}`}>
                  {c.solution && <p className="font-bold text-green-800"><Ico e="✅" /> Cách đã giải quyết được</p>}
                  <p className="flex items-baseline justify-between gap-2">
                    <b>
                      {c.author}
                      {c.expert ? <> <Ico e="🌟" /></> : ""}
                    </b>
                    <span className="shrink-0 text-sm text-stone-500">{timeAgo(c.created_at)}</span>
                  </p>
                  <p className="text-lg whitespace-pre-line">{c.body}</p>
                  {c.photo && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={postPhotoUrl(c.photo)} alt="Ảnh kèm bình luận" loading="lazy" className="max-h-60 rounded-2xl object-cover" />
                  )}
                </div>
              ))}
              <CommentForm postId={postId} question={question} onSent={() => void reload()} />
              <Link href={`/bang-tin/${postId}`} className="min-h-11 py-2 text-center font-semibold text-brand underline">
                Xem cả bài ›
              </Link>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
