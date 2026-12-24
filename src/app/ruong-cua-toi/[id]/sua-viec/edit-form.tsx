"use client";

import { startTransition, useState } from "react";
import { useFormAction } from "@/lib/use-form-action";
import { TaskEditor, type EditTask } from "@/components/task-editor";
import type { Stage } from "@/lib/crops";
import { updateCustomTasks, type TasksFormState } from "../../actions";

export function EditTasksForm({ plotId, start, stage, initial }: { plotId: string; start: string; stage?: Stage; initial: EditTask[] }) {
  const [state, action, pending] = useFormAction<TasksFormState>(updateCustomTasks, null);
  const [tasks, setTasks] = useState(initial);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="flex flex-col gap-3 rounded-2xl bg-green-50 p-4"
    >
      <input type="hidden" name="id" value={plotId} />
      {stage && <input type="hidden" name="gd" value={stage} />}
      <TaskEditor tasks={tasks} onChange={setTasks} start={start} only={stage} />
      {state?.error && <p className="font-semibold text-red-700">{state.error}</p>}
      <button className="btn-primary" disabled={pending || !tasks.some((t) => t.on)}>
        {pending ? "Đang lưu..." : "Lưu lịch việc"}
      </button>
    </form>
  );
}
