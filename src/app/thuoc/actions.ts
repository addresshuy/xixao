"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { parseMoneyInput } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";
import { findDrug, findFert, findInput, INPUT_ERRORS } from "@/lib/thuoc";
import { findPest } from "@/lib/pests";
import { todayVN } from "@/lib/constants";

export type FormState = { error?: string } | null;

/** Báo giá thuốc / phân vừa mua: vị trí lấy từ hồ sơ, cùng món cùng ngày thì sửa giá. */
export async function reportInputPrice(_prev: FormState, formData: FormData): Promise<FormState> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) redirect("/dang-nhap");
  const item = String(formData.get("item") ?? "");
  if (!findInput(item)) return { error: INPUT_ERRORS.bad_item };
  // Gõ "28" hiểu là 28 ngàn, "1,15tr" là 1.150.000đ, gõ đủ số thì hiểu là đồng
  const price = parseMoneyInput(String(formData.get("price") ?? ""));
  if (price == null || price === "invalid" || price < 500) return { error: INPUT_ERRORS.bad_price };
  const shop = String(formData.get("shop") ?? "").trim().slice(0, 80) || null;
  const { data: res, error } = await supabase.rpc("report_input_price", { p_item: item, p_price: price, p_shop: shop });
  if (error) return { error: "Chưa gửi được, bạn thử lại nhé." };
  if (res !== "ok") return { error: INPUT_ERRORS[res as string] ?? "Chưa gửi được, bạn thử lại nhé." };
  refresh();
  redirect(`/thuoc/gia?mon=${item}&da-bao=1`);
}

/** Ghi lần phun thuốc / bón phân vào thửa, cộng tiền vào Chi của thửa. */
export async function logInput(_prev: FormState, formData: FormData): Promise<FormState> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) redirect("/dang-nhap");
  const plotId = String(formData.get("plot") ?? "");
  if (!/^[0-9a-f-]{36}$/.test(plotId)) return { error: "Chọn thửa trước nhé." };
  const { data: plot } = await supabase.from("plots").select("id, crop").eq("id", plotId).eq("owner_id", uid).maybeSingle();
  if (!plot) return { error: "Không thấy thửa này." };
  const kind = formData.get("kind") === "phan" ? "phan" : "thuoc";
  const item = String(formData.get("item") ?? "");
  const drug = kind === "thuoc" ? findDrug(item) : null;
  const fert = kind === "phan" ? findFert(item) : null;
  // Thuốc chưa có trong danh mục: tự ghi tên, loại bao bì, số ngày cách ly trên nhãn
  const own = kind === "thuoc" && item === "khac";
  const nameOnPack = String(formData.get("item_name") ?? "").trim().replace(/\s+/g, " ").slice(0, 60);
  const phiRaw = String(formData.get("item_phi") ?? "").trim();
  if (own && nameOnPack.length < 2) return { error: "Bạn ghi tên thuốc trên gói nhé." };
  if ((own || (drug && formData.has("item_phi"))) && !(/^\d{1,3}$/.test(phiRaw) && Number(phiRaw) <= 120)) return { error: "Bạn ghi phun xong mấy ngày mới được thu, coi trên nhãn (từ 0 tới 120)." };
  if (!drug && !fert && !own) return { error: kind === "thuoc" ? "Chọn thuốc đã phun nhé." : "Chọn phân đã bón nhé." };
  const qty = Number(String(formData.get("qty") ?? "").replace(",", "."));
  if (!Number.isFinite(qty) || qty <= 0 || qty > 100000) return { error: "Số lượng chưa đúng." };
  const unit = drug ? drug.unit : own ? (formData.get("item_unit") === "chai" ? "chai" : "gói") : "kg";
  const used = String(formData.get("used_on") ?? "");
  const today = todayVN();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(used) || used > today) return { error: "Ngày chưa đúng, không chọn ngày tới nhé." };
  const costRaw = parseMoneyInput(String(formData.get("cost") ?? ""));
  if (costRaw === "invalid") return { error: "Số tiền chưa đúng." };
  const cost = costRaw ?? 0;
  const pestKey = String(formData.get("pest") ?? "");
  const pest = pestKey ? findPest(plot.crop, pestKey) : null;
  // Khớp theo hoạt chất (tên trên gói khác tên trong danh mục): không ghi nhầm sang tên thuốc khác
  const byActive = !!drug && formData.has("item_name");
  const label = own ? nameOnPack : drug ? (byActive ? (nameOnPack ? `${nameOnPack.slice(0, 40)} (${drug.active})` : `Thuốc ${drug.active}`) : `${drug.brand} (${drug.active})`) : fert!.name;

  let costId: string | null = null;
  if (cost > 0) {
    const { data: c } = await supabase
      .from("plot_costs")
      .insert({ plot_id: plot.id, owner_id: uid, kind, amount: cost, note: `${label}`.slice(0, 120), spent_on: used })
      .select("id")
      .single();
    costId = c?.id ?? null;
  }
  const { error } = await supabase.from("plot_inputs").insert({
    plot_id: plot.id,
    owner_id: uid,
    kind,
    item,
    item_label: label.slice(0, 80),
    pest_key: pest?.key ?? null,
    qty: Math.round(qty * 10) / 10,
    unit,
    cost,
    phi_days: kind === "thuoc" && phiRaw ? Number(phiRaw) : (drug?.phi ?? 0),
    used_on: used,
    public: formData.get("public") === "on",
    cost_id: costId,
  });
  if (error) {
    if (costId) await supabase.from("plot_costs").delete().eq("id", costId);
    return { error: "Chưa lưu được, bạn thử lại nhé." };
  }
  refresh();
  redirect(`/ruong-cua-toi/${plot.id}?mo=nhat-ky&da-ghi=1`);
}

/** Xoá 1 dòng nhật ký (và khoản chi đi kèm). */
export async function deleteInput(formData: FormData) {
  const supabase = await createClient();
  const id = String(formData.get("id") ?? "");
  if (!/^[0-9a-f-]{36}$/.test(id)) return;
  const { data: row } = await supabase.from("plot_inputs").select("cost_id").eq("id", id).maybeSingle();
  await supabase.from("plot_inputs").delete().eq("id", id);
  if (row?.cost_id) await supabase.from("plot_costs").delete().eq("id", row.cost_id);
  refresh();
}

/** Bật / tắt cho người mua thấy 1 dòng nhật ký. */
export async function toggleInputPublic(formData: FormData) {
  const supabase = await createClient();
  const id = String(formData.get("id") ?? "");
  if (!/^[0-9a-f-]{36}$/.test(id)) return;
  await supabase.from("plot_inputs").update({ public: formData.get("on") === "1" }).eq("id", id);
  refresh();
}
