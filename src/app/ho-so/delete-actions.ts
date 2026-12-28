"use server";

import { refresh } from "next/cache";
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
  // Hình hàng của đại lý ('supplies') và ảnh giấy phép ('licenses') cũng vậy
  for (const bucket of ["produce", "posts", "supplies", "licenses"]) {
    const { data: files } = await admin.storage.from(bucket).list(userId, { limit: 1000 });
    if (files?.length) await admin.storage.from(bucket).remove(files.map((f) => `${userId}/${f.name}`));
  }
  // Ảnh trả tiền nằm theo đơn (bucket 'receipts'). Đơn mất theo tài khoản, nên lấy đường dẫn trước, xoá ảnh sau khi xoá xong
  const { data: paid } = await admin
    .from("deal_payments")
    .select("photos, offer:produce_offers!inner(buyer_id, farmer_id)")
    .or(`buyer_id.eq.${userId},farmer_id.eq.${userId}`, { referencedTable: "produce_offers" })
    .neq("photos", "{}")
    .limit(1000);
  const receipts = (paid ?? []).flatMap((x) => x.photos as string[]);
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) return { error: "Chưa xoá được. Bạn thử lại sau nhé." };
  for (let i = 0; i < receipts.length; i += 500) await admin.storage.from("receipts").remove(receipts.slice(i, i + 500));
  await supabase.auth.signOut();
  refresh();
  redirect("/");
}
