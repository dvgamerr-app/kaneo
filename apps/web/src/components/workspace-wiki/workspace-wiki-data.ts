import {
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
