"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { findCrop, OTHER_CROP } from "@/lib/crops";
import { AUTHOR_COLUMNS, COMMENT_COLUMNS, MAX_POST_PHOTOS, POST_KINDS } from "@/lib/feed";
import { findPest } from "@/lib/pests";
import { pushAfter } from "@/lib/push-after";
import { isReaction } from "@/lib/reactions";
import { createClient } from "@/lib/supabase/server";

export type FormState = { error?: string } | null;
export type SolveState = { error?: string; ok?: boolean; tipId?: string } | null;

const MAX_PHOTO = 1024 * 1024;
const isUuid = (v: string) => /^[0-9a-f-]{36}$/.test(v);
const text = (v: FormDataEntryValue | null, max: number) => (typeof v === "string" ? v.trim().slice(0, max) || null : null);

async function me() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/dang-nhap");
  const { data: profile } = await supabase.from("profiles").select("role, district, commune, lat, lng, is_banned").eq("id", userId).single();
  if (profile?.is_banned) redirect("/bi-khoa");
  return { supabase, userId, profile };
}

function imageFiles(formData: FormData, name: string, max: number) {
  return formData
    .getAll(name)
    .filter((f): f is File => typeof f === "object" && f !== null && "size" in f && f.size > 0)
    .filter((f) => f.size <= MAX_PHOTO && ["image/jpeg", "image/webp", "image/png"].includes(f.type))
    .slice(0, max);
}

async function upload(supabase: Awaited<ReturnType<typeof createClient>>, userId: string, files: File[]) {
  const out: string[] = [];
  for (const f of files) {
    const path = `${userId}/${crypto.randomUUID()}.jpg`;
    const { error } = await supabase.storage.from("posts").upload(path, f, { contentType: f.type, upsert: false });
    if (!error) out.push(path);
  }
  return out;
}

/** Đăng bài lên bảng tin xóm, kèm tối đa 4 ảnh (đã thu nhỏ trên máy). Không có video. */
export async function createPost(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, userId, profile } = await me();
  const kind = String(formData.get("kind") ?? "");
  if (!POST_KINDS.some((k) => k.value === kind)) return { error: "Bạn chọn loại bài (hỏi, kinh nghiệm...) nhé." };
  const body = text(formData.get("body"), 2000);
  if (!body || body.length < 5) return { error: "Bạn viết vài chữ nội dung nhé." };

  const cropRaw = String(formData.get("crop") ?? "");
  let crop: string | null = null;
  let crop_label: string | null = null;
  if (cropRaw === OTHER_CROP) {
    crop_label = text(formData.get("crop_other"), 60);
    crop = crop_label ? OTHER_CROP : null;
  } else if (findCrop(cropRaw)) {
    crop = cropRaw;
    crop_label = findCrop(cropRaw)!.label;
  }
  const pestRaw = String(formData.get("pest_key") ?? "");
  const pest_key = crop && findPest(crop, pestRaw) ? pestRaw : null;

  const photos = await upload(supabase, userId, imageFiles(formData, "photos", MAX_POST_PHOTOS));
  const { data: row, error } = await supabase
    .from("posts")
    .insert({
      author_id: userId,
      kind,
      body,
      photos,
      crop,
      crop_label,
      pest_key,
      commune: profile?.commune ?? null,
      district: profile?.district ?? null,
      lat: profile?.lat ?? null,
      lng: profile?.lng ?? null,
    })
    .select("id")
    .single();
  if (error || !row) {
    if (photos.length) await supabase.storage.from("posts").remove(photos);
    return { error: "Chưa đăng được. Bạn thử lại nhé." };
  }
  pushAfter();
  refresh();
  redirect(`/bang-tin/${row.id}?moi=1`);
}

/** Bình luận / trả lời, kèm 1 ảnh nếu muốn. */
export async function addComment(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, userId } = await me();
  const postId = String(formData.get("post_id") ?? "");
  if (!isUuid(postId)) return null;
  const body = text(formData.get("body"), 1000);
  if (!body) return { error: "Bạn viết vài chữ nhé." };
  const [photo] = await upload(supabase, userId, imageFiles(formData, "photo", 1));
  const { error } = await supabase.from("post_comments").insert({ post_id: postId, author_id: userId, body, photo: photo ?? null });
  if (error) {
    if (photo) await supabase.storage.from("posts").remove([photo]);
    return { error: "Chưa gửi được. Bạn thử lại nhé." };
  }
  pushAfter();
  refresh();
  return null;
}

/** Bấm / bỏ "Hay". */
export async function toggleLike(formData: FormData) {
  const { supabase, userId } = await me();
  const postId = String(formData.get("post_id") ?? "");
  if (!isUuid(postId)) return;
  if (formData.get("on") === "1") {
    const raw = formData.get("icon");
    const icon = isReaction(raw) ? raw : "hay";
    // Đã khen rồi thì đổi hình, chưa thì thêm
    const { data: changed } = await supabase.from("post_likes").update({ icon }).eq("post_id", postId).eq("user_id", userId).select("post_id");
    if (!changed?.length) await supabase.from("post_likes").insert({ post_id: postId, user_id: userId, icon });
  } else await supabase.from("post_likes").delete().eq("post_id", postId).eq("user_id", userId);
  refresh();
}

