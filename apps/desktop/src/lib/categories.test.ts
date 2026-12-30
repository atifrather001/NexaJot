import { describe, expect, it } from 'vitest';
import { categoryForTemplate, listCategories, pickOpenNotebook } from './categories';
import { isHashtagName } from './markdown';

const tagOf = (name: string) => categoryForTemplate({ name })?.tag;

describe('template categories', () => {
  it('gives every template its category', () => {
    expect(['Business card', 'Idea', 'Process', 'API key', 'To-do list', 'Meeting notes', '1:1'].map(tagOf)).toEqual([
      'contact', 'idea', 'process', 'api-key', 'todo', 'meeting-notes', 'one-on-one',
    ]);
    expect(tagOf('Blank note')).toBeUndefined();
    expect(tagOf('2026')).toBeUndefined();
    expect(tagOf('constructor')).toBe('constructor');
  });
  it('makes tags that work as #tags', () => {
    for (const n of ['1:1', 'Client: intake (v2)', 'Réunion d’équipe', 'x'.repeat(200)]) expect(isHashtagName(tagOf(n)!)).toBe(true);
  });
  it('lists the main categories first, without To-do or duplicates', () => {
    const l = listCategories([{ name: 'Weekly plan' }, { name: 'Idea' }, { name: 'To-do list' }, { name: 'Bug report' }, { name: 'bug report' }]);
    expect(l.map((c) => c.tag)).toEqual(['contact', 'idea', 'process', 'api-key', 'bug-report', 'weekly-plan']);
  });
  it('recognises older notes by title', () => {
    const match = (title: string) => listCategories([]).find((c) => c.title?.test(title))?.tag;
    expect(match('🔑 API key — OpenAI')).toBe('api-key');
    expect(match('Process — Onboarding')).toBe('process');
    expect(match('Process improvements')).toBeUndefined();
  });
});

describe('pickOpenNotebook', () => {
  it('prefers the shown, then the last opened, then a shared notebook', () => {
    expect(pickOpenNotebook(['a', 'b', 'c'], 'a', 'b', ['c'])).toBe('a');
    expect(pickOpenNotebook(['a', 'b', 'c'], null, 'b', ['c'])).toBe('b');
    expect(pickOpenNotebook(['a', 'c'], null, 'b', ['c'])).toBe('c');
    expect(pickOpenNotebook(['a'], null, null, [])).toBeUndefined();
  });
});
