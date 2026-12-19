import { describe, expect, it } from 'vitest';
import { contactMarkdown, contactTitle, parseCard, suggestTags, tagSlug, toVCard } from './businessCard';
import { extractHashtags, markdownToHtml } from './markdown';

const CARD_A = `ACME ROBOTICS INC.
Jane Q. Doe
Senior Software Engineer
T +1 (415) 555-0134   M +1 415 555 0199
jane.doe@acmerobotics.com
www.acmerobotics.com
123 Market Street, Suite 400
San Francisco, CA 94105`;

const CARD_B = `NexaSecure Cloud and AI
MICHAEL CHEN
Chief Executive Officer
Mobile: 647-555-0101
Fax: 647-555-0102
mchen @ nexasecure.ai
linkedin.com/in/michaelchen
200 King St W, Toronto, ON M5H 3T4`;

const CARD_C = `Priya Sharma
Realtor | Broker
Sunrise Realty Group
(212) 555-7788
priya.sharma@gmail.com`;

describe('parseCard', () => {
  it('reads a typical US card', () => {
    const f = parseCard(CARD_A);
    expect(f.name).toBe('Jane Q. Doe');
    expect(f.title).toBe('Senior Software Engineer');
    expect(f.company).toBe('ACME ROBOTICS INC.');
    expect(f.phone).toBe('+1 (415) 555-0134');
    expect(f.mobile).toBe('+1 415 555 0199');
    expect(f.email).toBe('jane.doe@acmerobotics.com');
    expect(f.website).toBe('www.acmerobotics.com');
    expect(f.address).toBe('123 Market Street, Suite 400, San Francisco, CA 94105');
  });

  it('handles labels, all-caps names, LinkedIn and OCR spaces around @', () => {
    const f = parseCard(CARD_B);
    expect(f.name).toBe('Michael Chen');
    expect(f.title).toBe('Chief Executive Officer');
    expect(f.company).toBe('NexaSecure Cloud and AI');
    expect(f.mobile).toBe('647-555-0101');
    expect(f.fax).toBe('647-555-0102');
    expect(f.email).toBe('mchen@nexasecure.ai');
    expect(f.linkedin).toBe('linkedin.com/in/michaelchen');
    expect(f.address).toContain('200 King St W');
  });

  it('works without a company domain', () => {
    const f = parseCard(CARD_C);
    expect(f.name).toBe('Priya Sharma');
    expect(f.company).toBe('Sunrise Realty Group');
    expect(f.phone).toBe('(212) 555-7788');
    expect(f.email).toBe('priya.sharma@gmail.com');
  });

  it('falls back to the email domain for the company', () => {
    const f = parseCard('John Smith\nsales director\njohn@bluefin-labs.io');
    expect(f.company).toBe('Bluefin Labs');
  });
});

describe('tags and note', () => {
  it('suggests useful tags that work as hashtags', () => {
    const tags = suggestTags(parseCard(CARD_A));
    expect(tags.slice(0, 2)).toEqual(['contact', 'business-card']);
    expect(tags).toContain('acme-robotics');
    expect(tags).toContain('engineering');
    expect(tags).toContain('san-francisco');
    expect(tags).toContain('follow-up');
    expect(suggestTags(parseCard(CARD_B))).toContain('executive');
    const c = suggestTags(parseCard(CARD_C));
    expect(c).toContain('real-estate');
    expect(c).toContain('personal');
    expect(tagSlug('Café & Co. Ltd')).toBe('cafe-and');
  });

  it('builds a note whose first line holds the tags', () => {
    const f = parseCard(CARD_A);
    const tags = suggestTags(f);
    const md = contactMarkdown(f, tags, '2026-12-19');
    expect(contactTitle(f)).toBe('📇 Jane Q. Doe');
    expect(extractHashtags(md.split('\n')[0], true)).toEqual(tags);
    const html = markdownToHtml(md);
    expect(html).toContain('<table');
    expect(html).toContain('mailto:jane.doe@acmerobotics.com');
    expect(html).toContain('2026-12-19');
  });

  it('makes a vCard', () => {
    const v = toVCard(parseCard(CARD_A));
    expect(v).toContain('FN:Jane Q. Doe');
    expect(v).toContain('N:Doe;Jane Q.;;;');
    expect(v).toContain('EMAIL;TYPE=INTERNET,WORK:jane.doe@acmerobotics.com');
    expect(v).toContain('TEL;TYPE=CELL:+1 415 555 0199');
  });
});
