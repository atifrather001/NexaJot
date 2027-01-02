// Search for the web version. Same query language and rules as crates/jotly-search:
// words, "phrases" and prefix* are alternatives, everything else narrows the results.
import { tagMatches } from '../tagSearch';

export interface SearchNote {
  id: string;
  title: string;
  text: string;
  notebookId: string | null;
  notebook: string;
  tags: { id: string; name: string }[];
  created: string;
  updated: string;
  /** Types of the note's attachments. */
  mimes: string[];
  hasTask: boolean;
}

export interface SearchScope {
  notebookId?: string;
  tagIds?: string[];
}

const KEYS = /^(notebook|-?tag|intitle|created|updated|todo|has|source):(.*)$/s;
const MIMES: Record<string, string> = { attachment: '', image: 'image/', pdf: 'application/pdf', audio: 'audio/' };

/** Lowercase words without accents, with a space on both sides, so whole words can be looked up. */
function words(text: string): string {
  const w = text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().match(/[\p{L}\p{N}]+/gu);
  return w ? ` ${w.join(' ')} ` : ' ';
}

/** `>-7d`, `<2026-01-01`, `-7d` → direction and ISO time. */
function dateLimit(value: string): { after: boolean; at: string } | null {
  const m = /^(>=?|<=?)?(.+)$/.exec(value);
  if (!m || (!m[1] && !m[2].startsWith('-'))) return null;
  const after = !m[1]?.startsWith('<');
  const rel = /^-(\d{1,6})([dwmy])$/.exec(m[2]);
  if (!rel) return m[2].startsWith('-') ? null : { after, at: m[2] };
  const days = Number(rel[1]) * { d: 1, w: 7, m: 30, y: 365 }[rel[2] as 'd'];
  const at = new Date(Date.now() - days * 86_400_000);
  return isNaN(at.getTime()) ? null : { after, at: at.toISOString() };
}

/** Turn a query into a test for one note, or null when it asks for nothing. */
export function compile(query: string, scope: SearchScope = {}): ((n: SearchNote) => boolean) | null {
  type Test = (n: SearchNote, text: string) => boolean;
  const any: Test[] = [];
  const all: Test[] = [];
  const addText = (raw: string, prefix = false) => {
    const w = words(raw).trim();
    if (w) any.push((_, text) => text.includes(prefix ? ` ${w}` : ` ${w} `));
  };
  const hasTag = (n: SearchNote, name: string) => n.tags.some((t) => tagMatches(t.name, name));

  const tokens = query.match(/(?:"[^"]*"?|[^\s"])+/g) ?? [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    const keyed = KEYS.exec(t);
    if (keyed) {
      const key = keyed[1];
      // `notebook: Work` works like `notebook:Work`.
      const value = (keyed[2] || tokens[++i] || '').replace(/^"+|"+$/g, '');
      if (!value) continue;
      const name = value.replace(/^#+/, '');
      if (key === 'notebook') all.push((n) => n.notebook.toLowerCase() === value.toLowerCase());
      else if (key === 'tag') all.push((n) => hasTag(n, name));
      else if (key === '-tag') all.push((n) => !n.tags.some((x) => x.name.toLowerCase() === name.toLowerCase()));
      else if (key === 'intitle') all.push((n) => words(n.title).includes(` ${words(value).trim()} `));
      else if (key === 'created' || key === 'updated') {
        const limit = dateLimit(value);
        if (limit) all.push((n) => (limit.after ? n[key] > limit.at : n[key] < limit.at));
        else addText(value);
      } else if (key === 'has' && value === 'task') all.push((n) => n.hasTask);
      else if (key === 'has' && value in MIMES) all.push((n) => n.mimes.some((m) => m.startsWith(MIMES[value])));
      else if (key === 'source' && value === 'web') all.push(() => false); // clipped pages only reach the desktop app
    } else if (t.startsWith('#')) {
      const name = t.slice(1).replace(/\*+$/, '');
      // Hashtags further down a note are not tags by default, so look in the text too.
      if (name) all.push((n) => hasTag(n, name) || ` ${n.title} ${n.text}`.replace(/\n/g, ' ').toLowerCase().includes(` #${name.toLowerCase()}`));
    } else if (t.startsWith('-#')) {
      const name = t.slice(2).toLowerCase();
      if (name) all.push((n) => !n.tags.some((x) => x.name.toLowerCase() === name));
    } else if (t.startsWith('-') && t.length > 1) {
      const w = words(t.slice(1)).trim();
      if (w) all.push((_, text) => !text.includes(` ${w} `));
    } else if (t !== 'OR') {
      addText(t, t.length > 1 && t.endsWith('*'));
    }
  }
  if (!any.length && !all.length && !scope.notebookId && !scope.tagIds?.length) return null;
  return (n) => {
    if (scope.notebookId && n.notebookId !== scope.notebookId) return false;
    if (scope.tagIds?.some((id) => !n.tags.some((t) => t.id === id))) return false;
    // The bar between title and text keeps a phrase from matching across them.
    const text = `${words(n.title)}|${words(n.text)}`;
    return all.every((f) => f(n, text)) && (!any.length || any.some((f) => f(n, text)));
  };
}
