import "server-only";
import { createClient } from "@supabase/supabase-js";

/** Client quyền server (khoá bí mật). Chỉ dùng trong server action / route; null nếu chưa cấu hình. */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secret) return null;
  return createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
}
