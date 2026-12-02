// Limits mirror the API's tag validation for Wiki page properties.
export const maxWikiTags = 16;
export const maxWikiTagLength = 36;

export function cleanWikiTag(text: string) {
  return text.replaceAll(",", " ").trim().slice(0, maxWikiTagLength).trim();
}

export function addWikiTag(tags: string[], text: string) {
  const tag = cleanWikiTag(text);
  if (!tag || tags.length >= maxWikiTags) return tags;
  if (tags.some((existing) => existing.toLowerCase() === tag.toLowerCase()))
    return tags;
  return [...tags, tag];
}

export const wikiTagColorCount = 8;

// Same tag name, same color everywhere, without storing a color.
export function wikiTagColor(tag: string) {
  let hash = 0;
  for (const char of tag.toLowerCase())
    hash = (hash * 31 + (char.codePointAt(0) ?? 0)) >>> 0;
  return hash % wikiTagColorCount;
}

// Tags already used on other pages, most used first, for suggestions.
export function wikiTagSuggestions(pages: { tags: string[] }[]) {
  const counts = new Map<string, { tag: string; count: number }>();
  for (const page of pages)
    for (const tag of page.tags) {
      const key = tag.toLowerCase();
      const entry = counts.get(key) ?? { tag, count: 0 };
      entry.count += 1;
      counts.set(key, entry);
    }
  return [...counts.values()]
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag))
    .map((entry) => entry.tag);
}
