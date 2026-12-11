import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** Chạm 1 thông báo: đánh dấu đã đọc rồi mở đúng trang. */
export async function GET(request: NextRequest, ctx: RouteContext<"/thong-bao/[id]">) {
  const { id } = await ctx.params;
  const supabase = await createClient();
  const { data } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", Number(id))
    .select("url")
    .maybeSingle();
  const url = data?.url?.startsWith("/") ? data.url : "/thong-bao";
  return NextResponse.redirect(new URL(url, request.url));
}
