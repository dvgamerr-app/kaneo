import {
  type QueryClient,
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { wikiSettingsOptions } from "@/components/project/wiki/wiki-queries";
import {
  createWorkspaceWikiPage,
  getWorkspaceWikiPage,
  listWorkspaceWiki,
  type WorkspaceWikiPage,
} from "@/fetchers/wiki/workspace";
import { toast } from "@/lib/toast";

export const workspaceWikiPath = "/dashboard/workspace/$workspaceId/wiki";

export function wikiPageLink(workspaceId: string, pageId: string) {
  return {
    to: "/dashboard/workspace/$workspaceId/wiki/$pageId",
    params: { workspaceId, pageId },
  } as const;
}

export function workspaceWikiListOptions(workspaceId: string) {
  return queryOptions({
    queryKey: ["workspace-wiki", workspaceId],
    queryFn: () => listWorkspaceWiki(workspaceId),
  });
}

export function workspaceWikiPageOptions(workspaceId: string, pageId: string) {
  return queryOptions({
    queryKey: ["workspace-wiki", workspaceId, pageId],
    queryFn: () => getWorkspaceWikiPage(workspaceId, pageId),
  });
}

// Copies a saved page into the cached list, which autosave would otherwise
// refetch in full after every pause in typing.
export function updateWikiListEntry(
  client: QueryClient,
  { id, workspaceId, title, icon, tags, updatedAt }: WorkspaceWikiPage,
) {
  client.setQueryData(
    workspaceWikiListOptions(workspaceId).queryKey,
    (list) =>
      list && {
        ...list,
        pages: list.pages.map((entry) =>
          entry.id === id ? { ...entry, title, icon, tags, updatedAt } : entry,
        ),
      },
  );
}

// Every change returns the whole page, so the newest answer wins. A live refresh
// that started before the change would land after it and bring back the old page,
// so drop it, then ask again in case it carried someone else's change.
export async function storeSavedWikiPage(
  client: QueryClient,
  saved: WorkspaceWikiPage,
) {
  const { queryKey } = workspaceWikiPageOptions(saved.workspaceId, saved.id);
  const refreshing = client.isFetching({ queryKey, exact: true }) > 0;
  await client.cancelQueries({ queryKey, exact: true });
  const latest = client.getQueryData(queryKey);
  if (!latest || latest.updatedAt <= saved.updatedAt) {
    client.setQueryData(queryKey, saved);
    updateWikiListEntry(client, saved);
  }
  if (refreshing) void client.invalidateQueries({ queryKey, exact: true });
}

export function useWorkspaceWiki(workspaceId: string) {
  const settings = useQuery(wikiSettingsOptions(workspaceId));
  const enabled =
    settings.data?.instanceEnabled === true && settings.data.workspaceEnabled;
  const list = useQuery({ ...workspaceWikiListOptions(workspaceId), enabled });
  return { settings, enabled, list };
}

export function useCreateWorkspaceWikiPage(workspaceId: string) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: ({
      kind,
      parentId,
    }: {
      kind: "page" | "folder";
      parentId?: string;
    }) =>
      createWorkspaceWikiPage(workspaceId, {
        kind,
        parentId,
        title: t(
          kind === "page"
            ? "common:wiki.untitled"
            : "common:wiki.untitledFolder",
        ),
      }),
    onSuccess: (page) => {
      queryClient.setQueryData(
        workspaceWikiPageOptions(workspaceId, page.id).queryKey,
        page,
      );
      queryClient.setQueryData(
        workspaceWikiListOptions(workspaceId).queryKey,
        (tree) => tree && { ...tree, pages: [...tree.pages, page] },
      );
      void queryClient.invalidateQueries({
        queryKey: workspaceWikiListOptions(workspaceId).queryKey,
        exact: true,
      });
      void navigate(wikiPageLink(workspaceId, page.id));
    },
    onError: () => toast.error(t("common:wiki.createError")),
  });
}
