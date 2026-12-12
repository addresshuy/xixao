import { queueTaskReminders } from "@/lib/daily";
import { deliverPush } from "@/lib/push";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Việc chạy mỗi sáng (Vercel Cron, xem vercel.json): đóng tin quá ngày, nhắc chấm sao,
 * nhắc việc mùa vụ, rồi gửi thông báo đẩy. Vercel tự gửi "Authorization: Bearer <CRON_SECRET>".
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`)
    return Response.json({ error: "unauthorized" }, { status: 401 });
  const admin = createAdminClient();
  if (!admin) return Response.json({ error: "SUPABASE_SECRET_KEY chưa cấu hình" }, { status: 500 });

  const { data: jobs, error } = await admin.rpc("daily_maintenance");
  if (error) return Response.json({ error: error.message }, { status: 500 });
  let reminders = 0;
  try {
    reminders = await queueTaskReminders(admin);
  } catch (e) {
    console.error("[cron] nhắc việc", e);
  }
  const push = await deliverPush();
  return Response.json({ jobs, reminders, push });
}
