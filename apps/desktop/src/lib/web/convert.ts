// Import and export formats for the web version. The files match the ones the
// desktop app reads and writes (crates/jotly-export, crates/jotly-import), so
// notes can move between the two.
import { escapeHtml, htmlToText } from '../html';
import { fromBase64, toBase64 } from './crypto';

const TAGS = new Set(
  'p br strong b em i u s strike del mark code pre blockquote hr a ul ol li table thead tbody tr th td h1 h2 h3 h4 h5 h6 img span div sub sup colgroup col'.split(' '),
);
const ATTRS = new Set(
  'href src alt title class colspan rowspan data-task data-type data-checked data-color colwidth width height target rel start'.split(' '),
);
/** Removed with everything inside them; other unknown tags keep their text. */
const DROP = new Set('script style template iframe object embed noscript svg math title head'.split(' '));

/** Keep only the formatting the editor uses (same list as jotly-core's sanitizer). */
export function sanitizeHtml(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  for (const el of [...doc.body.querySelectorAll('*')]) {
    const tag = el.localName;
    if (DROP.has(tag)) { el.remove(); continue; }
    if (!TAGS.has(tag)) { el.replaceWith(...el.childNodes); continue; }
    for (const a of [...el.attributes]) {
      const align = a.name === 'style' && /(?:^|;)\s*text-align:\s*(left|right|center|justify)\b/i.exec(a.value);
      if (align) el.setAttribute('style', `text-align: ${align[1]}`);
      else if (!ATTRS.has(a.name)) el.removeAttribute(a.name);
      else if (a.name === 'href' || a.name === 'src') {
        // Browsers ignore control characters and spaces inside a scheme.
        // eslint-disable-next-line no-control-regex
        const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(a.value.replace(/[\u0000-\u0020]/g, ''))?.[1].toLowerCase();
        const safe = !scheme || ['http', 'https', 'mailto', 'tel'].includes(scheme) || (a.name === 'src' && /^data:image\//i.test(a.value));
        if (!safe) el.removeAttribute(a.name);
      }
    }
  }
  return doc.body.innerHTML;
}

const parse = (html: string) => new DOMParser().parseFromString(html, 'text/html').body;

/** Editor HTML → Markdown. */
export function htmlToMarkdown(html: string): string {
  const text = (n: Node): string => [...n.childNodes].map(inline).join('');
  const wrap = (el: Node, mark: string) => {
    const t = text(el);
    // Marks may not touch spaces: "**bold **" is not bold.
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(t)!;
    return m[2] ? `${m[1]}${mark}${m[2]}${mark}${m[3]}` : t;
  };
  function inline(n: Node): string {
    if (n.nodeType === Node.TEXT_NODE) return (n.textContent ?? '').replace(/\s*\n\s*/g, ' ').replace(/\u00a0/g, ' ');
    if (!(n instanceof Element)) return '';
    switch (n.localName) {
      case 'strong': case 'b': return wrap(n, '**');
      case 'em': case 'i': return wrap(n, '*');
      case 's': case 'del': case 'strike': return wrap(n, '~~');
      case 'mark': return wrap(n, '==');
      case 'code': return `\`${n.textContent}\``;
      case 'br': return '\n';
      case 'a': return `[${text(n)}](${n.getAttribute('href') ?? ''})`;
      case 'img': return `![${n.getAttribute('alt') ?? ''}](${n.getAttribute('src') ?? ''})`;
      default: return text(n);
    }
  }
  const cell = (c: Element) =>
    (c.children.length ? [...c.childNodes].map((n) => inline(n)).filter((t) => t.trim()).join('<br>') : text(c))
      .replace(/\n/g, '<br>').replace(/\|/g, '\\|').trim();
  const indent = (s: string, by: string) => s.replace(/\n(?=[^\n])/g, `\n${by}`);
  const isBlock = (n: Node) => n instanceof Element && /^(p|div|h[1-6]|ul|ol|pre|blockquote|hr|table)$/.test(n.localName);

  function block(el: Element): string {
    const h = /^h([1-6])$/.exec(el.localName);
    if (h) return `${'#'.repeat(Math.min(Number(h[1]), 4))} ${text(el).trim()}`;
    switch (el.localName) {
      case 'ul': case 'ol': {
        let n = Number(el.getAttribute('start')) || 1;
        return [...el.children].map((li) => {
          const checked = li.getAttribute('data-checked');
          const mark = checked !== null ? `- [${checked === 'true' ? 'x' : ' '}] ` : el.localName === 'ol' ? `${n++}. ` : '- ';
          return mark + indent(blocks(li, '\n'), '  ');
        }).join('\n');
      }
      case 'pre': return `\`\`\`${/language-([\w+-]+)/.exec(el.querySelector('code')?.className ?? '')?.[1] ?? ''}\n${(el.textContent ?? '').replace(/\n$/, '')}\n\`\`\``;
      case 'blockquote': return blocks(el, '\n\n').split('\n').map((l) => `> ${l}`.trimEnd()).join('\n');
      case 'hr': return '---';
      case 'table': {
        const rows = [...el.querySelectorAll('tr')].map((r) => `| ${[...r.children].map(cell).join(' | ')} |`);
        const cols = el.querySelector('tr')?.children.length ?? 0;
        if (rows.length) rows.splice(1, 0, `|${' --- |'.repeat(cols)}`);
        return rows.join('\n');
      }
      default: return blocks(el, '\n\n');
    }
  }
  function blocks(el: Element, gap: string): string {
    const out: string[] = [];
    let run = '';
    const flush = () => { if (run.trim()) out.push(run.trim()); run = ''; };
    for (const n of el.childNodes) {
      if (isBlock(n)) { flush(); out.push(block(n as Element)); } else run += inline(n);
    }
    flush();
    return out.filter(Boolean).join(gap);
  }
  return blocks(parse(html), '\n\n');
}

export interface ExportNote {
  title: string;
  html: string;
  created: string;
  updated: string;
  tags: string[];
  files: { filename: string; mime: string; data: Uint8Array }[];
}

export const toMarkdownFile = (n: ExportNote) => `# ${n.title}\n\n${htmlToMarkdown(n.html)}\n`;
export const toTextFile = (n: ExportNote) => `${n.title}\n\n${htmlToText(n.html)}\n`;

export function toHtmlFile(n: ExportNote): string {
  const date = (iso: string) => escapeHtml(new Date(iso).toLocaleString());
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>${escapeHtml(n.title)}</title>
<style>
body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;line-height:1.6;padding:24px;color:#121721;background:#fff}
h1{font-size:30px;margin-bottom:8px}h2{font-size:24px}h3{font-size:20px}
.meta{color:#626d84;font-size:13px;margin-bottom:16px}img{max-width:100%}
ul[data-type=taskList]{list-style:none;padding-left:4px}ul[data-type=taskList] p{display:inline}
li[data-checked]::before{content:"☐ "}li[data-checked=true]::before{content:"☑ "}
table{border-collapse:collapse}td,th{border:1px solid #dadee7;padding:4px 8px}pre{background:#f3f4f7;padding:8px;border-radius:6px;white-space:pre-wrap}
blockquote{border-left:3px solid #6e8137;margin-left:0;padding-left:12px;color:#444}mark{background:#e9f0c8}
</style>
</head>
<body>
<h1>${escapeHtml(n.title)}</h1>
<div class="meta">Created: ${date(n.created)} | Updated: ${date(n.updated)}</div>
${sanitizeHtml(n.html)}
</body>
</html>`;
}

/** Characters XML can't hold, which would make the whole file unreadable. */
// eslint-disable-next-line no-control-regex
const xmlText = (s: string) => escapeHtml(s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, ''));

export function toEnex(notes: ExportNote[]): string {
  const xhtml = (html: string) => {
    const x = new XMLSerializer().serializeToString(parse(sanitizeHtml(html)));
    // eslint-disable-next-line no-control-regex
    return x.replace(/^<body[^>]*?(\/>|>)/, '').replace(/<\/body>$/, '').replace(/\]\]>/g, ']]&gt;').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
  };
  const body = notes.map((n) => `<note>
<title>${xmlText(n.title)}</title>
<content><![CDATA[<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE en-note SYSTEM "http://xml.evernote.com/pub/enml2.dtd">
<en-note>${xhtml(n.html)}</en-note>]]></content>
<created>${n.created}</created>
<updated>${n.updated}</updated>
${n.tags.map((t) => `<tag>${xmlText(t)}</tag>\n`).join('')}${n.files.map((f) => `<resource><data encoding="base64">${toBase64(f.data)}</data><mime>${xmlText(f.mime)}</mime><resource-attributes><file-name>${xmlText(f.filename)}</file-name></resource-attributes></resource>\n`).join('')}</note>
`).join('');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE en-export SYSTEM "http://xml.evernote.com/pub/enml2.dtd">\n<en-export>\n${body}</en-export>\n`;
}

/** Evernote's note markup → editor HTML. */
export function enmlToHtml(enml: string): string {
  const src = enml
    .replace(/<\?xml[^>]*\?>/g, '')
    .replace(/<!DOCTYPE[^>]*>/gi, '')
    // HTML parsers don't know these tags can close themselves.
    .replace(/<(en-todo|en-media|en-note|div|p|span|a|td|th)\b([^>]*?)\/>/gi, '<$1$2></$1>');
  const body = parse(src);
  for (const media of body.querySelectorAll('en-media')) {
    const p = document.createElement('p');
    const em = p.appendChild(document.createElement('em'));
    em.textContent = `[Attachment: ${media.getAttribute('type') ?? 'file'}]`;
    media.replaceWith(p, ...media.childNodes);
  }
  for (const todo of body.querySelectorAll('en-todo')) {
    const checked = todo.getAttribute('checked') === 'true';
    const line = todo.parentElement?.closest('div, p');
    todo.replaceWith(...todo.childNodes);
    if (!line || line.querySelector('div, p, ul, ol, table, en-todo')) {
      (line ?? body).prepend(checked ? '☑ ' : '☐ ');
      continue;
    }
    const before = line.previousElementSibling;
    const list = before?.matches('ul[data-type=taskList]') ? before : document.createElement('ul');
    list.setAttribute('data-type', 'taskList');
    const li = list.appendChild(document.createElement('li'));
    li.setAttribute('data-type', 'taskItem');
    li.setAttribute('data-checked', String(checked));
    li.appendChild(document.createElement('p')).append(...line.childNodes);
    if (list === before) line.remove();
    else line.replaceWith(list);
  }
  return sanitizeHtml(body.innerHTML).trim();
}

/** `20260131T101500Z` (Evernote) or an ISO date. */
function enexDate(text: string | null | undefined): string | null {
  const m = /^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z?$/.exec(text?.trim() ?? '');
  const d = new Date(m ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}Z` : text?.trim() ?? '');
  return isNaN(d.getTime()) ? null : d.toISOString();
}

export function parseEnex(xml: string): { notes: ExportNote[]; warnings: string[] } {
  const doc = new DOMParser().parseFromString(xml.replace(/^\uFEFF/, '').replace(/<!DOCTYPE\s+en-export[^>[]*(\[[^\]]*\])?[^>]*>/i, ''), 'text/xml');
  if (doc.querySelector('parsererror')) throw new Error('This is not a valid .enex file');
  const warnings: string[] = [];
  const notes = [...doc.getElementsByTagName('note')].map((el): ExportNote => {
    const child = (name: string, of: Element = el) => [...of.children].find((c) => c.localName === name)?.textContent;
    const created = enexDate(child('created')) ?? new Date().toISOString();
    const files: ExportNote['files'] = [];
    for (const r of [...el.children].filter((c) => c.localName === 'resource')) {
      const filename = r.getElementsByTagName('file-name')[0]?.textContent || 'attachment';
      let data = new Uint8Array();
      try { data = fromBase64(child('data', r) ?? ''); } catch { /* reported below */ }
      if (data.length) files.push({ filename, mime: child('mime', r)?.trim() || 'application/octet-stream', data });
      else warnings.push(`attachment '${filename}' had no data and was skipped`);
    }
    return {
      title: child('title')?.trim() || 'Untitled',
      html: enmlToHtml(child('content') ?? ''),
      created,
      updated: enexDate(child('updated')) ?? created,
      tags: [...el.children].filter((c) => c.localName === 'tag').map((t) => t.textContent?.trim() ?? '').filter(Boolean),
      files,
    };
  });
  if (!notes.length) throw new Error('No notes found in this .enex file');
  return { notes, warnings };
}

export const safeFilename = (title: string) => title.replace(/[^\p{L}\p{N} _-]/gu, '_').trim().slice(0, 120) || 'Untitled';
