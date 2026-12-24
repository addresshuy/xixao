"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ROLES, type Role } from "@/lib/constants";

export async function chooseRole(formData: FormData) {
  const role = formData.get("role") as Role;
  if (!ROLES.some((r) => r.value === role)) throw new Error("Vai trò không hợp lệ");

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/dang-nhap");

  const { error } = await supabase
    .from("profiles")
    .update({ role, ...(role === "hauler" ? { haul_on: true } : {}), updated_at: new Date().toISOString() })
    .eq("id", userId);
  if (error) throw new Error(error.message);

  refresh();
  redirect("/ho-so");
}
