import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  setWikiPresentation,
  type WorkspaceWikiPage,
} from "@/fetchers/wiki/workspace";
import { toast } from "@/lib/toast";
import type { ChildrenPlacement, ChildrenSort } from "./wiki-children-layout";
import { storeSavedWikiPage } from "./workspace-wiki-data";

type Change = {
  childrenLabel?: string | null;
  childrenPlacement?: ChildrenPlacement;
  childrenSort?: ChildrenSort;
};

// Saves how one page lists its children: title, position and sort order.
export function useWikiChildrenSettings(page: WorkspaceWikiPage) {
  const { t } = useTranslation();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (change: Change) =>
      setWikiPresentation(page.workspaceId, page.id, change),
    onSuccess: (updated) => storeSavedWikiPage(client, updated),
    onError: () => toast.error(t("common:wiki.actionError")),
  });
}
