type TreeEntry = { id: string; parentId: string | null };

export function wikiAncestors<Entry extends TreeEntry>(
  page: TreeEntry,
  byId: Map<string, Entry>,
) {
  const ancestors: Entry[] = [];
  const visited = new Set([page.id]);
  let parent = page.parentId;
  while (parent && !visited.has(parent)) {
    const entry = byId.get(parent);
    if (!entry) break;
    visited.add(entry.id);
    ancestors.unshift(entry);
    parent = entry.parentId;
  }
  return ancestors;
}
