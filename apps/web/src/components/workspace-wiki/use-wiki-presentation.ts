import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  setWikiCoverFromUnsplash,
  setWikiPresentation,
  uploadWorkspaceWikiImage,
  type WorkspaceWikiPage,
} from "@/fetchers/wiki/workspace";
import { generateLink } from "@/lib/generate-link";
import { toast } from "@/lib/toast";
import { workspaceWikiPageOptions } from "./workspace-wiki-data";

type Change = {
  coverId?: null;
  coverPosition?: number;
  file?: File;
  isPublic?: boolean;
};

// Cover image and public-link changes for one Wiki page.
export function useWikiPresentation(page: WorkspaceWikiPage) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const store = (updated: WorkspaceWikiPage) =>
    client.setQueryData(
      workspaceWikiPageOptions(page.workspaceId, page.id).queryKey,
      (latest) =>
        latest
          ? {
              ...latest,
              coverId: updated.coverId,
              coverPosition: updated.coverPosition,
              isPublic: updated.isPublic,
              shareId: updated.shareId,
            }
          : updated,
    );
  const unsplash = useMutation({
    mutationFn: (photoId: string) =>
      setWikiCoverFromUnsplash(page.workspaceId, page.id, photoId),
    onSuccess: store,
    onError: () => toast.error(t("common:wiki.actionError")),
  });
  const update = useMutation({
    mutationFn: async (change: Change) => {
      const fields = change.file
        ? {
            coverId: (
              await uploadWorkspaceWikiImage(
                page.workspaceId,
                page.id,
                change.file,
              )
            ).id,
          }
        : {
            coverId: change.coverId,
            coverPosition: change.coverPosition,
            isPublic: change.isPublic,
          };
      return setWikiPresentation(page.workspaceId, page.id, fields);
    },
    onSuccess: store,
    onError: () => toast.error(t("common:wiki.actionError")),
  });

  const share = async () => {
    let shareId = page.shareId;
    if (!page.isPublic || !shareId) {
      try {
        shareId = (await update.mutateAsync({ isPublic: true })).shareId;
      } catch {
        return;
      }
    }
    if (!shareId) return;
    try {
      await navigator.clipboard.writeText(
        generateLink("/wiki/" + encodeURIComponent(shareId)),
      );
      toast.message(t("common:wiki.copied"));
    } catch {
      toast.error(t("common:wiki.copyFailed"));
    }
  };

  return { update, share, unsplash };
}
