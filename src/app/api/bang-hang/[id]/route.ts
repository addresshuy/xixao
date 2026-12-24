import { createClient } from "@/lib/supabase/server";

const MAX = 30 * 1024 * 1024;
const fail = (status: number, error: string) => Response.json({ error }, { status });

/**
 * Lấy bảng Google Sheet của đại lý dạng .xlsx (trình duyệt không tự tải được vì khác tên miền).
 * Chỉ gọi tới Google Sheets, theo mã bảng; bảng phải để chế độ "ai có đường liên kết đều xem được".
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(id)) return fail(400, "Link chưa đúng. Bạn chép link trong nút Chia sẻ của Google Sheet nhé.");
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return fail(401, "Bạn đăng nhập lại nhé.");
  const { data: p } = await supabase.from("profiles").select("role, is_banned").eq("id", userId).single();
  if (p?.role !== "dealer" || p.is_banned) return fail(403, "Chỉ tài khoản đại lý mới dùng được.");

  const base = process.env.GOOGLE_SHEETS_BASE_URL || "https://docs.google.com";
  let res: Response;
  try {
    res = await fetch(`${base}/spreadsheets/d/${id}/export?format=xlsx`, { cache: "no-store", signal: AbortSignal.timeout(25_000) });
  } catch {
    return fail(502, "Chưa lấy được bảng từ Google. Bạn thử lại sau ít phút.");
  }
  if (res.status === 404) return fail(404, "Không tìm thấy bảng này. Bạn chép lại link nhé.");
  // Bảng riêng tư: Google chuyển sang trang đăng nhập (HTML) thay vì trả file
  if (!res.ok || !(res.headers.get("content-type") ?? "").includes("spreadsheetml")) {
    return fail(403, "Bảng này đang để riêng tư. Trong Google Sheet, bấm Chia sẻ, chọn “Bất kỳ ai có đường liên kết”, quyền Người xem, rồi thử lại.");
  }
  if (Number(res.headers.get("content-length")) > MAX || !res.body) return fail(413, "Bảng nặng quá 30 MB. Bạn thu nhỏ hình trong bảng nhé.");
  let sent = 0;
  const limited = res.body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, ctl) {
        sent += chunk.byteLength;
        if (sent > MAX) ctl.error(new Error("too_big"));
        else ctl.enqueue(chunk);
      },
    }),
  );
  return new Response(limited, { headers: { "content-type": "application/octet-stream", "cache-control": "no-store" } });
}
