// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { enmlToHtml, htmlToMarkdown, parseEnex, sanitizeHtml, toEnex } from './convert';
import { deriveKey, randomBytes, seal, unseal } from './crypto';
import { compile, type SearchNote } from './search';
import { builtinTemplates, renderTemplate } from './templates';
import { markdownToHtml } from '../markdown';

const note = (over: Partial<SearchNote> = {}): SearchNote => ({
  id: 'n', title: 'Trip to Málaga', text: 'Book the hotel\nsee #flights, then pack', notebookId: 'nb', notebook: 'My Travel',
  tags: [{ id: 't', name: 'ai/deepseek' }], created: '2026-01-10T00:00:00Z', updated: new Date().toISOString(), mimes: ['image/png'], hasTask: false, ...over,
});
const finds = (q: string, n = note()) => compile(q)?.(n) ?? false;

describe('search', () => {
  it.each([
    'hotel', 'malaga', 'nothing hotel', '"the hotel"', 'hot*', '#deep', '#flights', 'tag:ai', 'notebook:"my travel"', 'notebook: "My Travel"',
    'intitle:trip', 'has:image', 'updated:-7d', 'created:<2026-02-01', 'hotel -beach', '-tag:work',
  ])('finds %s', (q) => expect(finds(q)).toBe(true));
  it.each([
    '', '#', 'hote', '"hotel the"', '"malaga book"', '#beach', 'notebook:work hotel', 'intitle:hotel', 'has:pdf', 'created:-7d', 'hotel -pack', '-tag:ai/deepseek',
  ])('does not find %s', (q) => expect(finds(q)).toBe(false));
});

describe('sanitizeHtml', () => {
  it('drops scripts, handlers and unsafe links', () => {
    expect(sanitizeHtml('<p onclick="x()">a<script>x()</script><svg onload="x()"><p>s</p></svg></p>')).not.toMatch(/onclick|script|svg|onload/);
    expect(sanitizeHtml('<a href=" java\nscript:x()">a</a><img src="data:text/html,x"><a href="https://a.b/">b</a>')).toBe('<a>a</a><img><a href="https://a.b/">b</a>');
  });
  it('keeps editor formatting', () => {
    const html = '<p style="text-align: center">x <mark data-color="#ff0">y</mark></p><ul data-type="taskList"><li data-type="taskItem" data-checked="true"><p>z</p></li></ul>';
    expect(sanitizeHtml(html)).toBe(html);
  });
});

describe('export and import', () => {
  const html =
    '<h2>Plan</h2><p>Some <strong>bold</strong> &amp; <a href="https://a.b/">link</a></p><ul data-type="taskList"><li data-type="taskItem" data-checked="true"><p>done</p></li><li data-type="taskItem" data-checked="false"><p>open</p></li></ul><ol><li><p>one</p></li><li><p>two</p></li></ol><table><tbody><tr><th><p>A</p></th></tr><tr><td><p>1|2</p></td></tr></tbody></table><pre><code>x &lt; y</code></pre>';
  it('writes Markdown', () => {
    expect(htmlToMarkdown(html)).toBe(
      '## Plan\n\nSome **bold** & [link](https://a.b/)\n\n- [x] done\n- [ ] open\n\n1. one\n2. two\n\n| A |\n| --- |\n| 1\\|2 |\n\n```\nx < y\n```',
    );
  });
  it('reads its own .enex back, with tags and files', () => {
    const n = {
      title: 'A & B <c>', html: html + '<p>]]&gt; end<br></p>', created: '2026-01-02T03:04:05.000Z', updated: '2026-01-03T03:04:05.000Z', tags: ['x&y'],
      files: [{ filename: 'a.bin', mime: 'application/x', data: new Uint8Array([0, 255, 7]) }],
    };
    expect(parseEnex(toEnex([n, { ...n, title: 'Second' }]))).toEqual({ notes: [n, { ...n, title: 'Second' }], warnings: [] });
  });
  it('reads Evernote markup and dates', () => {
    expect(enmlToHtml('<?xml version="1.0"?><!DOCTYPE en-note SYSTEM "x"><en-note><div><en-todo checked="true"/>a</div><div><en-todo/>b</div><div>c</div></en-note>')).toBe(
      '<ul data-type="taskList"><li data-type="taskItem" data-checked="true"><p>a</p></li><li data-type="taskItem" data-checked="false"><p>b</p></li></ul><div>c</div>',
    );
    const r = parseEnex('<?xml version="1.0"?><!DOCTYPE en-export SYSTEM "x"><en-export><note><title>T</title><content><![CDATA[<en-note>hi<en-media type="image/png" hash="0"/></en-note>]]></content><created>20260131T101500Z</created></note></en-export>');
    expect(r.notes[0]).toMatchObject({ title: 'T', html: 'hi<p><em>[Attachment: image/png]</em></p>', created: '2026-01-31T10:15:00.000Z' });
    expect(() => parseEnex('not xml')).toThrow();
  });
});

it('locks text with a passphrase', async () => {
  const salt = randomBytes(16);
  const sealed = await seal(await deriveKey('secret', salt, 1000), 'héllo');
  expect(await unseal(await deriveKey('secret', salt, 1000), sealed)).toBe('héllo');
  expect(await unseal(await deriveKey('Secret', salt, 1000), sealed)).toBeNull();
});

it('reads every built-in template from the Rust list', () => {
  expect(builtinTemplates).toHaveLength(24);
  for (const t of builtinTemplates) expect(markdownToHtml(renderTemplate(t.body, t.name))).not.toContain('{{');
});
