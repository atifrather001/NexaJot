// Business card → contact note. Turns the text read from a card photo into
// contact fields, suggests tags, and builds the note (same layout as the
// built-in "Business card" template, so scanned and hand-made contacts match).

import { isHashtagName } from './markdown';

export interface CardFields {
  name: string;
  title: string;
  company: string;
  department: string;
  mobile: string;
  phone: string;
  fax: string;
  email: string;
  website: string;
  linkedin: string;
  address: string;
  /** Where / how you met (typed by the user). */
  metAt: string;
  notes: string;
}

export const EMPTY_CARD: CardFields = {
  name: '', title: '', company: '', department: '', mobile: '', phone: '', fax: '',
  email: '', website: '', linkedin: '', address: '', metAt: '', notes: '',
};

/** Label shown in forms and in the note's table, in order. */
export const CARD_FIELDS: { key: keyof CardFields; label: string; row?: string }[] = [
  { key: 'name', label: 'Name', row: 'Name' },
  { key: 'title', label: 'Job title', row: 'Job title' },
  { key: 'company', label: 'Company', row: 'Company' },
  { key: 'department', label: 'Department', row: 'Department' },
  { key: 'mobile', label: 'Mobile', row: '📱 Mobile' },
  { key: 'phone', label: 'Phone', row: '☎️ Phone' },
  { key: 'fax', label: 'Fax', row: '📠 Fax' },
  { key: 'email', label: 'Email', row: '✉️ Email' },
  { key: 'website', label: 'Website', row: '🌐 Website' },
  { key: 'linkedin', label: 'LinkedIn', row: '💼 LinkedIn' },
  { key: 'address', label: 'Address', row: '🏢 Address' },
];