const SOLVE_ERRORS: Record<string, string> = {
  not_owner: "Chỉ người hỏi mới chọn được.",
  not_question: "Chỉ câu hỏi mới chọn câu trả lời được.",
  not_open: "Câu hỏi này đã chọn câu trả lời rồi.",
  no_comment: "Không thấy câu trả lời này nữa.",
  self: "Bạn không tự chọn câu trả lời của mình được.",
};

/** Người hỏi chọn câu trả lời đã giải quyết được: lưu vào Sổ tay nhà nông (kinh nghiệm bà con). */
export async function markSolved(_prev: SolveState, formData: FormData): Promise<SolveState> {
  const { supabase } = await me();
  const postId = String(formData.get("post_id") ?? "");
  const commentId = Number(formData.get("comment_id"));
  if (!isUuid(postId) || !Number.isInteger(commentId)) return null;
  const title = text(formData.get("title"), 120) ?? "";
  const { data, error } = await supabase.rpc("mark_solved", { p_post: postId, p_comment: commentId, p_title: title });
  if (error) return { error: "Chưa lưu được. Bạn thử lại nhé." };
  if (data !== "ok") return { error: SOLVE_ERRORS[String(data)] ?? "Chưa lưu được." };
  const { data: tip } = await supabase.from("community_tips").select("id").eq("post_id", postId).maybeSingle();
  pushAfter();
  refresh();
  return { ok: true, tipId: tip?.id };
}

/** Xoá bài của mình (kèm ảnh). Bài đã lưu vào sổ tay vẫn còn trong sổ tay. */
export async function deletePost(formData: FormData) {
  const { supabase, userId } = await me();
  const id = String(formData.get("id") ?? "");
  if (!isUuid(id)) return;
  const { data: post } = await supabase.from("posts").select("photos, status").eq("id", id).eq("author_id", userId).maybeSingle();
  if (!post) return;
  await supabase.from("posts").delete().eq("id", id).eq("author_id", userId);
  // Ảnh câu hỏi đã vào sổ tay thì giữ lại cho bài sổ tay
  if (post.status !== "solved" && post.photos?.length) await supabase.storage.from("posts").remove(post.photos);
  refresh();
  redirect("/bang-tin");
}

export async function deleteComment(formData: FormData) {
  const { supabase, userId } = await me();
  const id = Number(formData.get("id"));
  if (!Number.isInteger(id)) return;
  const { data: c } = await supabase.from("post_comments").select("photo").eq("id", id).eq("author_id", userId).eq("is_solution", false).maybeSingle();
  if (!c) return;
  await supabase.from("post_comments").delete().eq("id", id).eq("author_id", userId);
  if (c.photo) await supabase.storage.from("posts").remove([c.photo]);
  refresh();
}

/** "Cách này giúp được tôi" trên bài sổ tay bà con. */
export async function markHelped(formData: FormData) {
  const { supabase, userId } = await me();
  const id = String(formData.get("tip_id") ?? "");
  if (!isUuid(id)) return;
  await supabase.from("tip_helps").insert({ tip_id: id, user_id: userId });
  refresh();
}

/** Nông dân giỏi bật / tắt thông báo khi bà con gần đó hỏi. */
export async function setNotifyQuestions(formData: FormData) {
  const { supabase, userId } = await me();
  await supabase.from("profiles").update({ notify_questions: formData.get("on") === "1" }).eq("id", userId);
  refresh();
}

export type SheetComment = {
  id: number;
  author: string;
  expert: boolean;
  body: string;
  photo: string | null;
  created_at: string;
  solution: boolean;
};

/** Bình luận của 1 bài, để mở khung bình luận ngay trên bảng tin (không chuyển trang). */
export async function loadComments(postId: string): Promise<SheetComment[]> {
  if (!isUuid(postId)) return [];
  const { supabase, userId } = await me();
  const { data } = await supabase
    .from("post_comments")
    .select(`${COMMENT_COLUMNS}, author:profiles!post_comments_author_id_fkey(${AUTHOR_COLUMNS})`)
    .eq("post_id", postId)
    .order("created_at", { ascending: true })
    .limit(200);
  type Row = { id: number; author_id: string; body: string; photo: string | null; is_solution: boolean; status: string; created_at: string; author: { full_name: string | null; expert: boolean } | null };
  return ((data ?? []) as unknown as Row[])
    .filter((c) => c.status === "ok" || c.author_id === userId)
    .sort((a, b) => Number(b.is_solution) - Number(a.is_solution) || a.created_at.localeCompare(b.created_at))
    .map((c) => ({
      id: c.id,
      author: c.author?.full_name ?? "Bà con",
      expert: !!c.author?.expert,
      body: c.body,
      photo: c.photo,
      created_at: c.created_at,
      solution: c.is_solution,
    }));
}
