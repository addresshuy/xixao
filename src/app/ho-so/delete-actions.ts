"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export type DeleteState = { error?: string } | null;

/** Xoá vĩnh viễn tài khoản: xoá user đăng nhập, mọi dữ liệu liên quan xoá theo (on delete cascade). */
export async function deleteAccount(_prev: DeleteState, formData: FormData): Promise<DeleteState> {
  // Chấp nhận "XOÁ", "xóa", "xoa"... (bỏ dấu rồi so)
  const confirm = String(formData.get("confirm") ?? "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (confirm !== "xoa")
    return { error: "Gõ chữ XOÁ vào ô để xác nhận." };
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/dang-nhap");

  const admin = createAdminClient();
  if (!admin) return { error: "Chưa xoá được lúc này. Bạn liên hệ quản trị viên để được xoá giúp." };
  // Ảnh nông sản đã đăng (thư mục của mình trong bucket 'produce'): xoá trước, bảng dữ liệu xoá theo user.
  // Ảnh bảng tin (bucket 'posts') cũng vậy
  for (const bucket of ["produce", "posts"]) {
    const { data: files } = await admin.storage.from(bucket).list(userId, { limit: 1000 });
    if (files?.length) await admin.storage.from(bucket).remove(files.map((f) => `${userId}/${f.name}`));
  }
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) return { error: "Chưa xoá được. Bạn thử lại sau nhé." };
  await supabase.auth.signOut();
  redirect("/");
}
