import { NextResponse, type NextRequest } from "next/server";

/** Link mời vào Nhà mình: nhớ mã (cookie 7 ngày) rồi mở trang đồng ý. Chưa đăng nhập thì đăng nhập xong, trang chủ nhắc lại. */
export async function GET(req: NextRequest, ctx: RouteContext<"/nha/moi/[code]">) {
  const { code } = await ctx.params;
  if (!/^[a-z0-9]{10}$/.test(code)) return NextResponse.redirect(new URL("/", req.url));
  const res = NextResponse.redirect(new URL(`/nha-minh/vao?ma=${code}`, req.url));
  res.cookies.set("xx-nha", code, { maxAge: 60 * 60 * 24 * 7, path: "/", sameSite: "lax", httpOnly: true });
  return res;
}
