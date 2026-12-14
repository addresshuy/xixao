import { queueTaskReminders } from "@/lib/daily";
import { deliverPush } from "@/lib/push";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Việc chạy đầu ngày, 0 giờ giờ VN (Vercel Cron, xem vercel.json): đóng tin quá ngày (việc và chợ), nhắc chấm sao,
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
  // Chợ: tin bán / tin cần mua quá ngày, đề nghị 7 ngày không ai trả lời
  const { data: market, error: marketError } = await admin.rpc("market_daily");
  if (marketError) console.error("[cron] chợ", marketError.message);
  let reminders = 0;
  try {
    reminders = await queueTaskReminders(admin);
  } catch (e) {
    console.error("[cron] nhắc việc", e);
  }
  const push = await deliverPush();
  return Response.json({ jobs, market, reminders, push });
}
