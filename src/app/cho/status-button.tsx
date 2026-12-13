import { setListingStatus } from "./actions";

/** Nút đổi trạng thái tin của mình: Đã bán hết / Mở bán lại; Đã đủ hàng / Cần mua tiếp. */
export function StatusButton({ id, kind, to, label }: { id: string; kind: "listing" | "request"; to: string; label: string }) {
  return (
    <form action={setListingStatus} className="flex flex-1">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="status" value={to} />
      <button className="btn-soft w-full">{label}</button>
    </form>
  );
}
