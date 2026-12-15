/**
 * Tin đăng việc gắn với kế hoạch mùa vụ: tên các việc được ghi ở đầu ghi chú,
 * theo đúng một khuôn app tự viết, rồi tới phần chủ ruộng ghi thêm.
 *
 *   Việc cần làm:
 *   • Xử lý ra hoa (thắp đèn)
 *   Ghi thêm: tưới nước, phun thuốc
 */
const HEAD = "Việc cần làm:";
const BULLET = "• ";
const EXTRA = "Ghi thêm: ";

/** Việc phát sinh hay đi kèm, bấm để thêm vào ghi chú. */
export const EXTRA_CHORES = ["Tưới nước", "Phun thuốc", "Bón phân", "Làm cỏ", "Tỉa cành", "Khuân vác"] as const;

export function buildJobNote(titles: string[], extra: string | null): string | null {
  const more = extra?.trim() || null;
  if (!titles.length) return more;
  const list = titles.map((t) => BULLET + t.replace(/\s+/g, " ").trim()).join("\n");
  return (`${HEAD}\n${list}` + (more ? `\n${EXTRA}${more}` : "")).slice(0, 1000);
}

export function splitJobNote(note: string | null | undefined): { tasks: string[]; extra: string | null } {
  if (!note) return { tasks: [], extra: null };
  const lines = note.split("\n");
  if (lines[0]?.trim() !== HEAD) return { tasks: [], extra: note.trim() || null };
  let i = 1;
  const tasks: string[] = [];
  while (i < lines.length && lines[i].startsWith(BULLET)) tasks.push(lines[i++].slice(BULLET.length).trim());
  let rest = lines.slice(i).join("\n").trim();
  if (rest.startsWith(EXTRA)) rest = rest.slice(EXTRA.length).trim();
  return { tasks, extra: rest || null };
}

/** Thêm một việc phát sinh vào ô ghi chú, không lặp lại việc đã có. */
export function addChore(text: string, chore: string): string {
  const t = text.trim();
  if (t.toLowerCase().includes(chore.toLowerCase())) return text;
  if (!t) return chore;
  return /[,.;:]$/.test(t) ? `${t} ${chore.toLowerCase()}` : `${t}, ${chore.toLowerCase()}`;
}

/** Tên việc để làm tiêu đề tin: tên các việc trong kế hoạch, không có thì tên loại việc. */
export function jobTitle(job: { note?: string | null }, fallback: string): string {
  const { tasks } = splitJobNote(job.note);
  return tasks.length ? tasks.join(" · ") : fallback;
}
