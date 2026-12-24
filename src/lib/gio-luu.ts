import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Slot } from "./gio";

export async function saveSlotRow(supabase: SupabaseClient, userId: string, kind: string, ref: string, s: Slot) {
  const { error } = await supabase
    .from("work_times")
    .upsert({ user_id: userId, kind, ref, shift: s.shift, start_min: s.start, dur_min: s.dur, updated_at: new Date().toISOString() }, { onConflict: "user_id,kind,ref" });
  return !error;
}
