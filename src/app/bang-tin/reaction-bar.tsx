"use client";

import { startTransition, useOptimistic } from "react";
import { REACTIONS, type ReactionCounts, type ReactionKey } from "@/lib/reactions";
import { toggleLike } from "./actions";

/** Hàng hình khen nhỏ cho bài khoe mùa. Mỗi người một lời khen, bấm hình khác là đổi, bấm lại là bỏ. */
export function ReactionBar({ postId, mine, counts, children }: { postId: string; mine: ReactionKey | null; counts: ReactionCounts; children?: React.ReactNode }) {
  const [state, setState] = useOptimistic({ mine, counts });
  const press = (key: ReactionKey) => {
    const on = state.mine !== key;
    const next = { ...state.counts };
    if (state.mine) next[state.mine] = Math.max(0, (next[state.mine] ?? 0) - 1);
    if (on) next[key] = (next[key] ?? 0) + 1;
    startTransition(async () => {
      setState({ mine: on ? key : null, counts: next });
      const fd = new FormData();
      fd.set("post_id", postId);
      fd.set("on", on ? "1" : "0");
      fd.set("icon", key);
      await toggleLike(fd);
    });
  };
  const picked = REACTIONS.find((r) => r.key === state.mine);
  return (
    <div className="flex flex-col gap-1" data-testid="reactions">
      <div className="flex flex-wrap items-center gap-0.5">
        {REACTIONS.map((r) => {
          const n = state.counts[r.key] ?? 0;
          const on = state.mine === r.key;
          return (
            <button
              key={r.key}
              type="button"
              onClick={() => press(r.key)}
              aria-pressed={on}
              aria-label={`${r.label}${n ? `, ${n} người` : ""}`}
              title={r.label}
              className={`flex h-11 min-w-11 items-center justify-center gap-1 rounded-full px-1 text-base font-bold active:scale-95 ${on ? "bg-mint text-brand-dark ring-2 ring-brand" : "text-stone-700"}`}
            >
              <span aria-hidden className="text-xl">{r.icon}</span>
              {n > 0 && n}
            </button>
          );
        })}
        {children && <span className="ml-auto">{children}</span>}
      </div>
      {picked && <p className="text-sm text-stone-600">Bạn khen: <b className="text-brand-dark">{picked.label}</b></p>}
    </div>
  );
}
