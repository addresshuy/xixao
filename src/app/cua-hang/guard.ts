import "server-only";
import { redirect } from "next/navigation";
import { nextStepFor } from "@/lib/constants";
import { getCurrentProfile } from "@/lib/supabase/server";

/** Trang chỉ dành cho đại lý. */
export async function requireDealer() {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const next = nextStepFor(profile);
  if (next !== "/trang-chu") redirect(next);
  if (profile!.role !== "dealer") redirect("/cho/vat-tu");
  return { supabase, userId, profile: profile! };
}
