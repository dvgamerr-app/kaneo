import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  setWikiPresentation,
  type WorkspaceWikiPage,
} from "@/fetchers/wiki/workspace";
import type { ChildrenPlacement, ChildrenSort } from "./wiki-children-layout";
import { workspaceWikiPageOptions } from "./workspace-wiki-data";

type Change = {
  childrenLabel?: string | null;
  childrenPlacement?: ChildrenPlacement;
  childrenSort?: ChildrenSort;
};

// Saves how one page lists its children: title, position and sort order.
export function useWikiChildrenSettings(page: WorkspaceWikiPage) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (change: Change) =>
      setWikiPresentation(page.workspaceId, page.id, change),
    onSuccess: (updated) => {
      client.setQueryData(
        workspaceWikiPageOptions(page.workspaceId, page.id).queryKey,
        (latest) =>
          latest
            ? {
                ...latest,
                childrenLabel: updated.childrenLabel,
                childrenPlacement: updated.childrenPlacement,
                childrenSort: updated.childrenSort,
              }
            : updated,
      );
    },
  });
}
