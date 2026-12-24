import { unstable_isUnrecognizedActionError } from "next/navigation";

/** Trang đang mở từ bản cũ, app thật vừa lên bản mới: nút Lưu gọi vào chỗ không còn. Phải tải lại trang mới dùng tiếp được. */
export function isStaleApp(error: unknown) {
  if (unstable_isUnrecognizedActionError(error)) return true;
  const m = error instanceof Error ? `${error.name} ${error.message}` : String(error);
  return /ChunkLoadError|Loading chunk|failed-to-find-server-action|dynamically imported module/i.test(m);
}

/** Rớt mạng giữa chừng lúc gửi. */
export const isNetworkError = (error: unknown) => error instanceof TypeError && /fetch|network|load failed/i.test(error.message);

export const STALE_EVENT = "xx-ban-moi";
export const STALE_TEXT = "Chưa lưu được vì app vừa có bản mới. Bạn tải lại trang rồi lưu lại nhé.";
export const NETWORK_TEXT = "Chưa lưu được vì mất mạng. Bạn coi lại sóng điện thoại rồi bấm lại nhé.";
