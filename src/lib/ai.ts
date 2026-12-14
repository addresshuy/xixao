/** Bật phần hỏi AI khi có API key (Vercel → Environment Variables → ANTHROPIC_API_KEY). */
export const aiEnabled = () => Boolean(process.env.ANTHROPIC_API_KEY);

/** Số câu mỗi người mỗi ngày, để giữ chi phí lúc pilot. */
export const AI_DAILY_LIMIT = 10;

export type AiAnswer = {
  summary: string;
  likely: { name: string; confidence: "cao" | "vừa" | "thấp"; handbook: string }[];
  do_now: string[];
  prevent: string[];
  see_expert: string;
  need_spray: boolean;
  off_topic: boolean;
  /** Bài trong sổ tay nhà nông nên đọc thêm (slug ở wiki.ts). Câu hỏi cũ không có. */
  article?: string;
};
