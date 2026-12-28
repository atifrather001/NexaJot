/** Same rule as `#name` in crates/jotly-search: the start of a tag, or of a nested part (`ai/deepseek`). */
export function tagMatches(tagName: string, typed: string): boolean {
  const name = tagName.toLowerCase();
  const q = typed.toLowerCase();
  return name.startsWith(q) || name.includes('/' + q);
}

/**
 * Tags to offer while a tag is being typed at the end of a search
 * (`#deepse`, `tag:deepse`; a lone `#` offers all). Exact and shorter names first.
 */
export function suggestTags<T extends { name: string }>(query: string, tags: readonly T[], limit = 8): T[] {
  const typed = /(?:^|\s)(?:#|tag:#?)([^\s"*]*)$/.exec(query)?.[1];
  if (typed === undefined) return [];
  return tags
    .filter((t) => tagMatches(t.name, typed))
    .sort((a, b) => (typed ? a.name.length - b.name.length : 0) || a.name.localeCompare(b.name))
    .slice(0, limit);
}
