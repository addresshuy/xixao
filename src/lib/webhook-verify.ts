import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Kiểm tra chữ ký Standard Webhooks (Supabase Auth Hook dùng chuẩn này).
 * secret dạng "v1,whsec_<base64>" như Supabase cấp. Trả về true nếu hợp lệ và chưa quá 5 phút.
 */
export function verifyStandardWebhook(body: string, headers: Headers, secret: string, now = Date.now()) {
  const id = headers.get("webhook-id");
  const ts = headers.get("webhook-timestamp");
  const sigs = headers.get("webhook-signature");
  if (!id || !ts || !sigs) return false;
  const t = Number(ts);
  if (!Number.isFinite(t) || Math.abs(now / 1000 - t) > 300) return false;
  const key = Buffer.from(secret.replace(/^v1,/, "").replace(/^whsec_/, ""), "base64");
  const expected = createHmac("sha256", key).update(`${id}.${ts}.${body}`).digest();
  return sigs.split(" ").some((s) => {
    const [ver, b64] = s.split(",");
    if (ver !== "v1" || !b64) return false;
    const got = Buffer.from(b64, "base64");
    return got.length === expected.length && timingSafeEqual(got, expected);
  });
}
