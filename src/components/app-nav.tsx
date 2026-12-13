import { Suspense } from "react";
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
  if (profile.role === "buyer") {
    const { count } = await supabase
      .from("produce_offers")
      .select("id", { count: "exact", head: true })
      .eq("to_id", userId)
      .eq("status", "pending");
    waiting = count ?? 0;
  }
  return <BottomNav role={profile.role} unread={unread ?? 0} waiting={waiting} />;
}

/** Menu dưới cùng cho các trang đã đăng nhập. Tự tải vai trò và số thông báo. */
export function AppNav() {
  return (
    <Suspense fallback={null}>
      <AppNavContent />
    </Suspense>
  );
}
