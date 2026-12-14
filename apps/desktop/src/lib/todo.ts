/** Tag that marks a note as a To-do list (added automatically by the To-do template). */
export const TODO_TAG = 'todo';
/** Title made by the To-do template ("To-do — 2026-12-14"), or a plain "To-do"/"Todo" title. */
export function isTodoTitle(title: string | null | undefined) {
  return /^\s*to-?\s?do\b/i.test(title ?? '');
}
export function isTodoTemplate(t: { name: string }) {
  return /^\s*to-?\s?do\b/i.test(t.name);
}
