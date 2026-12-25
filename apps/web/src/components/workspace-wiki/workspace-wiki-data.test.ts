import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { expect, it } from "vite-plus/test";
import type { WorkspaceWikiPage } from "@/fetchers/wiki/workspace";
import {
  storeSavedWikiPage,
  workspaceWikiPageOptions,
} from "./workspace-wiki-data";

it("keeps the saved text when an older refresh finishes after the save", async () => {
  const client = new QueryClient();
  const { queryKey } = workspaceWikiPageOptions("w1", "p1");
  const old = {
    id: "p1",
    workspaceId: "w1",
    content: "old",
    revision: 1,
    updatedAt: "1",
  };
  const saved = {
    ...old,
    content: "new",
    revision: 2,
    updatedAt: "2",
  } as WorkspaceWikiPage;
  client.setQueryData(queryKey, old as WorkspaceWikiPage);
  const refreshes: ((page: WorkspaceWikiPage) => void)[] = [];
  const stop = new QueryObserver(client, {
    queryKey,
    staleTime: Number.POSITIVE_INFINITY,
    queryFn: () =>
      new Promise<WorkspaceWikiPage>((resolve) => {
        refreshes.push(resolve);
      }),
  }).subscribe(() => {});
  void client.invalidateQueries({ queryKey });

  await storeSavedWikiPage(client, saved);
  refreshes[0]?.(old as WorkspaceWikiPage);
  await new Promise((resolve) => setTimeout(resolve, 0));

  expect(client.getQueryData(queryKey)).toEqual(saved);
  // The dropped refresh is asked again: it may have carried someone else's edit.
  expect(refreshes).toHaveLength(2);
  stop();
  client.clear();
});
