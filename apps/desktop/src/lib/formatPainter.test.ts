import { describe, expect, it } from 'vitest';
import { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import Highlight from '@tiptap/extension-highlight';
import TextAlign from '@tiptap/extension-text-align';
import { copyFormat, paintFormat, wordAt } from './formatPainter';

const make = (content: string) =>
  new Editor({ content, extensions: [StarterKit.configure({ trailingNode: false }), Highlight, TextAlign.configure({ types: ['heading', 'paragraph'] })] });
const at = (ed: Editor, text: string) => {
  let pos = -1;
  ed.state.doc.descendants((n, p) => {
    const i = n.isText ? n.text!.indexOf(text) : -1;
    if (pos < 0 && i >= 0) pos = p + i;
  });
  return pos;
};
const select = (ed: Editor, text: string) => ed.commands.setTextSelection({ from: at(ed, text), to: at(ed, text) + text.length });
const paint = (content: string, source: string, target: string) => {
  const ed = make(content);
  select(ed, source);
  const f = copyFormat(ed.state)!;
  select(ed, target);
  const tr = paintFormat(ed.state, f);
  if (tr) ed.view.dispatch(tr);
  return ed.getHTML();
};

describe('format painter', () => {
  it('replaces the old text format with the copied one', () => {
    expect(paint('<p><strong><mark>src</mark></strong></p><p>an <em>old</em> word</p>', 'src', 'old')).toBe(
      '<p><strong><mark>src</mark></strong></p><p>an <strong><mark>old</mark></strong> word</p>',
    );
  });
  it('clears formatting when the source is plain', () => {
    expect(paint('<p>src</p><p>an <em>old</em> word</p>', 'src', 'old')).toBe('<p>src</p><p>an old word</p>');
  });
  it('copies headings and alignment', () => {
    expect(paint('<h2 style="text-align: center">src</h2><p>some line</p>', 'src', 'some')).toBe(
      '<h2 style="text-align: center;">src</h2><h2 style="text-align: center;">some line</h2>',
    );
  });
  it('keeps a heading when only part of it is painted from normal text', () => {
    expect(paint('<p><u>src</u></p><h1>big title</h1>', 'src', 'title')).toBe('<p><u>src</u></p><h1>big <u>title</u></h1>');
  });
  it('leaves link targets alone', () => {
    const html = paint('<p><strong>src</strong></p><p><a href="https://a.example">site</a></p>', 'src', 'site');
    expect(html).toContain('href="https://a.example"');
    expect(html).toContain('<strong>site</strong>');
  });
  it('paints list text without breaking the list', () => {
    expect(paint('<h1><em>src</em></h1><ul><li><p>item</p></li></ul>', 'src', 'item')).toBe(
      '<h1><em>src</em></h1><ul><li><p><em>item</em></p></li></ul>',
    );
  });
  it('paints the word at the cursor', () => {
    const ed = make('<p><strong>src</strong></p><p>one two three</p>');
    select(ed, 'src');
    const f = copyFormat(ed.state)!;
    ed.commands.setTextSelection(at(ed, 'two') + 1);
    ed.view.dispatch(paintFormat(ed.state, f)!);
    expect(ed.getHTML()).toBe('<p><strong>src</strong></p><p>one <strong>two</strong> three</p>');
  });
  it('skips code blocks', () => {
    const ed = make('<pre><code>code</code></pre><p>x</p>');
    select(ed, 'code');
    expect(copyFormat(ed.state)).toBeNull();
    select(ed, 'x');
    const f = copyFormat(ed.state)!;
    select(ed, 'code');
    expect(paintFormat(ed.state, f)).toBeNull();
  });
  it('finds words', () => {
    expect(wordAt("don't stop", 2)).toEqual({ from: 0, to: 5 });
    expect(wordAt('a  b', 2)).toEqual({ from: 2, to: 2 });
  });
});
