// The built-in templates, read from the desktop app's own list so there is one copy.
import source from '../../../../../crates/jotly-core/src/template.rs?raw';

export interface BuiltinTemplate {
  name: string;
  body: string;
}

export const builtinTemplates: BuiltinTemplate[] = [
  // The strings only use escapes that JSON has too.
  ...source.matchAll(/BuiltinTemplate \{\s*name: ("(?:[^"\\]|\\.)*"),\s*body: ("(?:[^"\\]|\\.)*"),\s*\}/g),
].map((m) => ({ name: JSON.parse(m[1]), body: JSON.parse(m[2]) }));

export const templateVariables = (body: string) => ['date', 'time', 'title', 'cursor'].filter((v) => body.includes(`{{${v}}}`));

export function renderTemplate(body: string, title: string, now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const values: Record<string, string> = {
    date: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
    time: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
    title,
    cursor: '',
  };
  return body.replace(/\{\{(date|time|title|cursor)\}\}/g, (_, v: string) => values[v]);
}