/** Name of the built-in template that opens the scanner. */
export const BUSINESS_CARD_TEMPLATE = 'Business card';
export function isBusinessCardTemplate(t: { name: string; builtin?: boolean }): boolean {
  return t.name === BUSINESS_CARD_TEMPLATE && t.builtin !== false;
}

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)*\.[A-Z]{2,}/i;
const LINKEDIN_RE = /(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/(?:in|company|pub)\/[A-Za-z0-9_%-]+\/?/i;
const URL_RE = /\b(?:https?:\/\/)?(?:www\.)?[a-z0-9][a-z0-9-]*(?:\.[a-z0-9-]+)*\.(?:com|net|org|io|ai|co|biz|info|us|uk|ca|de|fr|in|au|nl|ch|se|no|es|it|eu|app|dev|tech|cloud|me|pk|ae|sa|sg|jp|nz|ie|za|br|mx|global|agency|studio|consulting|solutions|security|group)(?:\.[a-z]{2})?(?:\/[^\s,;]*)?/i;
const PHONE_RE = /(\+?\(?\d[\d\s().\-/]{6,}\d)(?:\s*(?:x|ext\.?)\s*\d+)?/i;
const FREE_MAIL = /^(gmail|googlemail|yahoo|ymail|hotmail|outlook|live|msn|icloud|me|mac|aol|proton|protonmail|gmx|mail|zoho|yandex)\./i;

const TITLE_WORDS = /\b(ceo|cto|cfo|coo|cio|ciso|cmo|cpo|chief|founder|co-?founder|owner|president|vp|vice|director|head|manager|lead|leader|engineer|developer|architect|designer|analyst|consultant|partner|principal|associate|advisor|adviser|specialist|officer|executive|coordinator|administrator|accountant|attorney|lawyer|counsel|agent|broker|realtor|representative|rep|sales|marketing|recruiter|scientist|researcher|professor|doctor|nurse|therapist|editor|writer|producer|strategist|evangelist|intern|assistant|supervisor|technician|planner|buyer|controller|treasurer|secretary|chair|chairman|chairwoman|md|phd|cpa|pmp|cissp)\b/i;
const COMPANY_WORDS = /\b(inc|inc\.|llc|l\.l\.c|ltd|limited|corp|corporation|co\.|company|gmbh|ag|s\.a\.|plc|pvt|pty|group|holdings|technologies|technology|tech|solutions|systems|labs|software|consulting|partners|associates|agency|studio|studios|ventures|capital|bank|university|college|institute|foundation|clinic|hospital|services|international|global|industries|enterprises|media|networks|security|ai)\b/i;
/** Legal-entity words: a line with one of these is a company, never a job title. */
const COMPANY_SUFFIX = /\b(inc|llc|l\.l\.c|ltd|limited|corp|corporation|gmbh|plc|pvt|pty|holdings|group)\b|\bco\.|\bs\.a\./i;
const ADDRESS_WORDS = /\b(street|st\.?|avenue|ave\.?|road|rd\.?|boulevard|blvd\.?|drive|dr\.?|lane|ln\.?|way|court|ct\.?|place|pl\.?|parkway|pkwy|highway|hwy|suite|ste\.?|floor|fl\.?|building|bldg|tower|plaza|square|p\.?o\.? box|unit)\b/i;
const POSTCODE_RE = /\b(\d{5}(?:-\d{4})?|[A-Z]\d[A-Z]\s?\d[A-Z]\d|[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2})\b/;
const CITY_STATE_RE = /([A-Z][A-Za-z.\- ]+),\s*([A-Z]{2})\b/;
const DEPT_RE = /\b(department|dept\.?|division|team|office of)\b/i;

/** Tidy OCR output: fix common misreads and drop noise lines. */
export function cleanLines(text: string): string[] {
  return text
    .replace(/\r/g, '')
    .split('\n')
    .map((l) =>
      l
        .replace(/[|¦•·]+/g, ' ')
        .replace(/[‘’`]/g, "'")
        .replace(/[“”]/g, '"')
        .replace(/\s*@\s*/g, '@')
        .replace(/\s+/g, ' ')
        .trim(),
    )
    .filter((l) => l.length > 1 && /[\p{L}\p{N}]/u.test(l) && !/^[^\p{L}\p{N}]*$/u.test(l));
}

function titleCase(s: string): string {
  return s.toLowerCase().replace(/(^|[\s\-'])(\p{L})/gu, (_m, a: string, b: string) => a + b.toUpperCase());
}

function digits(s: string): string {
  return s.replace(/\D/g, '');
}

/** Name-looking line: 2–4 words of letters, no digits or @. */
function looksLikeName(l: string): boolean {
  if (/[\d@/:]/.test(l) || l.length > 40) return false;
  const words = l.replace(/[,.]+$/g, '').split(/\s+/);
  if (words.length < 2 || words.length > 4) return false;
  return words.every((w) => /^(\p{Lu}[\p{L}'.-]*|[a-z]{1,3}\.?|\p{Lu}\.)$/u.test(w) || /^\p{Lu}{2,}$/u.test(w));
}

/**
 * Guess contact fields from the text of a card. OCR is imperfect, so this
 * errs on the side of leaving a field empty; the user checks the form.
 */
export function parseCard(text: string): CardFields {
  const out: CardFields = { ...EMPTY_CARD };
  const lines = cleanLines(text);
  const used = new Set<number>();
  const take = (i: number) => used.add(i);

  // Email, LinkedIn, website
  lines.forEach((l, i) => {
    const em = l.match(EMAIL_RE);
    if (em && !out.email) {
      out.email = em[0].replace(/^(e-?mail|email)[:.]?/i, '').toLowerCase();
      if (l.replace(em[0], '').replace(/^(e-?mail|e|email)\s*[:.]?\s*/i, '').trim().length < 3) take(i);
    }
    const li = l.match(LINKEDIN_RE);
    if (li && !out.linkedin) {
      out.linkedin = li[0].replace(/^(https?:\/\/)?(www\.)?/i, '');
      take(i);
      return;
    }
    if (!em) {
      const url = l.match(URL_RE);
      if (url && !out.website && !/linkedin/i.test(url[0])) {
        out.website = url[0].replace(/^(w|web|website|url)\s*[:.]\s*/i, '').replace(/[.,]$/, '').toLowerCase();
        take(i);
      }
    }
  });

  // Phones (labelled first, then by order)
  const unlabelled: string[] = [];
  lines.forEach((l, i) => {
    if (EMAIL_RE.test(l) || URL_RE.test(l) && !PHONE_RE.test(l)) return;
    // A line can hold several numbers: "T 555 123 4567 | F 555 123 4568"
    const parts = l.split(/\s{2,}|(?=\b(?:[TMFCOD]|tel|phone|mobile|mob|cell|fax|office|direct|main|work)\b\s*[:.]?\s*\+?\(?\d)/i);
    let found = false;
    for (const p of parts) {
      const m = p.match(PHONE_RE);
      if (!m) continue;
      const num = m[0].trim();
      const d = digits(num);
      if (d.length < 7 || d.length > 15) continue;
      // Skip what is clearly a postcode + street number, not a phone.
      if (ADDRESS_WORDS.test(l) && !/^\s*(\+|\(|tel|phone|t\b|m\b|o\b)/i.test(p) && d.length < 10) continue;
      found = true;
      const label = p.slice(0, m.index ?? 0).toLowerCase();
      if (/\b(m|mob|mobile|cell|c)\b/.test(label) && !out.mobile) out.mobile = num;
      else if (/\b(f|fax)\b/.test(label) && !out.fax) out.fax = num;
      else if (/\b(t|tel|phone|o|office|d|direct|main|work|p)\b/.test(label) && !out.phone) out.phone = num;
      else unlabelled.push(num);
    }
    if (found) take(i);
  });
  for (const num of unlabelled) {
    if (!out.phone) out.phone = num;
    else if (!out.mobile) out.mobile = num;
    else if (!out.fax) out.fax = num;
  }

  // Address: street lines plus the city/postcode line next to them
  const addr: number[] = [];
  lines.forEach((l, i) => {
    if (used.has(i)) return;
    const street = ADDRESS_WORDS.test(l) && /\d/.test(l);
    const cityLine = POSTCODE_RE.test(l) && /\p{L}{3,}/u.test(l) || CITY_STATE_RE.test(l) && /\d/.test(l);
    if (street || cityLine) addr.push(i);
  });
  if (addr.length) {
    // Keep the first run of neighbouring lines.
    const run = [addr[0]];
    for (const i of addr.slice(1)) if (i - run[run.length - 1] <= 1) run.push(i);
    out.address = run.map((i) => lines[i]).join(', ').replace(/\s*,\s*,/g, ',');
    run.forEach(take);
  }

  // Job title, company, department
  const free = () => lines.map((l, i) => ({ l, i })).filter(({ i }) => !used.has(i));
  for (const { l, i } of free()) {
    if (!out.title && TITLE_WORDS.test(l) && l.split(/\s+/).length <= 8 && !COMPANY_SUFFIX.test(l)) {
      out.title = l;
      take(i);
    }
  }
  for (const { l, i } of free()) {
    if (!out.company && COMPANY_WORDS.test(l) && !looksLikePersonWithTitle(l)) {
      out.company = l;
      take(i);
    } else if (!out.department && DEPT_RE.test(l)) {
      out.department = l;
      take(i);
    }
  }

  // Name: prefer a line that matches the email's local part, then the line
  // just above the job title, then the first name-looking line.
  const local = out.email.split('@')[0]?.toLowerCase().replace(/[^a-z]/g, ' ').trim() ?? '';
  const localParts = local.split(/\s+/).filter((p) => p.length > 1);
  const candidates = free().filter(({ l }) => looksLikeName(l) && !TITLE_WORDS.test(l));
  const byEmail = candidates.find(({ l }) => localParts.some((p) => l.toLowerCase().includes(p)));
  const titleIdx = lines.indexOf(out.title);
  const aboveTitle = titleIdx > 0 ? candidates.find(({ i }) => i === titleIdx - 1 || i === titleIdx + 1) : undefined;
  const pick = byEmail ?? aboveTitle ?? candidates[0];
  if (pick) {
    out.name = /^[\p{Lu}\s.'-]+$/u.test(pick.l) ? titleCase(pick.l) : pick.l;
    take(pick.i);
  }

  // Company from a remaining line matching the email/website domain, else the domain itself.
  if (!out.company) {
    const domain = (out.email.split('@')[1] ?? out.website.replace(/^(https?:\/\/)?(www\.)?/, '')).split('/')[0];
    if (domain && !FREE_MAIL.test(domain)) {
      const word = domain.split('.')[0];
      const line = free().find(({ l }) => l.toLowerCase().replace(/[^a-z0-9]/g, '').includes(word.replace(/[^a-z0-9]/g, '')));
      if (line && line.l.length <= 40) {
        out.company = line.l;
        take(line.i);
      } else {
        out.company = titleCase(word.replace(/-/g, ' '));
      }
    }
  }
  return out;
}

function looksLikePersonWithTitle(l: string): boolean {
  return TITLE_WORDS.test(l) && !COMPANY_SUFFIX.test(l);
}

/** A tag name that also works as a #hashtag (lowercase, words joined by -). */
export function tagSlug(s: string): string {
  const slug = s
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\b(inc|llc|ltd|limited|corp|corporation|co|gmbh|plc|pvt|pty|the)\b\.?/g, ' ')
    .replace(/&/g, ' and ')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '');
  return isHashtagName(slug) ? slug : '';
}

const ROLE_TAGS: [RegExp, string][] = [
  [/\b(ceo|cto|cfo|coo|cio|ciso|cmo|cpo|chief|founder|co-?founder|owner|president|vp|vice president|managing director|partner|principal|chair(man|woman)?)\b/i, 'executive'],
  [/\b(sales|account (executive|manager)|business development|bdr|sdr)\b/i, 'sales'],
  [/\b(marketing|brand|growth|communications|pr)\b/i, 'marketing'],
  [/\b(engineer|engineering|developer|software|devops|architect|cto|it|programmer)\b/i, 'engineering'],
  [/\b(security|ciso|cyber|infosec|soc)\b/i, 'security'],
  [/\b(design|designer|ux|ui|creative)\b/i, 'design'],
  [/\b(product manager|product owner|product)\b/i, 'product'],
  [/\b(finance|cfo|accountant|controller|treasurer|cpa|investment|investor|capital)\b/i, 'finance'],
  [/\b(legal|attorney|lawyer|counsel|paralegal)\b/i, 'legal'],
  [/\b(hr|human resources|recruiter|recruiting|talent|people)\b/i, 'hr'],
  [/\b(consultant|consulting|advisor|adviser)\b/i, 'consulting'],
  [/\b(doctor|dr\.|md|nurse|therapist|clinic|medical|health)\b/i, 'healthcare'],
  [/\b(realtor|real estate|broker)\b/i, 'real-estate'],
  [/\b(professor|teacher|lecturer|university|college|school)\b/i, 'education'],
  [/\b(recruit|hiring)\b/i, 'hiring'],
];

/** Suggested tags for a contact. The first two are always there. */
export function suggestTags(f: CardFields): string[] {
  const tags = ['contact', 'business-card'];
  const add = (t: string) => { if (t && !tags.includes(t)) tags.push(t); };
  if (f.company) add(tagSlug(f.company));
  const roleText = `${f.title} ${f.department}`;
  for (const [re, tag] of ROLE_TAGS) if (re.test(roleText)) add(tag);
  const city = f.address.match(CITY_STATE_RE);
  if (city) add(tagSlug(city[1].split(',').pop()!.trim()));
  if (f.email && FREE_MAIL.test(f.email.split('@')[1] ?? '')) add('personal');
  add('follow-up');
  return tags;
}

/** Markdown-safe cell text. */
function cell(s: string): string {
  return s.replace(/\|/g, '\\|').replace(/\n+/g, ' ').trim();
}

function linkFor(key: keyof CardFields, v: string): string {
  if (!v) return '';
  if (key === 'email') return `[${v}](mailto:${v})`;
  if (key === 'website' || key === 'linkedin') {
    const href = /^https?:\/\//i.test(v) ? v : `https://${v}`;
    return `[${v}](${href})`;
  }
  return v;
}

/** The note's title: name, else company, else "New contact". */
export function contactTitle(f: CardFields): string {
  const who = f.name.trim() || f.company.trim() || 'New contact';
  return `📇 ${who}`;
}

/** Note body (Markdown, without the title heading). */
export function contactMarkdown(f: CardFields, tags: string[], date: string): string {
  const lines: string[] = [];
  lines.push(tags.map((t) => `#${t}`).join(' '));
  lines.push('');
  const role = [f.title, f.company].filter(Boolean).join(' · ');
  if (role) lines.push(`**${cell(role)}**`, '');
  lines.push('## 📇 Contact details', '| Field | Value |', '| --- | --- |');
  for (const { key, row } of CARD_FIELDS) lines.push(`| ${row} | ${cell(linkFor(key, f[key]))} |`);
  lines.push('');
  lines.push('## 🤝 Where we met');
  lines.push(`**Date:** ${date} · **Event / place:** ${cell(f.metAt)} · **Introduced by:** `);
  lines.push('');
  lines.push('## 📝 Notes');
  lines.push(f.notes.trim() || '');
  lines.push('');
  lines.push('## ✅ Follow-up');
  lines.push(f.email ? '- [ ] Send a nice-to-meet-you email' : '- [ ] Get in touch');
  lines.push('- [ ] Connect on LinkedIn');
  lines.push('- [ ] Add to phone contacts / CRM');
  return lines.join('\n') + '\n';
}

/** vCard 3.0 for the contact, so it can be added to Contacts / Outlook. */
export function toVCard(f: CardFields): string {
  const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
  const parts = f.name.trim().split(/\s+/);
  const last = parts.length > 1 ? parts[parts.length - 1] : '';
  const first = parts.length > 1 ? parts.slice(0, -1).join(' ') : parts[0] ?? '';
  const v = ['BEGIN:VCARD', 'VERSION:3.0', `N:${esc(last)};${esc(first)};;;`, `FN:${esc(f.name || f.company || 'Contact')}`];
  if (f.company) v.push(`ORG:${esc(f.company)}${f.department ? ';' + esc(f.department) : ''}`);
  if (f.title) v.push(`TITLE:${esc(f.title)}`);
  if (f.mobile) v.push(`TEL;TYPE=CELL:${f.mobile}`);
  if (f.phone) v.push(`TEL;TYPE=WORK,VOICE:${f.phone}`);
  if (f.fax) v.push(`TEL;TYPE=WORK,FAX:${f.fax}`);
  if (f.email) v.push(`EMAIL;TYPE=INTERNET,WORK:${f.email}`);
  if (f.website) v.push(`URL:${/^https?:/i.test(f.website) ? f.website : 'https://' + f.website}`);
  if (f.linkedin) v.push(`X-SOCIALPROFILE;TYPE=linkedin:${/^https?:/i.test(f.linkedin) ? f.linkedin : 'https://' + f.linkedin}`);
  if (f.address) v.push(`ADR;TYPE=WORK:;;${esc(f.address)};;;;`);
  const note = [f.metAt && `Met at: ${f.metAt}`, f.notes].filter(Boolean).join('\n');
  if (note) v.push(`NOTE:${esc(note)}`);
  v.push('END:VCARD');
  return v.join('\r\n') + '\r\n';
}
