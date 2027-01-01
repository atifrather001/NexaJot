import type { Mark, Node as PMNode } from '@tiptap/pm/model';
import { NodeSelection, type EditorState, type Transaction } from '@tiptap/pm/state';

/** The look picked up by the format painter: text formats, plus the style of the line they came from. */
export interface PaintFormat {
  marks: readonly Mark[];
  /** Name and attributes (heading level, alignment) of the source line. */
  block: { type: string; attrs: Record<string, unknown> };
}

// A link is where text goes, not how it looks: never copied, never removed.
const isFormat = (name: string) => name !== 'link';

/** The format at the cursor, or of the first selected text. Null when there is none (an image, a code block). */
export function copyFormat(state: EditorState): PaintFormat | null {
  const { selection } = state;
  if (selection instanceof NodeSelection) return null;
  const { from, to, $from, empty } = selection;
  let block: PMNode | null = null;
  let marks: readonly Mark[] = [];
  if (empty) {
    block = $from.parent;
    marks = state.storedMarks ?? $from.marks();
  } else {
    let firstBlock: PMNode | null = null;
    state.doc.nodesBetween(from, to, (node, pos, parent) => {
      if (block) return false;
      if (node.isTextblock) firstBlock ??= node;
      if (node.isText && Math.min(to, pos + node.nodeSize) > Math.max(from, pos)) {
        block = parent;
        marks = node.marks;
      }
      return true;
    });
    block ??= firstBlock;
  }
  if (!block?.isTextblock || block.type.spec.code) return null;
  return { marks: marks.filter((m) => isFormat(m.type.name)), block: { type: block.type.name, attrs: block.attrs } };
}

/** The word around `offset` in a line, or an empty range when the offset isn't on a word. */
export function wordAt(text: string, offset: number): { from: number; to: number } {
  for (const m of text.matchAll(/[\p{L}\p{M}\p{N}_]+(?:['’-][\p{L}\p{M}\p{N}_]+)*/gu)) {
    if (m.index <= offset && offset <= m.index + m[0].length) return { from: m.index, to: m.index + m[0].length };
  }
  return { from: offset, to: offset };
}

/**
 * Give the selection (or the word at the cursor) the copied format, replacing the format it had.
 * The line style changes when the whole line is painted. A heading always changes the line,
 * since it can't apply to only a few words. Null when there is nothing here to paint.
 */
export function paintFormat(state: EditorState, format: PaintFormat): Transaction | null {
  const { selection, schema, tr } = state;
  if (selection instanceof NodeSelection) return null;
  let ranges = selection.ranges.map((r) => ({ from: r.$from.pos, to: r.$to.pos }));
  if (selection.empty) {
    const { $from } = selection;
    if (!$from.parent.isTextblock) return null;
    const word = wordAt($from.parent.textBetween(0, $from.parent.content.size, undefined, '\ufffc'), $from.parentOffset);
    ranges = [{ from: $from.start() + word.from, to: $from.start() + word.to }];
  }
  const blockType = schema.nodes[format.block.type];
  let painted = false;
  for (const range of ranges) {
    state.doc.nodesBetween(range.from, range.to, (node, pos) => {
      if (!node.isTextblock) return true;
      if (node.type.spec.code) return false;
      const start = pos + 1;
      const end = start + node.content.size;
      const from = Math.max(range.from, start);
      const to = Math.min(range.to, end);
      // A selection can end at the very start or end of a line without covering any of it.
      if (from >= to && node.content.size > 0) return false;
      for (const type of Object.values(schema.marks)) if (isFormat(type.name)) tr.removeMark(from, to, type);
      for (const mark of format.marks) tr.addMark(from, to, mark);
      const whole = from === start && to === end;
      const heading = format.block.type === 'heading';
      if (blockType && (whole || heading)) {
        // Lists and checklists can't hold headings; setBlockType leaves those lines as they are.
        tr.setBlockType(start, end, blockType, { ...node.attrs, ...format.block.attrs });
      }
      if (node.content.size > 0 || heading) painted = true;
      return false;
    });
  }
  return painted ? tr : null;
}
