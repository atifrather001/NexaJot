import { describe, expect, it } from 'vitest';
import { isTodoTemplate, isTodoTitle } from './todo';

describe('To-do detection', () => {
  it('matches titles made by the To-do template and plain To-do titles', () => {
    for (const t of ['To-do — 2026-12-14', 'To-do', 'todo list', 'Todo: groceries', 'TO DO this week']) expect(isTodoTitle(t)).toBe(true);
  });
  it('ignores other titles', () => {
    for (const t of ['', 'Meeting notes', 'Things to do', 'Today', 'Toddler plan', null, undefined]) expect(isTodoTitle(t)).toBe(false);
  });
  it('recognises the To-do template by name', () => {
    expect(isTodoTemplate({ name: 'To-do list' })).toBe(true);
    expect(isTodoTemplate({ name: 'Weekly plan' })).toBe(false);
  });
});
