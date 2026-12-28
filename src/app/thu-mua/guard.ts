import "server-only";
import { redirect } from "next/navigation";
import { nextStepFor } from "@/lib/constants";
import { getCurrentProfile } from "@/lib/supabase/server";

/** Trang chỉ dành cho Chợ, bách hoá. */
export async function requireBuyer() {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const next = nextStepFor(profile);
  if (next !== "/trang-chu") redirect(next);
  if (profile!.role !== "buyer") redirect("/cho/thu-mua");
  return { supabase, userId, profile: profile! };
}
