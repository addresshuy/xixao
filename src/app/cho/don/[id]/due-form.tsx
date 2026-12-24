"use client";

import { useState } from "react";
import { DateQuick } from "@/components/date-quick";
import { setPayDue } from "../actions";

/** Hẹn ngày nào trả đủ: hai bên cùng thấy, tới ngày thì app nhắc. */
export function DueForm({ id, due, today }: { id: string; due: string | null; today: string }) {
  const [open, setOpen] = useState(false);
  if (!open) return <button type="button" onClick={() => setOpen(true)} className="btn-line w-full">{due ? "Đổi ngày hẹn trả" : "Hẹn ngày trả đủ"}</button>;
  return (
    <form action={setPayDue} onSubmit={() => setTimeout(() => setOpen(false), 0)} className="card flex flex-col gap-3">
      <input type="hidden" name="id" value={id} />
      <b>Hẹn trả đủ ngày nào?</b>
      <DateQuick label="Ngày hẹn trả đủ" name="pay_due" today={today} defaultValue={due && due >= today ? due : ""} required />
      <button className="btn-primary">Lưu ngày hẹn</button>
    </form>
  );
}
