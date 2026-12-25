import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Ellipsis, FolderInput, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/menu";
import {
  WikiPageDialog,
  type WikiPageOperation,
} from "@/components/workspace-wiki/wiki-page-dialog";
import {
  moveWikiPage,
  removeWikiPage,
  type WikiPage,
  type WikiPageSummary,
} from "@/fetchers/wiki";
import { HttpError } from "@/lib/http-error";
import { toast } from "@/lib/toast";
import { wikiPageOptions, wikiPagesOptions } from "./wiki-queries";

// Moves or deletes one page of a project's Wiki.
export function ProjectWikiActions({
  workspaceId,
  page,
  pages,
  title,
  openPage,
}: {
  workspaceId: string;
  page: WikiPage;
  pages: WikiPageSummary[];
  title: string;
  openPage: (pageId?: string, discardDraft?: boolean) => void;
}) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const [dialog, setDialog] = useState<"move" | "delete">();
  const pageKey = wikiPageOptions(
    workspaceId,
    page.projectId,
    page.id,
  ).queryKey;
  const update = useMutation({
    mutationFn: async (operation: WikiPageOperation) => {
      if (operation.kind === "delete")
        await removeWikiPage(page.projectId, page.id);
      else await moveWikiPage(page.projectId, page.id, operation.parentId);
    },
    onSuccess: (_, operation) => {
      setDialog(undefined);
      if (operation.kind === "delete") {
        openPage(page.parentId ?? undefined, true);
        client.removeQueries({ queryKey: pageKey });
      } else {
        client.setQueryData(
          pageKey,
          (latest) => latest && { ...latest, parentId: operation.parentId },
        );
      }
      void client.invalidateQueries({
        queryKey: wikiPagesOptions(workspaceId, page.projectId).queryKey,
        exact: true,
      });
    },
    onError: (error) =>
      toast.error(
        t(
          error instanceof HttpError && error.code === "WIKI_HAS_CHILDREN"
            ? "common:wiki.hasChildren"
            : "common:wiki.actionError",
        ),
      ),
  });

  return (
    <div className="flex justify-end">
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={t("common:wiki.pageActions")}
            />
          }
        >
          <Ellipsis aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => setDialog("move")}>
            <FolderInput aria-hidden="true" />
            {t("common:wiki.movePage")}
          </DropdownMenuItem>
          <DropdownMenuItem
            variant="destructive"
            onClick={() => setDialog("delete")}
          >
            <Trash2 aria-hidden="true" />
            {t("common:wiki.deletePageAction")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {dialog && (
        <WikiPageDialog
          kind={dialog}
          page={{ ...page, title }}
          pages={pages}
          rootLabel={t("common:wiki.projectTitle")}
          pending={update.isPending}
          onClose={() => setDialog(undefined)}
          onConfirm={(operation) => update.mutate(operation)}
        />
      )}
    </div>
  );
}
