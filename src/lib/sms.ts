import "server-only";

/** Nội dung tin OTP. Với eSMS, mẫu này phải được đăng ký trùng khớp với brandname (tin chăm sóc khách hàng). */
export function otpMessage(otp: string) {
  return `Ma xac thuc Xi Xao cua ban la ${otp}. Ma co hieu luc trong 5 phut. Khong chia se ma nay cho bat ky ai.`;
}

/** "+84912345678" / "84912345678" -> "0912345678" (định dạng nhà mạng Việt Nam hay dùng). */
export function toLocalPhone(phone: string) {
  const d = phone.replace(/\D/g, "");
  return d.startsWith("84") ? "0" + d.slice(2) : d;
}

/**
 * Gửi SMS qua eSMS.vn (API SendMultipleMessage_V4_post_json, tin CSKH SmsType=2).
 * Tài liệu: https://developers.esms.vn/en/esms-api/send-sms-api/send-otp-customer-care-message
 */
export async function sendEsms(phone: string, content: string, requestId: string) {
  const key = process.env.ESMS_API_KEY;
  const secret = process.env.ESMS_SECRET_KEY;
  const brand = process.env.ESMS_BRANDNAME;
  if (!key || !secret || !brand) return { ok: false as const, error: "Chưa cấu hình ESMS_API_KEY / ESMS_SECRET_KEY / ESMS_BRANDNAME" };
  const base = process.env.ESMS_BASE_URL ?? "https://rest.esms.vn";
  try {
    const res = await fetch(`${base}/MainService.svc/json/SendMultipleMessage_V4_post_json/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ApiKey: key,
        SecretKey: secret,
        Phone: toLocalPhone(phone),
        Content: content,
        Brandname: brand,
        SmsType: "2",
        IsUnicode: "0",
        Sandbox: process.env.ESMS_SANDBOX === "1" ? "1" : "0",
        RequestId: requestId.slice(0, 50),
      }),
      signal: AbortSignal.timeout(8000),
    });
    const data = (await res.json().catch(() => null)) as { CodeResult?: string; ErrorMessage?: string } | null;
    if (data?.CodeResult === "100") return { ok: true as const };
    return { ok: false as const, error: `eSMS ${data?.CodeResult ?? res.status}: ${data?.ErrorMessage ?? "lỗi không rõ"}` };
  } catch (e) {
    return { ok: false as const, error: `eSMS không phản hồi: ${(e as Error).message}` };
  }
}
