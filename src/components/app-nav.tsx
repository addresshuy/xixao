import { Suspense } from "react";
import { todayVN } from "@/lib/constants";
import { countTodo } from "@/lib/deal-load";
import { countUnread, getCurrentProfile } from "@/lib/supabase/server";
import { LastNav, RememberNav } from "./last-nav";

type Supabase = Awaited<ReturnType<typeof getCurrentProfile>>["supabase"];

/** Số người đang chờ chủ ruộng trả lời, hoặc số việc người làm đã gọi mà chưa ghi là hẹn hay không. */
async function countWaiting(supabase: Supabase, userId: string, role: string) {
  if (role === "farmer") {
    const { count } = await supabase
      .from("applications")
      .select("id, jobs!inner(owner_id, status)", { count: "exact", head: true })
      .eq("jobs.owner_id", userId)
      .eq("jobs.status", "open")
      .eq("status", "pending");
    return count ?? 0;
  }
  if (role === "worker" || role === "service") {
    // Việc đã gọi, tin còn mở mà chưa ghi là hẹn hay không: nhắc trả lời
    const { count } = await supabase
      .from("applications")
      .select("id, jobs!inner(status, work_date)", { count: "exact", head: true })
      .eq("worker_id", userId)
      .eq("status", "pending")
      .is("worker_booked_at", null)
      .eq("jobs.status", "open")
      .gte("jobs.work_date", todayVN());
    return count ?? 0;
  }
  return 0;
}

/** Đơn mua bán, tiền, cuộc gọi đang chờ mình trả lời. */
async function countDeals(supabase: Supabase, userId: string, role: string) {
  if (role !== "buyer" && role !== "farmer" && role !== "hauler") return 0;
  const t = await countTodo(supabase, userId);
  return t.offers + t.pays + t.calls;
}

async function AppNavContent() {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId || !profile?.role || profile.is_banned) return null;
  const role: string = profile.role;
  const [unread, waiting, deals] = await Promise.all([countUnread(), countWaiting(supabase, userId, role), countDeals(supabase, userId, role)]);
  return <RememberNav role={role} unread={unread} waiting={waiting} deals={deals} />;
}

/** Menu dưới cùng cho các trang đã đăng nhập. Tự tải vai trò và số thông báo; trong lúc tải vẫn hiện menu của trang trước. */
export function AppNav() {
  return (
    <Suspense fallback={<LastNav />}>
      <AppNavContent />
    </Suspense>
  );
}
