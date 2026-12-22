import type { App } from '../stores/app';
import { filesFrom } from './images';
import { isMarkdownFile } from './markdown';

/** `over` value for the note list itself (as opposed to a notebook in the sidebar). */
export const DROP_LIST = 'list';

/**
 * Markdown files dragged in from Finder / Explorer: dropping them on a notebook
 * in the sidebar (`data-drop-notebook`) or on the note list (`data-drop-list`)
 * imports them as notes. Returns a function that removes the listeners.
 */
export function installFileDrop(app: App): () => void {
  let clearTimer: number | undefined;
  const isFileDrag = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files');
  const targetOf = (e: DragEvent): string | null => {
    if (!(e.target instanceof Element)) return null;
    const nb = e.target.closest<HTMLElement>('[data-drop-notebook]');
    if (nb) return nb.dataset.dropNotebook ?? null;
    return e.target.closest('[data-drop-list]') ? DROP_LIST : null;
  };
  const clear = () => {
    window.clearTimeout(clearTimer);
    app.setFileDrag(null);
  };
  const onOver = (e: DragEvent) => {
    if (!isFileDrag(e)) return;
    const over = targetOf(e);
    const cur = app.fileDrag();
    if (!cur || cur.over !== over) app.setFileDrag({ over });
    // dragover repeats while files are held over the window. WebKit gives no
    // reliable "left the window" event, so a pause means the drag is gone.
    window.clearTimeout(clearTimer);
    clearTimer = window.setTimeout(clear, 600);
  };
  const onDrop = (e: DragEvent) => {
    if (!isFileDrag(e)) return;
    const over = targetOf(e);
    clear();
    if (!over) return;
    e.preventDefault();
    const f = app.filter();
    const notebookId = over !== DROP_LIST ? over : f.kind === 'notebook' ? f.id : null;
    // The file list is only readable during the event, so take it now.
    void importFiles(app, filesFrom(e.dataTransfer), notebookId);
  };
  document.addEventListener('dragover', onOver);
  document.addEventListener('drop', onDrop);
  return () => {
    clear();
    document.removeEventListener('dragover', onOver);
    document.removeEventListener('drop', onDrop);
  };
}

async function importFiles(app: App, files: File[], notebookId: string | null) {
  const md = files.filter((f) => isMarkdownFile(f.name));
  const skipped = files.length - md.length;
  if (!md.length) {
    app.toast('Only Markdown (.md) and text (.txt) files can be dropped here. To import a folder, use Settings.', 'error');
    return;
  }
  try {
    const payload: { name: string; text: string }[] = [];
    const failed: string[] = [];
    for (const f of md) {
      try { payload.push({ name: f.name, text: await f.text() }); } catch { failed.push(f.name); }
    }
    const r = await app.importMarkdownFiles(payload, { notebookId });
    failed.push(...r.failed);
    if (r.ids.length) {
      app.openFilter(notebookId ? { kind: 'notebook', id: notebookId } : { kind: 'all' });
      app.setSelectedNoteId(r.ids[0]);
      const where = notebookId ? ` into "${app.notebooks().find((n) => n.id === notebookId)?.name ?? 'notebook'}"` : '';
      app.toast(
        `Imported ${r.ids.length} note${r.ids.length === 1 ? '' : 's'}${where}` +
          (skipped ? `. Skipped ${skipped} file${skipped === 1 ? '' : 's'} that ${skipped === 1 ? "isn't" : "aren't"} Markdown or text` : ''),
        'success',
        { label: 'Undo', run: () => void app.trashNotes(r.ids) },
      );
    }
    if (failed.length) app.toast(`Could not import ${failed.slice(0, 3).join('; ')}${failed.length > 3 ? ` and ${failed.length - 3} more` : ''}`, 'error');
  } catch (e) {
    app.fail('Could not import files', e);
  }
}
