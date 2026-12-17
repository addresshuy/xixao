"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Ô icon gọn trên màn hình; chạm vào mở bảng thao tác trượt từ dưới lên.
 * Dùng <dialog> nên có sẵn nút Esc, khoá cuộn nền và đọc được bằng trình đọc màn hình.
 */
export function TileSheet({
  icon,
  label,
  value,
  sub,
  tone = "bg-white",
  title,
  children,
  defaultOpen = false,
  variant = "tile",
}: {
  icon: React.ReactNode;
  label: string;
  value?: React.ReactNode;
  sub?: React.ReactNode;
  tone?: string;
  title: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
  /** "nav": nút nhỏ trên thanh dính đầu trang. "chip": viên tròn trên hàng chip cuộn ngang ở trang chủ. */
  variant?: "tile" | "nav" | "chip" | "wide" | "avatar";
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(defaultOpen);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  // Rời trang (Next giữ trang cũ ẩn trong DOM): đóng dialog để không chặn trang mới
  useEffect(() => {
    const d = ref.current;
    return () => d?.close();
  }, []);

  return (
    <>
      {variant === "avatar" ? (
        // Ảnh đại diện ở đầu trang: icon = ảnh, value = emoji trạng thái (hiện ở góc)
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          aria-label={`${label}${typeof value === "string" ? `: ${value}` : ""}`}
          className="relative block h-13 w-13 shrink-0 rounded-full border-3 border-mint active:scale-95"
        >
          <span className="block h-full w-full overflow-hidden rounded-full">{icon}</span>
          <span className="absolute -right-1.5 -bottom-1.5 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-mint text-base leading-none" aria-hidden>
            {sub ?? "🙂"}
          </span>
        </button>
      ) : variant === "chip" ? (
        <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label={`${label}${typeof value === "string" ? `: ${value}` : ""}`} className="chip">
          <span className="chip-icon" aria-hidden>
            {icon}
          </span>
          <span className="max-w-56 truncate whitespace-nowrap">
            {value != null ? <b className="font-extrabold">{value}</b> : label}
            {value != null && <span className="ml-1 font-medium text-stone-600">{sub ?? label}</span>}
          </span>
        </button>
      ) : variant === "nav" ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          aria-label={label}
          className={`flex min-h-16 min-w-0 flex-col items-center justify-center rounded-2xl px-0.5 py-1.5 text-center shadow-sm ring-1 ring-black/5 active:scale-95 ${tone}`}
        >
          <span className="text-2xl leading-none" aria-hidden>
            {icon}
          </span>
          {value != null && <span className="max-w-full truncate text-sm font-bold leading-tight">{value}</span>}
          <span className="max-w-full truncate text-sm font-semibold leading-tight text-stone-600">{sub ?? label}</span>
        </button>
      ) : variant === "wide" ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          className={`flex w-full items-center gap-3 rounded-2xl p-4 text-left shadow-sm ring-1 ring-black/5 active:scale-[.98] ${tone}`}
        >
          <span className="text-3xl leading-none" aria-hidden>
            {icon}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-stone-700">{label}</span>
            {value != null && <span className="block text-2xl font-extrabold leading-tight">{value}</span>}
            {sub != null && <span className="block text-stone-600">{sub}</span>}
          </span>
          <span aria-hidden className="text-2xl text-stone-400">›</span>
        </button>
      ) : (
        <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className={`flex min-h-28 flex-col items-center justify-center gap-0.5 rounded-2xl p-2 text-center shadow-sm ring-1 ring-black/5 active:scale-95 ${tone}`}
      >
        <span className="text-3xl leading-none" aria-hidden>
          {icon}
        </span>
        <span className="text-sm font-semibold text-stone-700">{label}</span>
        {value != null && <span className="text-lg font-bold leading-tight">{value}</span>}
        {sub != null && <span className="text-sm leading-tight text-stone-600">{sub}</span>}
        </button>
      )}
      <dialog
        ref={ref}
        onClose={() => setOpen(false)}
        // Form có data-close-sheet (ví dụ chọn trạng thái): gửi xong thì đóng bảng
        onSubmit={(e) => {
          if ((e.target as HTMLElement).closest("[data-close-sheet]")) setOpen(false);
        }}
        onClick={(e) => {
          if (e.target === ref.current) setOpen(false);
          // Bấm link bên trong: đóng bảng trước khi chuyển trang
          else if ((e.target as HTMLElement).closest("a[href]")) setOpen(false);
        }}
        aria-label={title}
        className="m-0 mt-auto max-h-[88dvh] w-full max-w-none overflow-y-auto rounded-t-3xl bg-stone-50 p-0 backdrop:bg-black/40 sm:mx-auto sm:max-w-md"
      >
        {open && (
          <div className="flex flex-col gap-4 p-4 pb-8">
            <div className="sticky -top-4 z-10 -mx-4 -mt-4 flex items-center justify-between gap-2 bg-stone-50 px-4 pt-4 pb-2">
              <h2 className="text-2xl font-bold">
                <span aria-hidden>{icon}</span> {title}
              </h2>
              <button type="button" onClick={() => setOpen(false)} className="shrink-0 rounded-full bg-stone-200 px-4 py-2 font-semibold">
                Đóng
              </button>
            </div>
            {children}
          </div>
        )}
      </dialog>
    </>
  );
}
