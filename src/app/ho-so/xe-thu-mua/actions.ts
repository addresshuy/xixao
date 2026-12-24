"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { VEHICLES } from "@/lib/market";
import { createClient } from "@/lib/supabase/server";

export type TruckState = { error?: string } | null;

/** Thương lái ghi có xe tới ruộng lấy hay không. */
export async function saveBuyTruck(_prev: TruckState, fd: FormData): Promise<TruckState> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/dang-nhap");
  const has = fd.get("has") === "co";
  if (!has && fd.get("has") !== "khong") return { error: "Bạn chọn có xe hay chưa có xe nhé." };
  const vehicles = has ? [...new Set(fd.getAll("vehicles").map(String))].filter((v) => VEHICLES.some((x) => x.value === v)) : [];
  if (has && !vehicles.length) return { error: "Bạn chọn loại xe nhé." };
  const raw = String(fd.get("tons") ?? "").trim().replace(",", ".");
  const kg = has && raw ? Math.round(Number(raw) * 1000) : null;
  if (kg != null && !(kg >= 50 && kg <= 50_000)) return { error: "Số tấn chưa đúng. Ví dụ: 2,5." };
  const { error } = await supabase.from("profiles").update({ buy_truck: has, vehicles, buy_truck_kg: kg }).eq("id", userId).eq("role", "buyer");
  if (error) return { error: "Chưa lưu được. Bạn thử lại nhé." };
  refresh();
  redirect("/ho-so");
}
