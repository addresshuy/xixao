import { NextResponse, type NextRequest } from "next/server";

/** Link mời hàng xóm: nhớ ấp được mời (cookie 30 ngày) rồi mở trang ấp. Chưa đăng nhập thì trang ấp tự chuyển sang đăng nhập. */
export async function GET(req: NextRequest, ctx: RouteContext<"/moi/[id]">) {
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return NextResponse.redirect(new URL("/", req.url));
  const res = NextResponse.redirect(new URL(`/ap/${id}`, req.url));
  res.cookies.set("xx-ap", id, { maxAge: 60 * 60 * 24 * 30, path: "/", sameSite: "lax", httpOnly: true });
  return res;
}
