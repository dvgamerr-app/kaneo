import { queryOptions } from "@tanstack/react-query";
import { getWikiPage, getWikiSettings, listWikiPages } from "@/fetchers/wiki";

export function wikiSettingsOptions(workspaceId: string) {
  return queryOptions({
    queryKey: ["wiki-settings", workspaceId],
    queryFn: () => getWikiSettings(workspaceId),
    enabled: Boolean(workspaceId),
    staleTime: 15_000,
  });
}

export function wikiPagesOptions(workspaceId: string, projectId: string) {
  return queryOptions({
    queryKey: ["project-wiki", workspaceId, projectId],
    queryFn: () => listWikiPages(projectId),
  });
}

export function wikiPageOptions(
  workspaceId: string,
  projectId: string,
  pageId: string,
) {
  return queryOptions({
    queryKey: [...wikiPagesOptions(workspaceId, projectId).queryKey, pageId],
    queryFn: () => getWikiPage(projectId, pageId),
    enabled: Boolean(pageId),
  });
}
