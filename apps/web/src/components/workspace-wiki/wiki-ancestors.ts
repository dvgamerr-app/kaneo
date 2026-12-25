import type { WorkspaceWikiEntry } from "@/fetchers/wiki/workspace";

export function wikiAncestors(
  page: WorkspaceWikiEntry,
  byId: Map<string, WorkspaceWikiEntry>,
) {
  const ancestors: WorkspaceWikiEntry[] = [];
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
