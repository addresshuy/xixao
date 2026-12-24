import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { io } from "next/cache";
import { cache } from "react";

export async function createClient() {
  const cookieStore = await cookies();
  // Supabase đọc Date.now() khi kiểm tra session: báo cho Next.js đây là dữ liệu theo từng request.
  await io();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Gọi từ Server Component: bỏ qua, proxy sẽ làm mới session.
          }
        },
      },
    },
  );
}

/**
 * Trả về user đã xác thực và hồ sơ của họ, hoặc null nếu chưa đăng nhập.
 * cache(): trang và menu dưới cùng gọi trong một lần vẽ thì chỉ hỏi cơ sở dữ liệu một lần.
 */
export const getCurrentProfile = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return { supabase, userId: null, profile: null };
  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle();
  return { supabase, userId, profile };
});

/** Số thông báo chưa đọc của mình (menu dưới và đầu trang dùng chung một lần hỏi). */
export const countUnread = cache(async () => {
  const { supabase, userId } = await getCurrentProfile();
  if (!userId) return 0;
  const { count } = await supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", userId).is("read_at", null);
  return count ?? 0;
});
