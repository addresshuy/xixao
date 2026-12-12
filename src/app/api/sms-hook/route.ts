import { otpMessage, sendEsms } from "@/lib/sms";
import { verifyStandardWebhook } from "@/lib/webhook-verify";

/**
 * Supabase Auth "Send SMS Hook": Supabase gọi vào đây mỗi lần cần gửi mã OTP,
 * mình gửi qua nhà mạng Việt Nam (eSMS) thay cho Twilio.
 * Cấu hình: Supabase → Authentication → Hooks → Send SMS → HTTPS, URL https://<tên miền>/api/sms-hook,
 * secret đặt vào biến SEND_SMS_HOOK_SECRET.
 */
export async function POST(request: Request) {
  const secret = process.env.SEND_SMS_HOOK_SECRET;
  if (!secret) return Response.json({ error: { http_code: 500, message: "SEND_SMS_HOOK_SECRET chưa cấu hình" } }, { status: 500 });

  const body = await request.text();
  if (!verifyStandardWebhook(body, request.headers, secret))
    return Response.json({ error: { http_code: 401, message: "Chữ ký không hợp lệ" } }, { status: 401 });

  let phone: string | undefined, otp: string | undefined;
  try {
    const data = JSON.parse(body) as { user?: { phone?: string }; sms?: { otp?: string } };
    phone = data.user?.phone;
    otp = data.sms?.otp;
  } catch {
    // xử lý ở dưới
  }
  if (!phone || !otp || !/^\d{4,8}$/.test(otp)) return Response.json({ error: { http_code: 400, message: "Thiếu số điện thoại hoặc mã" } }, { status: 400 });

  const sent = await sendEsms(phone, otpMessage(otp), request.headers.get("webhook-id") ?? `${phone}-${otp}`);
  if (!sent.ok) {
    console.error("[sms-hook]", sent.error);
    return Response.json({ error: { http_code: 502, message: "Chưa gửi được tin nhắn, bạn thử lại sau" } }, { status: 502 });
  }
  return Response.json({});
}
