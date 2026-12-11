import "server-only";
import { createClient } from "@supabase/supabase-js";
import webpush from "web-push";

const PUB = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
const PRIV = process.env.VAPID_PRIVATE_KEY;
const SECRET = process.env.SUPABASE_SECRET_KEY;
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;

export const pushConfigured = () => Boolean(PUB && PRIV && SECRET && URL_);

/**
 * Gửi thông báo đẩy cho các thông báo mới chưa gửi (database tự tạo bằng trigger).
 * Chạy sau mỗi thao tác tạo thông báo. Thiếu cấu hình thì bỏ qua: thông báo vẫn nằm trong chuông của app.
 */
export async function deliverPush() {
  if (!pushConfigured()) return { sent: 0 };
  webpush.setVapidDetails("mailto:admin@xixao.vn", PUB!, PRIV!);
  const admin = createClient(URL_!, SECRET!, { auth: { persistSession: false } });

  const { data: rows } = await admin
    .from("notifications")
    .select("id, user_id, kind, title, body, url, job_id")
    .is("pushed_at", null)
    .gte("created_at", new Date(Date.now() - 6 * 3600e3).toISOString())
    .order("created_at", { ascending: true })
    .limit(300);
  if (!rows?.length) return { sent: 0 };

  // Đánh dấu trước để 2 lần chạy song song không gửi trùng
  const ids = rows.map((r) => r.id);
  await admin.from("notifications").update({ pushed_at: new Date().toISOString() }).in("id", ids).is("pushed_at", null);

  const users = [...new Set(rows.map((r) => r.user_id))];
  const { data: subs } = await admin.from("push_subscriptions").select("id, user_id, endpoint, p256dh, auth").in("user_id", users);
  let sent = 0;
  const dead: number[] = [];
  await Promise.all(
    rows.flatMap((n) =>
      (subs ?? [])
        .filter((s) => s.user_id === n.user_id)
        .map(async (s) => {
          try {
            await webpush.sendNotification(
              { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
              JSON.stringify({ title: n.title, body: n.body, url: n.url, tag: `${n.kind}-${n.job_id ?? n.id}` }),
              { TTL: 12 * 3600, urgency: n.kind === "chosen" || n.kind === "withdrawn" ? "high" : "normal" },
            );
            sent++;
          } catch (e) {
            const code = (e as { statusCode?: number }).statusCode;
            if (code === 404 || code === 410) dead.push(s.id); // điện thoại đã huỷ đăng ký
          }
        }),
    ),
  );
  if (dead.length) await admin.from("push_subscriptions").delete().in("id", dead);
  return { sent };
}
