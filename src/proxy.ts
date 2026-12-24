import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PUBLIC_PATHS = ["/", "/dang-nhap", "/chinh-sach", "/dieu-khoan", "/cai-app", "/offline.html"];
// API tự kiểm tra quyền (chữ ký hook, khoá cron); link mời /moi/<ấp>, /nha/moi/<mã> chỉ ghi cookie rồi chuyển tiếp; /nha/<mã> là trang đặt hàng công khai
const PUBLIC_PREFIXES = ["/api/", "/moi/", "/nha/"];

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // Làm mới session khi sắp hết hạn. Chỉ xem có phiên hay không, chưa xác thực chữ ký, để khỏi gọi sang
  // máy chủ đăng nhập trước mỗi trang. Trang nào cũng tự xác thực lại (getCurrentProfile) và RLS chặn ở dữ liệu.
  const { data } = await supabase.auth.getSession();
  const loggedIn = Boolean(data.session?.access_token);
  const path = request.nextUrl.pathname;

  if (!loggedIn && !PUBLIC_PATHS.includes(path) && !PUBLIC_PREFIXES.some((p) => path.startsWith(p))) {
    const url = request.nextUrl.clone();
    url.pathname = "/dang-nhap";
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|manifest.webmanifest|sw.js|offline.html|doc-chu/|.*\\.(?:svg|png|jpg|jpeg|webp)$).*)",
  ],
};
