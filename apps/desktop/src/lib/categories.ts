import { TODO_TAG, isTodoTemplate } from './todo';

/**
 * Sidebar categories for notes made from templates. A note's category is a tag,
 * so it syncs with the note; the note itself lives in its notebook.
 */
export interface Category {
  tag: string;
  /** Sidebar name, such as "Ideas". */
  label: string;
  /** Used in "New …". */
  singular: string;
  /** Always listed in the sidebar, even without notes. */
  main?: boolean;
  /** Finds notes made before categories existed. */
  title?: RegExp;
}

export const CONTACT_TAG = 'contact';

const MAIN: Record<string, Category> = {
  'business card': { tag: CONTACT_TAG, label: 'Contacts', singular: 'contact', main: true, title: /^\s*📇/u },
  idea: { tag: 'idea', label: 'Ideas', singular: 'idea', main: true, title: /^\s*💡/u },
  process: { tag: 'process', label: 'Processes', singular: 'process', main: true, title: /^\s*process\s+[—–-]\s/i },
  'api key': { tag: 'api-key', label: 'API keys', singular: 'API key', main: true, title: /^\s*(🔑|api key\s+[—–-]\s)/iu },
};

/** Tag names that don't follow from the template's name. */
const TAG_FOR = new Map([['1:1', 'one-on-one']]);

export function categoryForTemplate(t: { name: string }): Category | null {
  const key = t.name.trim().toLowerCase();
  if (key === 'blank note') return null;
  if (isTodoTemplate(t)) return { tag: TODO_TAG, label: 'To-do', singular: 'To-do' };
  if (Object.hasOwn(MAIN, key)) return MAIN[key];
  const tag = TAG_FOR.get(key) ?? key.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 60);
  // Tags need a letter, or they can't be written as #tags.
  if (!/\p{L}/u.test(tag)) return null;
  return { tag, label: t.name.trim(), singular: t.name.trim() };
}

/** Every category except To-do (which has its own sidebar entry): main ones first, then by name. */
export function listCategories(templates: readonly { name: string }[]): Category[] {
  const out = new Map(Object.values(MAIN).map((c) => [c.tag, c]));
  const rest = templates.map(categoryForTemplate).filter((c): c is Category => !!c && c.tag !== TODO_TAG);
  for (const c of rest.sort((a, b) => a.label.localeCompare(b.label))) if (!out.has(c.tag)) out.set(c.tag, c);
  return [...out.values()];
}

/**
 * The notebook a new note is saved in: the one being shown, else the one opened
 * last, else a shared (synced) one. Undefined: no notebook.
 */
export function pickOpenNotebook(
  notebookIds: readonly string[],
  shown: string | null,
  lastOpened: string | null,
  shared: readonly string[],
): string | undefined {
  return [shown, lastOpened, ...shared].find((id): id is string => !!id && notebookIds.includes(id));
}
