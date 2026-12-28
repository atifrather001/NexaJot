import { createMemo, createSignal, onMount, Show, For } from 'solid-js';
import { useApp } from '../stores/app';
import { suggestTags } from '../lib/tagSearch';
import { IconTag } from './Icons';

interface Hit {
  id: string;
  title: string;
  score: number;
}

export function CommandPalette({ app }: { app: ReturnType<typeof useApp> }) {
  const [open, setOpen] = createSignal(false);
  const [query, setQuery] = createSignal('');
  const [hits, setHits] = createSignal<Hit[]>([]);
  let timer: ReturnType<typeof setTimeout> | undefined;

  onMount(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setOpen((o) => !o);
      } else if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  });

  function onChange(v: string) {
    setQuery(v);
    if (timer) clearTimeout(timer);
    if (!v.trim()) {
      setHits([]);
      return;
    }
    timer = setTimeout(async () => {
      const res = await app.searchWithFilters({ text: v });
      setHits(res.hits.slice(0, 12));
    }, 100);
  }

  const tagSuggestions = createMemo(() => suggestTags(query(), app.tags(), 6));
  function chooseTag(id: string) {
    setOpen(false);
    setQuery('');
    setHits([]);
    app.openFilter({ kind: 'tag', id });
  }

  function choose(id: string) {
    setOpen(false);
    setQuery('');
    setHits([]);
    app.openNote(id);
  }

  const commands = [
    { label: 'New note', run: () => void app.newInContext() },
    { label: 'New note from template', run: () => app.openTemplatePicker() },
    { label: 'Scan a business card', run: () => app.setBusinessCardOpen(true) },
    { label: 'Go to Home', run: () => app.setView('home') },
    { label: 'Go to all notes', run: () => app.openFilter({ kind: 'all' }) },
    { label: 'Go to Tasks', run: () => app.setView('tasks') },
    { label: 'Go to Trash', run: () => app.setView('trash') },
    { label: 'Open Settings', run: () => app.setView('settings') },
    { label: 'Toggle light/dark theme', run: () => app.setTheme(app.theme() === 'dark' ? 'light' : 'dark') },
  ];
  const matchingCommands = () => {
    const q = query().trim().toLowerCase();
    return q ? commands.filter((c) => c.label.toLowerCase().includes(q)) : commands;
  };
  function runCommand(c: { run: () => unknown }) {
    setOpen(false);
    setQuery('');
    setHits([]);
    c.run();
  }

  return (
    <Show when={open()}>
      <div class="modal-overlay" onClick={() => setOpen(false)}>
        <div class="glass-panel w-full max-w-lg p-6" style={{ margin: '20vh auto 0' }} onClick={(e) => e.stopPropagation()}>
          <input
            class="input mb-3"
            placeholder="Search notes, #tags, commands…"
            value={query()}
            onInput={(e) => onChange(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                const tag = tagSuggestions()[0];
                const h = hits()[0];
                if (tag) chooseTag(tag.id);
                else if (h) choose(h.id);
                else if (matchingCommands()[0]) runCommand(matchingCommands()[0]);
              }
            }}
            ref={(el) => setTimeout(() => el.focus(), 0)}
          />
          <For each={tagSuggestions()}>
            {(t) => (
              <button class="menu-item" onClick={() => chooseTag(t.id)}>
                <IconTag /> {t.name} <span class="text-fg-muted">{app.countForTag(t.id)}</span>
              </button>
            )}
          </For>
          <ul class="list-none divide-y divide-border">
            <For each={hits()}>
              {(h) => (
                <li class="p-2 cursor-pointer hover-bg-surface-2 text-sm rounded-md" onClick={() => choose(h.id)}>
                  {h.title || 'Untitled'}
                </li>
              )}
            </For>
          </ul>
          <Show when={matchingCommands().length > 0}>
            <div class="text-caption text-fg-muted" style={{ margin: '8px 0 4px' }}>Commands</div>
            <For each={matchingCommands()}>
              {(c) => (
                <button class="menu-item" onClick={() => runCommand(c)}>
                  {c.label}
                </button>
              )}
            </For>
          </Show>
          <Show when={query().trim() && hits().length === 0 && tagSuggestions().length === 0 && matchingCommands().length === 0}>
            <div class="text-sm text-fg-muted p-2">No matches.</div>
          </Show>
          <div class="text-caption text-fg-muted mt-3">⌘K / Ctrl+K to toggle · Esc to close</div>
        </div>
      </div>
    </Show>
  );
}
