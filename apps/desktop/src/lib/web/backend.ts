// The web version's backend: answers the same commands as the desktop app's
// Rust code (src-tauri/src/commands.rs), with notes stored in this browser.
import { htmlToText, textToHtml } from '../html';
import {
  parseEnex, safeFilename, sanitizeHtml, toEnex, toHtmlFile, toMarkdownFile, toTextFile, htmlToMarkdown, type ExportNote,
} from './convert';
import { deriveKey, fromBase64, randomBytes, seal, toBase64, unseal, type Sealed } from './crypto';
import { STORES, transact, type StoreName, type Tx } from './db';
import { compile, type SearchNote, type SearchScope } from './search';
import { builtinTemplates, renderTemplate, templateVariables } from './templates';

/* eslint-disable @typescript-eslint/no-explicit-any -- command arguments mirror the untyped IPC surface */
type Args = Record<string, any>;

interface NoteRow {
  id: string; notebook_id: string | null; title: string; body_text: string; created: string; updated: string;
  pinned: boolean; encrypted: boolean; deleted_at: string | null;
}
/** A note's text: HTML, or sealed when the note is encrypted. */
interface BodyRow { id: string; html?: string; sealed?: Sealed }
interface Named { id: string; name: string; updated: string; deleted_at: string | null }
interface AttachmentRow { id: string; note_id: string; hash: string; mime: string; size: number; filename: string; ocr_status: string; created: string }
interface VersionRow { id: string; note_id: string; html: string; created: string; author: string | null }
/** `verify` is a known text sealed with the key, to tell a wrong passphrase. */
interface LockRow { key: 'lock'; salt: Uint8Array<ArrayBuffer>; verify: Sealed }
interface PrefsRow { key: 'prefs'; app_lock: boolean; auto_lock_secs: number }

const VERIFY_TEXT = 'nexajot-library';
const KEEP_VERSIONS = 50;
const now = () => new Date().toISOString();
const uid = () => crypto.randomUUID();
const read = <T>(fn: (t: Tx) => Promise<T>) => transact('readonly', fn);
const write = <T>(fn: (t: Tx) => Promise<T>) => transact('readwrite', fn);

// ── Other tabs ──
const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('nexajot');
/** Tell NexaJot in other tabs that notes changed. */
const announce = (...ids: string[]) => channel?.postMessage(ids);
/** Called with the changed notes when another tab saved something. */
export function onOtherTab(fn: (noteIds: string[]) => void) {
  channel?.addEventListener('message', (e: MessageEvent<string[]>) => fn(e.data));
}

// ── Lock: the key only lives in this tab's memory ──
let key: CryptoKey | null = null;
let lastActivity = Date.now();
const DEFAULT_PREFS: PrefsRow = { key: 'prefs', app_lock: false, auto_lock_secs: 0 };
const getPrefs = async (t: Tx) => (await t.get<PrefsRow>('meta', 'prefs')) ?? DEFAULT_PREFS;

const lockStatus = () =>
  read(async (t) => {
    const [lock, prefs] = [await t.get<LockRow>('meta', 'lock'), await getPrefs(t)];
    const app_lock = !!lock && prefs.app_lock;
    return { locked: app_lock && !key, auto_lock_secs: prefs.auto_lock_secs, has_passphrase: !!lock, unlocked: !!key, app_lock };
  });

/** The key for `passphrase`; throws 'Wrong passphrase' when it isn't the library's. */
async function openKey(passphrase: string, lock: LockRow): Promise<CryptoKey> {
  const k = await deriveKey(passphrase, lock.salt);
  if ((await unseal(k, lock.verify)) !== VERIFY_TEXT) throw new Error('Wrong passphrase');
  return k;
}

// ── Notes ──
const getNote = async (t: Tx, id: string) => {
  const n = await t.get<NoteRow>('notes', id);
  if (!n) throw new Error('note not found');
  return n;
};
const getHtml = async (t: Tx, n: NoteRow) => (await t.get<BodyRow>('bodies', n.id))?.html ?? '';
const patchNote = (id: string, patch: Partial<NoteRow>) =>
  write(async (t) => {
    const n = { ...(await getNote(t, id)), ...patch };
    t.put('notes', n);
    return n;
  }).then((n) => { announce(id); return n; });

