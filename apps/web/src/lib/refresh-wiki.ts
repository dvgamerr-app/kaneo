import type { QueryClient, QueryKey } from "@tanstack/react-query";
import type { listWorkspaceWiki } from "@/fetchers/wiki/workspace";

type WikiUpdate = {
  workspaceId: string;
  pageId?: string;
  tree?: boolean;
  updatedAt?: string;
};
type WikiList = Awaited<ReturnType<typeof listWorkspaceWiki>>;

// Queries do not refetch on mount, so an unused copy would come back stale. A
// page that is open while the Wiki is off is "inactive" but still on screen.
function refresh(client: QueryClient, queryKey: QueryKey, exact: boolean) {
  client.removeQueries({
    queryKey,
    exact,
    predicate: (query) => query.getObserversCount() === 0,
  });
  void client.invalidateQueries({ queryKey, exact });
}

// Applies another window's Wiki change. No page means the Wiki setting changed.
export function refreshWiki(
  client: QueryClient,
  { workspaceId, pageId, tree, updatedAt }: WikiUpdate,
) {
  const list = ["workspace-wiki", workspaceId];
  if (!pageId) {
    refresh(client, ["wiki-settings", workspaceId], true);
    refresh(client, list, false);
    return;
  }
  refresh(client, [...list, pageId], true);
  if (tree) return refresh(client, list, true);
  if (!updatedAt) return;
  // Text edits only move the page in "recently updated" lists.
  client.setQueryData<WikiList>(
    list,
    (data) =>
      data && {
        ...data,
        pages: data.pages.map((page) =>
          page.id === pageId ? { ...page, updatedAt } : page,
        ),
      },
  );
}

// Events sent while the socket was down are lost.
export function refreshAllWikis(client: QueryClient) {
  refresh(client, ["wiki-settings"], false);
  refresh(client, ["workspace-wiki"], false);
}
