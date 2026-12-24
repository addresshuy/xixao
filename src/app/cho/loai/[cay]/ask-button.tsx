"use client";

import { Ico } from "@/components/ico";
import { useFormAction } from "@/lib/use-form-action";
import { askHarvest, type OfferState } from "../../actions";

/** Nút "Hỏi giữ hàng" trên vườn sắp thu: báo chủ vườn, hiện kết quả ngay dưới nút. */
export function AskHarvestButton({ plotId }: { plotId: string }) {
  const [state, action, pending] = useFormAction<OfferState>(askHarvest, null);
  return (
    <form action={action} className="flex flex-1 flex-col gap-1">
      <input type="hidden" name="plot" value={plotId} />
      <button className="btn-primary min-h-12 w-full" disabled={pending || !!state?.ok}>
        {state?.ok ? <><Ico e="✅" /> Đã hỏi</> : pending ? "Đang gửi…" : <><Ico e="🤝" /> Hỏi giữ hàng</>}
      </button>
      {state && <p role="status" className={state.ok ? "text-green-800" : "text-red-700"}>{state.msg}</p>}
    </form>
  );
}