async function purge(t: Tx, id: string) {
  for (const s of ['versions', 'comments', 'attachments'] as const) {
    for (const row of await t.ofNote(s, id)) {
      t.del(s, row.id);
      if (s === 'attachments') t.del('blobs', row.id);
    }
  }
  for (const s of ['notes', 'bodies', 'noteTags'] as const) t.del(s, id);
}

function addNote(t: Tx, n: Partial<NoteRow> & { title: string }, html: string): NoteRow {
  const at = now();
  const row: NoteRow = { id: uid(), notebook_id: null, body_text: '', created: at, updated: at, pinned: false, encrypted: false, deleted_at: null, ...n };
  t.put('notes', row);
  t.put('bodies', { id: row.id, html } satisfies BodyRow);
  return row;
}

function addFile(t: Tx, noteId: string, filename: string, mime: string, data: Uint8Array, hash: string): AttachmentRow {
  const row: AttachmentRow = { id: uid(), note_id: noteId, hash, mime, size: data.length, filename, ocr_status: 'skipped', created: now() };
  t.put('attachments', row);
  t.put('blobs', { id: row.id, data });
  return row;
}

async function fileHash(data: Uint8Array<ArrayBuffer>) {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', data))].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// ── Search ──
async function search(query: string, scope: SearchScope = {}) {
  const matches = compile(query, scope);
  if (!matches) return [];
  return read(async (t) => {
    const [notes, notebooks, tags, pairs, files, tasks] = [
      await t.all<NoteRow>('notes'), await t.all<Named>('notebooks'), await t.all<Named>('tags'),
      await t.all<{ note_id: string; tag_ids: string[] }>('noteTags'), await t.all<AttachmentRow>('attachments'), await t.all('tasks'),
    ];
    const nbName = new Map(notebooks.map((n) => [n.id, n.name]));
    const tagById = new Map(tags.filter((x) => !x.deleted_at).map((x) => [x.id, x]));
    const tagsOf = new Map(pairs.map((p) => [p.note_id, p.tag_ids.flatMap((id) => tagById.get(id) ?? [])]));
    const mimes = new Map<string, string[]>();
    for (const f of files) mimes.set(f.note_id, [...(mimes.get(f.note_id) ?? []), f.mime]);
    const withTask = new Set(tasks.filter((x) => !x.deleted_at).map((x) => x.note_id));
    return notes
      .filter((n) => !n.deleted_at && matches({
        id: n.id, title: n.title, text: n.body_text, notebookId: n.notebook_id, notebook: nbName.get(n.notebook_id ?? '') ?? '',
        tags: tagsOf.get(n.id) ?? [], created: n.created, updated: n.updated, mimes: mimes.get(n.id) ?? [], hasTask: withTask.has(n.id),
      } satisfies SearchNote))
      .sort((a, b) => b.updated.localeCompare(a.updated))
      .map((n) => ({ id: n.id, title: n.title, score: 1 }));
  });
}

// ── Files the user saves ──
/** Hand a file to the browser's downloads. Returns what to call it in a message. */
function download(name: string, mime: string, content: string | Uint8Array<ArrayBuffer>): string {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return `your downloads as ${name}`;
}

/** Browsers can't write a PDF directly, but every print dialog can save one. */
function printHtml(html: string): string {
  const frame = document.createElement('iframe');
  frame.style.cssText = 'position:fixed;width:0;height:0;border:0;visibility:hidden';
  frame.srcdoc = html;
  frame.onload = () => {
    const win = frame.contentWindow;
    if (!win) return;
    win.onafterprint = () => frame.remove();
    win.focus();
    win.print();
  };
  document.body.append(frame);
  return 'the print window. Choose "Save as PDF" there.';
}

async function exportable(t: Tx, n: NoteRow, withFiles: boolean): Promise<ExportNote> {
  const ids = (await t.get('noteTags', n.id))?.tag_ids ?? [];
  const tags: string[] = [];
  for (const id of ids) {
    const tag = await t.get<Named>('tags', id);
    if (tag && !tag.deleted_at) tags.push(tag.name);
  }
  const files: ExportNote['files'] = [];
  if (withFiles) {
    for (const f of await t.ofNote<AttachmentRow>('attachments', n.id)) files.push({ filename: f.filename, mime: f.mime, data: (await t.get('blobs', f.id)).data });
  }
  return { title: n.title || 'Untitled', html: await getHtml(t, n), created: n.created, updated: n.updated, tags, files };
}

const today = () => renderTemplate('{{date}}', '');

// ── Backup file: every store, with binary data as base64 ──
const BACKUP_FORMAT = 'nexajot-web-backup';
const packBinary = (_: string, v: unknown) => (v instanceof Uint8Array ? { $b64: toBase64(v) } : v);
const unpackBinary = (_: string, v: any) => (v && typeof v === 'object' && typeof v.$b64 === 'string' ? fromBase64(v.$b64) : v);

async function saveBackup(): Promise<string> {
  const stores = await read(async (t) => {
    const out: Partial<Record<StoreName, any[]>> = {};
    for (const s of Object.keys(STORES) as StoreName[]) out[s] = await t.all(s);
    return out;
  });
  return download(`NexaJot backup ${today()}.json`, 'application/json', JSON.stringify({ format: BACKUP_FORMAT, version: 1, saved: now(), stores }, packBinary));
}

/** Replace everything in this browser with a backup file. Returns the number of notes. */
async function restoreBackup(text: string): Promise<number> {
  let file: any;
  try { file = JSON.parse(text, unpackBinary); } catch { /* reported below */ }
  if (file?.format !== BACKUP_FORMAT || file.version !== 1 || !Array.isArray(file.stores?.notes)) {
    throw new Error('This is not a backup file from the NexaJot web version');
  }
  for (const s of Object.keys(STORES) as StoreName[]) {
    if ((file.stores[s] ?? []).some((row: any) => typeof row?.[STORES[s]] !== 'string')) throw new Error('This backup file is damaged');
  }
  for (const b of file.stores.bodies ?? []) if (b.html !== undefined) b.html = sanitizeHtml(String(b.html));
  for (const v of file.stores.versions ?? []) v.html = sanitizeHtml(String(v.html));
  await write(async (t) => {
    for (const s of Object.keys(STORES) as StoreName[]) {
      t.clear(s);
      for (const row of file.stores[s] ?? []) t.put(s, row);
    }
  });
  key = null; // the backup may have another passphrase
  announce();
  return file.stores.notes.length;
}

// ── Commands ──
const live = <T extends { deleted_at?: string | null }>(rows: T[]) => rows.filter((r) => !r.deleted_at);
const rename = (store: 'notebooks' | 'tags', a: Args) =>
  write(async (t) => {
    const row = await t.get(store, a.id);
    if (!row) throw new Error('not found');
    const next = { ...row, name: a.name, updated: now() };
    t.put(store, next);
    return next;
  }).then((r) => { announce(); return r; });
const named = (store: 'notebooks' | 'tags', row: object) => {
  const r = { id: uid(), updated: now(), deleted_at: null, ...row };
  return write(async (t) => { t.put(store, r); return r; }).then((x) => { announce(); return x; });
};

const COMMANDS: Record<string, (a: Args) => Promise<unknown>> = {
  // notebooks and tags
  list_notebooks: async () => live(await read((t) => t.all<Named>('notebooks'))),
  create_notebook: (a) => named('notebooks', { name: a.name, stack: a.stack ?? null, color: a.color ?? null }),
  update_notebook: (a) => rename('notebooks', a),
  delete_notebook: async (a) => { await write(async (t) => t.del('notebooks', a.id)); announce(); },
  list_tags: async () => live(await read((t) => t.all<Named>('tags'))),
  create_tag: (a) => named('tags', { name: a.name, parent_id: a.parentId ?? null, color: a.color ?? null }),
  update_tag: (a) => rename('tags', a),
  delete_tag: async (a) => { await write(async (t) => t.del('tags', a.id)); announce(); },
  list_note_tag_pairs: async () =>
    (await read((t) => t.all<{ note_id: string; tag_ids: string[] }>('noteTags'))).flatMap((p) => p.tag_ids.map((tag_id) => ({ note_id: p.note_id, tag_id }))),
  set_note_tags: async (a) => {
    await write(async (t) => { await getNote(t, a.noteId); t.put('noteTags', { note_id: a.noteId, tag_ids: [...new Set(a.tagIds)] }); });
    announce(a.noteId);
  },

  // notes
  list_notes: async () => live(await read((t) => t.all<NoteRow>('notes'))).sort((a, b) => b.updated.localeCompare(a.updated)),
  list_trashed_notes: async () => (await read((t) => t.all<NoteRow>('notes'))).filter((n) => n.deleted_at),
  get_note_content: (a) => read(async (t) => {
    const n = await getNote(t, a.id);
    return { id: n.id, html: n.encrypted ? '' : await getHtml(t, n), encrypted: n.encrypted };
  }),
  create_note: async (a) => {
    const html = sanitizeHtml(a.bodyHtml || textToHtml(a.body ?? ''));
    const n = await write(async (t) => addNote(t, { title: a.title, notebook_id: a.notebookId ?? null, body_text: a.body || htmlToText(html) }, html));
    // Ask the browser not to clear the notes when disk space runs low.
    void navigator.storage?.persist?.().catch(() => {});
    announce(n.id);
    return n;
  },
  update_note: async (a) => {
    const html = a.bodyHtml == null ? null : sanitizeHtml(a.bodyHtml);
    const n = await write(async (t) => {
      const cur = await getNote(t, a.id);
      if (cur.encrypted && html !== null) throw new Error('note is encrypted; decrypt it before editing');
      const next: NoteRow = { ...cur, title: a.title, notebook_id: a.notebookId ?? null, pinned: a.pinned ?? cur.pinned, updated: now() };
      if (!cur.encrypted) next.body_text = a.body;
      t.put('notes', next);
      if (html !== null) t.put('bodies', { id: cur.id, html } satisfies BodyRow);
      return next;
    });
    announce(n.id);
    return n;
  },
  move_note: (a) => patchNote(a.id, { notebook_id: a.notebookId ?? null, updated: now() }),
  soft_delete_note: async (a) => { await patchNote(a.id, { deleted_at: now() }); },
  restore_note: (a) => write(async (t) => {
    const n = await getNote(t, a.id);
    // Its notebook may be gone by now.
    const nb = n.notebook_id && (await t.get('notebooks', n.notebook_id));
    t.put('notes', { ...n, notebook_id: nb ? n.notebook_id : null, deleted_at: null });
  }).then(() => announce(a.id)),
  purge_note: async (a) => { await write((t) => purge(t, a.id)); announce(a.id); },
  empty_trash: async () => {
    const ids = await write(async (t) => {
      const gone = (await t.all<NoteRow>('notes')).filter((n) => n.deleted_at).map((n) => n.id);
      for (const id of gone) await purge(t, id);
      return gone;
    });
    announce(...ids);
    return ids.length;
  },

  // search
  search_notes: (a) => search(a.query),
  search_with_filters: async (a) => {
    const f = a.filters ?? {};
    const hits = await search(f.text ?? '', { notebookId: f.notebook_id, tagIds: f.tag_ids });
    return { hits, query: f.text ?? '', total: hits.length };
  },
  list_saved_searches: () => read((t) => t.all('saved')),
  create_saved_search: (a) => write(async (t) => { const s = { id: uid(), name: a.name, query: a.query, updated: now() }; t.put('saved', s); return s; }),
  delete_saved_search: (a) => write(async (t) => t.del('saved', a.id)),

  // tasks
  list_tasks: async () => live(await read((t) => t.all('tasks'))),
  create_task: (a) => write(async (t) => {
    const task = {
      id: uid(), note_id: a.noteId ?? null, title: a.title, done: false, due_at: a.dueAt ?? null, remind_at: null,
      repeat_rule: a.repeatRule ?? null, priority: a.priority ?? 'normal', assignee: null, created: now(), updated: now(),
    };
    t.put('tasks', task);
    return task;
  }),
  toggle_task: (a) => write(async (t) => { const task = await t.get('tasks', a.id); if (task) t.put('tasks', { ...task, done: a.done, updated: now() }); }),
  delete_task: (a) => write(async (t) => t.del('tasks', a.id)),

  // templates
  list_templates: async () => {
    const own = await read((t) => t.all<{ name: string }>('templates'));
    const builtin = builtinTemplates.map((b) => ({ id: `builtin:${b.name}`, ...b, variables: templateVariables(b.body), builtin: true, updated: '' }));
    const byName = (x: { name: string }, y: { name: string }) => x.name.localeCompare(y.name);
    return [...builtin.sort(byName), ...own.sort(byName)];
  },
  render_template: async (a) => renderTemplate(a.body ?? '', a.title ?? ''),
  save_note_as_template: async (a) => {
    const html = await read(async (t) => {
      const n = await getNote(t, a.noteId);
      if (n.encrypted) throw new Error('Decrypt the note before saving it as a template');
      return getHtml(t, n);
    });
    const body = `# {{title}}\n\n${htmlToMarkdown(html)}`;
    const tpl = { id: uid(), name: a.name, body, variables: templateVariables(body), builtin: false, updated: now() };
    await write(async (t) => t.put('templates', tpl));
    return tpl;
  },
  delete_template: (a) => write(async (t) => t.del('templates', a.id)),

  // versions
  snapshot_note: (a) => write(async (t) => {
    const n = await getNote(t, a.noteId);
    if (n.encrypted) throw new Error('Encrypted notes do not keep version history');
    const v: VersionRow = { id: uid(), note_id: n.id, html: await getHtml(t, n), created: now(), author: a.author ?? null };
    t.put('versions', v);
    const old = (await t.ofNote<VersionRow>('versions', n.id)).sort((x, y) => y.created.localeCompare(x.created)).slice(KEEP_VERSIONS);
    for (const o of old) t.del('versions', o.id);
  }),
  list_note_versions: async (a) =>
    (await read((t) => t.ofNote<VersionRow>('versions', a.noteId)))
      .sort((x, y) => y.created.localeCompare(x.created))
      .map(({ html, ...v }) => ({ ...v, snapshot_len: html.length })),
  restore_note_version: async (a) => {
    const id = await write(async (t) => {
      const v = await t.get<VersionRow>('versions', a.versionId);
      if (!v) throw new Error('version not found');
      const n = await getNote(t, v.note_id);
      t.put('versions', { id: uid(), note_id: n.id, html: await getHtml(t, n), created: now(), author: 'pre-restore' } satisfies VersionRow);
      t.put('notes', { ...n, body_text: htmlToText(v.html), updated: now() });
      t.put('bodies', { id: n.id, html: v.html } satisfies BodyRow);
      return n.id;
    });
    announce(id);
  },

  // import, export, backup
  import_enex_cmd: async (a) => {
    const { notes, warnings } = parseEnex(a.xml);
    const hashes = new Map<Uint8Array, string>();
    for (const f of notes.flatMap((n) => n.files)) hashes.set(f.data, await fileHash(f.data as Uint8Array<ArrayBuffer>));
    const nbName = String(a.notebookName ?? '').trim();
    const counts = await write(async (t) => {
      let notebook: Named | undefined;
      if (nbName) {
        notebook = live(await t.all<Named>('notebooks')).find((n) => n.name.toLowerCase() === nbName.toLowerCase());
        if (!notebook) {
          notebook = { id: uid(), name: nbName, updated: now(), deleted_at: null };
          t.put('notebooks', notebook);
        }
      }
      const tags = new Map(live(await t.all<Named>('tags')).map((x) => [x.name.toLowerCase(), x.id]));
      let newTags = 0;
      for (const n of notes) {
        const row = addNote(t, { title: n.title, notebook_id: notebook?.id ?? null, body_text: htmlToText(n.html), created: n.created, updated: n.updated }, n.html);
        const ids = n.tags.map((name) => {
          let id = tags.get(name.toLowerCase());
          if (!id) {
            id = uid();
            tags.set(name.toLowerCase(), id);
            t.put('tags', { id, name, parent_id: null, color: null, updated: now(), deleted_at: null });
            newTags++;
          }
          return id;
        });
        if (ids.length) t.put('noteTags', { note_id: row.id, tag_ids: [...new Set(ids)] });
        for (const f of n.files) addFile(t, row.id, f.filename, f.mime, f.data, hashes.get(f.data)!);
      }
      return { notes: notes.length, tags: newTags, attachments: hashes.size };
    });
    announce();
    return { ...counts, warnings };
  },
  export_note_cmd: async (a) => {
    const n = await read(async (t) => {
      const row = await getNote(t, a.noteId);
      if (row.encrypted) throw new Error('Decrypt the note before exporting it');
      return exportable(t, row, a.format === 'enex');
    });
    const name = safeFilename(n.title);
    switch (a.format) {
      case 'md': return download(`${name}.md`, 'text/markdown', toMarkdownFile(n));
      case 'html': return download(`${name}.html`, 'text/html', toHtmlFile(n));
      case 'txt': return download(`${name}.txt`, 'text/plain', toTextFile(n));
      case 'enex': return download(`${name}.enex`, 'application/xml', toEnex([n]));
      case 'pdf': return printHtml(toHtmlFile(n));
      default: throw new Error(`Unknown format ${a.format}`);
    }
  },
  export_library_cmd: async (a) => {
    if (a.format === 'json') return saveBackup();
    const { notes, locked } = await read(async (t) => {
      const rows = live(await t.all<NoteRow>('notes'));
      const out: ExportNote[] = [];
      for (const n of rows) if (!n.encrypted) out.push(await exportable(t, n, true));
      return { notes: out, locked: rows.length - out.length };
    });
    const where = download(`NexaJot notes ${today()}.enex`, 'application/xml', toEnex(notes));
    return locked ? `${where}. ${locked} encrypted note${locked === 1 ? ' was' : 's were'} left out: decrypt first to include ${locked === 1 ? 'it' : 'them'}.` : where;
  },
  restore_web_backup: (a) => restoreBackup(a.text),
  save_contact_vcard: async (a) => download(`${safeFilename(a.name || 'Contact')}.vcf`, 'text/vcard', a.vcard),

  // lock and encryption
  is_locked: lockStatus,
  touch_activity: async () => { lastActivity = Date.now(); },
  check_auto_lock: async () => {
    const { auto_lock_secs } = await read(getPrefs);
    if (key && auto_lock_secs > 0 && Date.now() - lastActivity > auto_lock_secs * 1000) key = null;
    return lockStatus();
  },
  lock_library: () => { key = null; return lockStatus(); },
  unlock_library: async (a) => {
    const passphrase = String(a.passphrase);
    const lock = await read((t) => t.get<LockRow>('meta', 'lock'));
    if (lock) key = await openKey(passphrase, lock);
    else {
      if ([...passphrase].length < 6) throw new Error('Choose a passphrase of at least 6 characters');
      const salt = randomBytes(16);
      const k = await deriveKey(passphrase, salt);
      const row: LockRow = { key: 'lock', salt, verify: await seal(k, VERIFY_TEXT) };
      await write(async (t) => {
        if (await t.get('meta', 'lock')) throw new Error('A passphrase was just set in another tab. Enter that one.');
        t.put('meta', row);
      });
      key = k;
    }
    lastActivity = Date.now();
    return lockStatus();
  },
  set_app_lock: async (a) => {
    await write(async (t) => {
      if (a.enabled && !(await t.get('meta', 'lock'))) throw new Error('Set a library passphrase first');
      t.put('meta', { ...(await getPrefs(t)), app_lock: !!a.enabled });
    });
    return lockStatus();
  },
  set_auto_lock: (a) => write(async (t) => t.put('meta', { ...(await getPrefs(t)), auto_lock_secs: a.secs })),
  encrypt_note_cmd: async (a) => {
    const k = key;
    if (!k) throw new Error('library locked');
    const before = await read(async (t) => {
      const n = await getNote(t, a.noteId);
      return n.encrypted ? null : { html: await getHtml(t, n) };
    });
    if (!before) return;
    const sealed = await seal(k, before.html);
    await write(async (t) => {
      const n = await getNote(t, a.noteId);
      if (n.encrypted || (await getHtml(t, n)) !== before.html) throw new Error('The note just changed in another tab. Try again.');
      t.put('notes', { ...n, encrypted: true, body_text: '', updated: now() });
      t.put('bodies', { id: n.id, sealed } satisfies BodyRow);
      // Older plain copies would defeat the encryption.
      for (const v of await t.ofNote<VersionRow>('versions', n.id)) t.del('versions', v.id);
    });
    announce(a.noteId);
  },
  decrypt_note_cmd: async (a) => {
    const { lock, sealed } = await read(async (t) => ({
      lock: await t.get<LockRow>('meta', 'lock'), sealed: (await t.get<BodyRow>('bodies', a.noteId))?.sealed,
    }));
    if (!lock || !sealed) throw new Error('This note is not encrypted');
    const k = await openKey(String(a.passphrase), lock);
    const html = await unseal(k, sealed);
    if (html === null) throw new Error('This note was encrypted with a different passphrase');
    await write(async (t) => {
      t.put('notes', { ...(await getNote(t, a.noteId)), encrypted: false, body_text: htmlToText(html), updated: now() });
      t.put('bodies', { id: a.noteId, html } satisfies BodyRow);
    });
    key = k;
    lastActivity = Date.now();
    announce(a.noteId);
  },

  // attachments
  list_attachments: (a) => read((t) => t.ofNote('attachments', a.noteId)),
  add_attachment: async (a) => {
    const data = new Uint8Array(a.bytes);
    const hash = await fileHash(data);
    const row = await write(async (t) => { await getNote(t, a.noteId); return addFile(t, a.noteId, a.filename, a.mime, data, hash); });
    announce(a.noteId);
    return row;
  },
  save_attachment: async (a) => {
    const f = await read(async (t) => ({ row: await t.get<AttachmentRow>('attachments', a.id), data: (await t.get('blobs', a.id))?.data }));
    if (!f.row || !f.data) throw new Error('attachment not found');
    return download(f.row.filename, 'application/octet-stream', f.data);
  },

  // comments
  list_comments_cmd: async (a) => (await read((t) => t.ofNote('comments', a.noteId))).sort((x, y) => x.created.localeCompare(y.created)),
  add_comment_cmd: (a) => write(async (t) => {
    const c = { id: uid(), note_id: a.noteId, parent_id: null, author: a.author, body: a.body, resolved: false, created: now() };
    t.put('comments', c);
    return c;
  }),
  resolve_comment_cmd: (a) => write(async (t) => { const c = await t.get('comments', a.commentId); if (c) t.put('comments', { ...c, resolved: a.resolved }); }),

  // Nobody else can be here: nothing is shared from the web version.
  shared_with_me_cmd: async () => [],
  get_presence_cmd: async () => [],
  set_presence_cmd: async () => null,
  cloud_backup_status: async () => ({ newer_from: null, this_device: 'Browser' }),
};

export async function webInvoke(cmd: string, args: Args): Promise<unknown> {
  const run = COMMANDS[cmd];
  if (!run) throw new Error('This needs the NexaJot app for Mac or Windows');
  return run(args);
}
