import { For, Show, createMemo, createSignal } from 'solid-js';
import type { App, View } from '../stores/app';
import { asset, isTauri } from '../lib/api';
import {
  IconBook, IconBulb, IconChevron, IconCloud, IconContact, IconEdit, IconHome, IconKey, IconListCheck, IconMoon, IconNote, IconPlus, IconProcess, IconSearch,
  IconStar, IconSun, IconTag, IconTasks, IconTrash, IconX,
} from '../components/Icons';

const CATEGORY_ICONS: Record<string, typeof IconNote> = { contact: IconContact, idea: IconBulb, process: IconProcess, 'api-key': IconKey };

export function Sidebar(props: { app: App }) {
  const app = props.app;
  const [tagFilter, setTagFilter] = createSignal('');
  const [nbOpen, setNbOpen] = createSignal(true);
  const [tagOpen, setTagOpen] = createSignal(true);
  const [ssOpen, setSsOpen] = createSignal(true);

  const f = () => app.filter();
  const newLabel = () => ({ todo: 'New To-do', tasks: 'New task', category: `New ${app.currentCategory()?.singular ?? 'note'}`, notes: 'New note' })[app.creationContext()];
  const newTitle = () =>
    ({ todo: 'New To-do list from the To-do template', tasks: 'Add a task', category: `${newLabel()} from its template`, notes: 'New note' })[app.creationContext()] +
    (isTauri() ? ' (Ctrl+N)' : ''); // browsers open a new window instead
  const openNotebook = () => app.notebooks().find((n) => n.id === app.openNotebookId());
  const inNotes = () => app.view() === 'notes';
  const navActive = (v: View) => app.view() === v;
  const pinnedCount = createMemo(() => app.notes().filter((n) => n.pinned).length);
  const shownTags = createMemo(() => {
    const q = tagFilter().trim().toLowerCase();
    return app.tags().filter((t) => !q || t.name.toLowerCase().includes(q));
  });

  async function newNotebook() {
    const name = await app.promptText('New notebook', { placeholder: 'Notebook name', message: app.notebookPlace, confirmLabel: 'Create' });
    if (!name) return;
    const nb = await app.createNotebook(name);
    app.openFilter({ kind: 'notebook', id: nb.id });
  }
  async function newTag() {
    const name = await app.promptText('New tag', { placeholder: 'Tag name', confirmLabel: 'Create' });
    if (name) await app.createTag(name.replace(/^#/, ''));
  }

  return (
    <aside class="sidebar" aria-label="Navigation">
      <div class="flex items-center" style={{ gap: '10px', padding: '14px 16px 10px' }}>
        <img src={asset('jotly-logo.png')} alt="" width="28" height="28" style={{ 'border-radius': '7px', cursor: 'pointer' }} title="About NexaJot" onClick={() => app.openAbout()} />
        <span style={{ 'font-weight': 700, 'font-size': '17px', 'letter-spacing': '-0.01em', flex: '1' }}>NexaJot</span>
        <button
          class="icon-btn"
          title={app.theme() === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          aria-label="Toggle theme"
          onClick={() => app.setTheme(app.theme() === 'dark' ? 'light' : 'dark')}
        >
          <Show when={app.theme() === 'dark'} fallback={<IconMoon />}>
            <IconSun />
          </Show>
        </button>
      </div>
      <div class="new-note-row" style={{ padding: '0 12px 8px' }}>
        <button class="btn btn-primary new-note-btn" title={newTitle()} onClick={() => void app.newInContext()}>
          <IconPlus /> {newLabel()}
        </button>
        <Show when={app.creationContext() !== 'tasks'}>
          <button
            class="btn new-note-tpl"
            title={app.creationContext() === 'todo' ? 'New To-do list from a To-do template (Ctrl+Shift+N)' : 'New note from a template (Ctrl+Shift+N)'}
            aria-label={app.creationContext() === 'todo' ? 'New To-do from template' : 'New note from template'}
            onClick={() => app.openTemplatePicker()}
          >
            <IconNote size={16} /> Templates
          </button>
        </Show>
      </div>
      <Show when={app.creationContext() !== 'tasks' && openNotebook()}>
        {(nb) => (
          <button class="saves-in" title={`New notes are saved in "${nb().name}". Open another notebook to change this.`} onClick={() => app.openFilter({ kind: 'notebook', id: nb().id })}>
            New notes go to
            <Show when={app.sharedInfo(nb().id)} fallback={<IconBook size={13} />}><IconCloud size={13} /></Show>
            <span class="name">{nb().name}</span>
          </button>
        )}
      </Show>

      <nav class="sidebar-scroll">
        <button class="nav-item" classList={{ active: navActive('home') }} onClick={() => app.setView('home')}>
          <IconHome /> <span class="label">Home</span>
        </button>
        <button class="nav-item" classList={{ active: inNotes() && f().kind === 'all' }} onClick={() => app.openFilter({ kind: 'all' })}>
          <IconNote /> <span class="label">Notes</span> <span class="count">{app.notes().length}</span>
        </button>
        <button class="nav-item" classList={{ active: inNotes() && f().kind === 'pinned' }} onClick={() => app.openFilter({ kind: 'pinned' })}>
          <IconStar /> <span class="label">Shortcuts</span> <span class="count">{pinnedCount()}</span>
        </button>
        <div
          class="nav-item"
          classList={{ active: inNotes() && f().kind === 'todo' }}
          role="button"
          tabindex="0"
          title="All your To-do lists in one place"
          onClick={() => app.openFilter({ kind: 'todo' })}
          onKeyDown={(e) => e.key === 'Enter' && app.openFilter({ kind: 'todo' })}
        >
          <IconListCheck /> <span class="label">To-do</span>
          <span class="count">{app.todoCount()}</span>
          <span class="row-actions">
            <button
              class="icon-btn"
              style={{ width: '22px', height: '22px' }}
              title="New To-do list"
              aria-label="New To-do list"
              onClick={(e) => {
                e.stopPropagation();
                app.createTodoNote().catch((err) => app.fail('Could not create To-do list', err));
              }}
            >
              <IconPlus size={13} />
            </button>
          </span>
        </div>
        <button class="nav-item" classList={{ active: navActive('tasks') }} onClick={() => app.setView('tasks')}>
          <IconTasks /> <span class="label">Tasks</span>
        </button>
        <For each={app.shownCategories()}>
          {(c) => {
            const Icon = CATEGORY_ICONS[c.tag] ?? IconNote;
            const open = () => app.openFilter({ kind: 'category', tag: c.tag });
            return (
              <div
                class="nav-item"
                classList={{ active: inNotes() && f().kind === 'category' && (f() as { tag: string }).tag === c.tag }}
                role="button"
                tabindex="0"
                title={`All your ${c.label} notes, from every notebook`}
                onClick={open}
                onKeyDown={(e) => e.key === 'Enter' && e.target === e.currentTarget && open()}
              >
                <Icon /> <span class="label">{c.label}</span>
                <span class="count">{app.countForCategory(c.tag)}</span>
                <span class="row-actions">
                  <button
                    class="icon-btn"
                    style={{ width: '22px', height: '22px' }}
                    title={`New ${c.singular}`}
                    aria-label={`New ${c.singular}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      app.createInCategory(c.tag).catch((err) => app.fail('Could not create note', err));
                    }}
                  >
                    <IconPlus size={13} />
                  </button>
                </span>
              </div>
            );
          }}
        </For>
        <button class="nav-item" classList={{ active: navActive('search') }} onClick={() => app.setView('search')}>
          <IconSearch /> <span class="label">Search</span> <kbd style={{ 'font-size': '10px' }}>Ctrl K</kbd>
        </button>

        {/* Notebooks */}
        <div class="nav-section">
          <div class="nav-heading">
            <button style={{ gap: '4px', 'font-weight': 700 }} aria-expanded={nbOpen()} onClick={() => setNbOpen(!nbOpen())}>
              <span style={{ transform: nbOpen() ? 'none' : 'rotate(-90deg)', display: 'inline-flex' }}><IconChevron size={12} /></span>
              NOTEBOOKS
            </button>
            <Show when={isTauri()}>
              <button title="Open a notebook shared from another computer" aria-label="Open shared notebook" onClick={() => app.setSharedDialog({ mode: 'open' })}>
                <IconCloud size={14} />
              </button>
            </Show>
            <button title="New notebook" aria-label="New notebook" onClick={newNotebook}>
              <IconPlus size={14} />
            </button>
          </div>
          <Show when={nbOpen() || !!app.noteDrag() || !!app.fileDrag()}>
            <For each={app.notebooks()} fallback={<div class="text-caption text-fg-muted" style={{ padding: '4px 8px' }}>No notebooks yet.</div>}>
              {(nb) => (
                <div
                  class="nav-item"
                  classList={{
                    active: inNotes() && f().kind === 'notebook' && (f() as { id: string }).id === nb.id,
                    'drop-target': (app.noteDrag() ?? app.fileDrag())?.over === nb.id,
                  }}
                  data-drop-notebook={nb.id}
                  role="button"
                  tabindex="0"
                  onClick={() => app.openFilter({ kind: 'notebook', id: nb.id })}
                  onKeyDown={(e) => e.key === 'Enter' && app.openFilter({ kind: 'notebook', id: nb.id })}
                >
                  <Show when={app.sharedInfo(nb.id)} fallback={<IconBook />}>
                    {(sh) => (
                      <span class="nb-shared" classList={{ 'sync-error': !!sh().last_error }} title={sh().last_error ? `Sync problem: ${sh().last_error}` : `Shared between computers through ${sh().folder}`}>
                        <IconCloud />
                      </span>
                    )}
                  </Show>
                  <span class="label">{nb.name}</span>
                  <span class="count">{app.countForNotebook(nb.id)}</span>
                  <span class="row-actions">
                    <Show when={isTauri()}>
                      <button
                        class="icon-btn"
                        style={{ width: '22px', height: '22px' }}
                        title={app.sharedInfo(nb.id) ? 'Shared notebook: status' : 'Share between computers (OneDrive, iCloud, Google Drive, Dropbox)'}
                        aria-label={`Share ${nb.name} between computers`}
                        onClick={(e) => {
                          e.stopPropagation();
                          app.setSharedDialog({ mode: 'share', notebookId: nb.id });
                        }}
                      >
                        <IconCloud size={13} />
                      </button>
                    </Show>
                    <button
                      class="icon-btn"
                      style={{ width: '22px', height: '22px' }}
                      title="Rename notebook"
                      aria-label={`Rename ${nb.name}`}
                      onClick={async (e) => {
                        e.stopPropagation();
                        const name = await app.promptText('Rename notebook', { value: nb.name, confirmLabel: 'Rename' });
                        if (name && name !== nb.name) await app.renameNotebook(nb.id, name);
                      }}
                    >
                      <IconEdit size={13} />
                    </button>
                    <button
                      class="icon-btn"
                      style={{ width: '22px', height: '22px' }}
                      title="Delete notebook"
                      aria-label={`Delete ${nb.name}`}
                      onClick={async (e) => {
                        e.stopPropagation();
                        const c = app.countForNotebook(nb.id);
                        const ok = await app.confirmAction(`Delete "${nb.name}"?`, {
                          message:
                            (c ? `Its ${c} note${c === 1 ? '' : 's'} will be moved to the trash.` : 'This notebook is empty.') +
                            (app.sharedInfo(nb.id) ? ' It stops syncing on this computer only: your other computers keep the shared notebook.' : ''),
                          confirmLabel: 'Delete notebook',
                          danger: true,
                        });
                        if (ok) await app.deleteNotebook(nb.id);
                      }}
                    >
                      <IconTrash size={13} />
                    </button>
                  </span>
                </div>
              )}
            </For>
          </Show>
        </div>

        {/* Tags */}
        <div class="nav-section">
          <div class="nav-heading">
            <button style={{ gap: '4px', 'font-weight': 700 }} aria-expanded={tagOpen()} onClick={() => setTagOpen(!tagOpen())}>
              <span style={{ transform: tagOpen() ? 'none' : 'rotate(-90deg)', display: 'inline-flex' }}><IconChevron size={12} /></span>
              TAGS
            </button>
            <button title="New tag" aria-label="New tag" onClick={newTag}>
              <IconPlus size={14} />
            </button>
          </div>
          <Show when={tagOpen()}>
            <Show when={app.tags().length > 6}>
              <input
                class="input input-sm"
                style={{ height: '26px', margin: '2px 0 4px' }}
                placeholder="Filter tags"
                aria-label="Filter tags"
                value={tagFilter()}
                onInput={(e) => setTagFilter(e.currentTarget.value)}
              />
            </Show>
            <For each={shownTags()} fallback={<div class="text-caption text-fg-muted" style={{ padding: '4px 8px' }}>No tags yet.</div>}>
              {(t) => (
                <div
                  class="nav-item"
                  classList={{ active: inNotes() && f().kind === 'tag' && (f() as { id: string }).id === t.id }}
                  role="button"
                  tabindex="0"
                  onClick={() => app.openFilter({ kind: 'tag', id: t.id })}
                  onKeyDown={(e) => e.key === 'Enter' && app.openFilter({ kind: 'tag', id: t.id })}
                >
                  <IconTag /> <span class="label">{t.name}</span>
                  <span class="count">{app.countForTag(t.id)}</span>
                  <span class="row-actions">
                    <button
                      class="icon-btn"
                      style={{ width: '22px', height: '22px' }}
                      title="Rename tag"
                      aria-label={`Rename tag ${t.name}`}
                      onClick={async (e) => {
                        e.stopPropagation();
                        const name = await app.promptText('Rename tag', { value: t.name, confirmLabel: 'Rename' });
                        if (name && name !== t.name) await app.renameTag(t.id, name.replace(/^#/, ''));
                      }}
                    >
                      <IconEdit size={13} />
                    </button>
                    <button
                      class="icon-btn"
                      style={{ width: '22px', height: '22px' }}
                      title="Delete tag"
                      aria-label={`Delete tag ${t.name}`}
                      onClick={async (e) => {
                        e.stopPropagation();
                        const ok = await app.confirmAction(`Delete tag "${t.name}"?`, {
                          message: 'The tag is removed from all notes. The notes themselves are kept.',
                          confirmLabel: 'Delete tag',
                          danger: true,
                        });
                        if (ok) await app.deleteTag(t.id);
                      }}
                    >
                      <IconTrash size={13} />
                    </button>
                  </span>
                </div>
              )}
            </For>
          </Show>
        </div>

        {/* Saved searches */}
        <Show when={app.savedSearches().length > 0}>
          <div class="nav-section">
            <div class="nav-heading">
              <button style={{ gap: '4px', 'font-weight': 700 }} aria-expanded={ssOpen()} onClick={() => setSsOpen(!ssOpen())}>
                <span style={{ transform: ssOpen() ? 'none' : 'rotate(-90deg)', display: 'inline-flex' }}><IconChevron size={12} /></span>
                SAVED SEARCHES
              </button>
            </div>
            <Show when={ssOpen()}>
              <For each={app.savedSearches()}>
                {(s) => (
                  <div
                    class="nav-item"
                    classList={{ active: inNotes() && f().kind === 'search' && (f() as { query: string }).query === s.query }}
                    role="button"
                    tabindex="0"
                    title={s.query}
                    onClick={() => app.runSearch(s.query)}
                    onKeyDown={(e) => e.key === 'Enter' && app.runSearch(s.query)}
                  >
                    <IconSearch /> <span class="label">{s.name}</span>
                    <span class="row-actions">
                      <button
                        class="icon-btn"
                        style={{ width: '22px', height: '22px' }}
                        title="Delete saved search"
                        aria-label={`Delete saved search ${s.name}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          app.deleteSavedSearch(s.id);
                        }}
                      >
                        <IconX size={13} />
                      </button>
                    </span>
                  </div>
                )}
              </For>
            </Show>
          </div>
        </Show>

        <div class="nav-section">
          <button class="nav-item" classList={{ active: navActive('trash') }} onClick={() => app.setView('trash')}>
            <IconTrash /> <span class="label">Trash</span>
          </button>
        </div>
      </nav>
      <Show when={!isTauri()}>
        <div class="web-banner">Web version: notes are stored in this browser only. <button onClick={() => app.setView('settings')}>Back up</button></div>
      </Show>
    </aside>
  );
}
