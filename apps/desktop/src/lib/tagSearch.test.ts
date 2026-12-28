import { describe, expect, it } from 'vitest';
import { suggestTags } from './tagSearch';

const tags = ['todo', 'deepseek-r1', 'DeepSeek', 'ai/deepseek', 'ideas'].map((name) => ({ name }));
const names = (q: string) => suggestTags(q, tags).map((t) => t.name);

describe('suggestTags', () => {
  it('offers tags that start with what was typed', () => {
    expect(names('#deepse')).toEqual(['DeepSeek', 'ai/deepseek', 'deepseek-r1']);
    expect(names('pricing #DEEP')).toEqual(['DeepSeek', 'ai/deepseek', 'deepseek-r1']);
    expect(names('tag:to')).toEqual(['todo']);
    expect(names('#seek')).toEqual([]);
  });
  it('offers every tag for a lone #', () => {
    expect(names('#')).toHaveLength(5);
  });
  it('offers nothing once the tag is finished or for plain text', () => {
    expect(names('#deepseek pricing')).toEqual([]);
    expect(names('deepse')).toEqual([]);
    expect(names('page#deepse')).toEqual([]);
    expect(names('')).toEqual([]);
  });
});
