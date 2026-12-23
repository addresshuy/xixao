import { Suspense } from "react";
import { todayVN } from "@/lib/constants";
import { countTodo } from "@/lib/deal-load";
import { getCurrentProfile } from "@/lib/supabase/server";
import { BottomNav } from "./bottom-nav";

async function AppNavContent() {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId || !profile?.role || profile.is_banned) return null;
  const { count: unread } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .is("read_at", null);
  let waiting = 0;
  if (profile.role === "farmer") {
    const { count } = await supabase
      .from("applications")
      .select("id, jobs!inner(owner_id, status)", { count: "exact", head: true })
      .eq("jobs.owner_id", userId)
      .eq("jobs.status", "open")
      .eq("status", "pending");
    waiting = count ?? 0;
  }
  if (profile.role === "worker" || profile.role === "service") {
    // Việc đã gọi, tin còn mở mà chưa ghi là hẹn hay không: nhắc trả lời
    const { count } = await supabase
      .from("applications")
      .select("id, jobs!inner(status, work_date)", { count: "exact", head: true })
      .eq("worker_id", userId)
      .eq("status", "pending")
      .is("worker_booked_at", null)
      .eq("jobs.status", "open")
      .gte("jobs.work_date", todayVN());
    waiting = count ?? 0;
  }
  // Đơn mua bán, tiền, cuộc gọi đang chờ mình trả lời
  let deals = 0;
  if (profile.role === "buyer" || profile.role === "farmer" || profile.role === "hauler") {
    const t = await countTodo(supabase, userId);
    deals = t.offers + t.pays + t.calls;
  }
  return <BottomNav role={profile.role} unread={unread ?? 0} waiting={waiting} deals={deals} />;
}

/** Menu dưới cùng cho các trang đã đăng nhập. Tự tải vai trò và số thông báo. */
export function AppNav() {
  return (
    <Suspense fallback={null}>
      <AppNavContent />
    </Suspense>
  );
}
