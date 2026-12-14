"use client";

import { useActionState, useState } from "react";
import { TaskEditor, type EditTask } from "@/components/task-editor";
import { updateCustomTasks, type TasksFormState } from "../../actions";

export function EditTasksForm({ plotId, initial }: { plotId: string; initial: EditTask[] }) {
  const [state, action, pending] = useActionState<TasksFormState, FormData>(updateCustomTasks, null);
  const [tasks, setTasks] = useState(initial);
  return (
    <form action={action} className="flex flex-col gap-3 rounded-2xl bg-green-50 p-4">
      <input type="hidden" name="id" value={plotId} />
      <TaskEditor tasks={tasks} onChange={setTasks} />
      {state?.error && <p className="font-semibold text-red-700">{state.error}</p>}
      <button className="btn-primary" disabled={pending || !tasks.some((t) => t.on)}>
        {pending ? "Đang lưu..." : "Lưu lịch việc"}
      </button>
    </form>
  );
}
