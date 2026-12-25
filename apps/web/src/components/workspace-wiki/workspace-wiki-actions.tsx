import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import {
  Copy,
  Ellipsis,
  FileText,
  FolderInput,
  Hash,
  Link,
  Trash2,
} from "lucide-react";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import type { WikiDraft } from "@/components/project/wiki/wiki-document";
import { ShortcutKeys } from "@/components/shortcuts/shortcut-keys";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  MenuSeparator,
  MenuShortcut,
} from "@/components/ui/menu";
import {
  moveWorkspaceWikiPage,
  removeWorkspaceWikiPage,
  type WorkspaceWikiEntry,
  type WorkspaceWikiPage,
} from "@/fetchers/wiki/workspace";
import { HttpError } from "@/lib/http-error";
import { generateLink } from "@/lib/generate-link";
import { useShortcut } from "@/lib/shortcuts/use-shortcut";
import { toast } from "@/lib/toast";
import {
  workspaceWikiListOptions,
  wikiPageLink,
  workspaceWikiPageOptions,
  workspaceWikiPath,
} from "./workspace-wiki-data";
import { WikiPageDialog, type WikiPageOperation } from "./wiki-page-dialog";
import { useWikiPresentation } from "./use-wiki-presentation";

export function WorkspaceWikiActions({
  workspaceId,
  page,
  pages,
  draft,
  canEdit,
  extraItems,
}: {
  workspaceId: string;
  page: WorkspaceWikiPage;
  pages: WorkspaceWikiEntry[];
  draft: WikiDraft;
  canEdit: boolean;
  extraItems?: ReactNode;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const client = useQueryClient();
  const { share } = useWikiPresentation(page);
  const [dialog, setDialog] = useState<"move" | "delete">();
  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.message(t("common:wiki.copied"));
    } catch {
      toast.error(t("common:wiki.copyFailed"));
    }
  };
  const copyId = () => void copy(page.id);
  const copyTitle = () => void copy(draft.title);
  const copyMarkdown = () =>
    void copy(
      [`# ${draft.title}`, draft.content.trim()].filter(Boolean).join("\n\n"),
    );
  // Editors publish the page when they copy its link; others get the public
  // link if one exists, otherwise the workspace link for members.
  const copyLink = () => {
    if (canEdit) return void share();
    if (page.isPublic && page.shareId)
      return void copy(
        generateLink("/wiki/" + encodeURIComponent(page.shareId)),
      );
    void copy(
      generateLink(`/dashboard/workspace/${workspaceId}/wiki/${page.id}`),
    );
  };
  const openDelete = () => setDialog("delete");
  useShortcut("copyTaskId", copyId, { scope: "view" });
  useShortcut("copyTaskTitle", copyTitle, { scope: "view" });
  useShortcut("copyAsMarkdown", copyMarkdown, { scope: "view" });
  useShortcut("copyPageUrl", copyLink, { scope: "view" });
  useShortcut("deleteTask", openDelete, {
    scope: "view",
    enabled: canEdit && !dialog,
  });
  const update = useMutation({
    mutationFn: async (operation: WikiPageOperation) => {
      if (operation.kind === "delete")
        return removeWorkspaceWikiPage(workspaceId, page.id);
      return moveWorkspaceWikiPage(workspaceId, page.id, operation.parentId);
    },
    onSuccess: async (_, operation) => {
      setDialog(undefined);
      if (operation.kind === "delete") {
        client.removeQueries({
          queryKey: workspaceWikiPageOptions(workspaceId, page.id).queryKey,
        });
        if (page.parentId)
          await navigate({
            ...wikiPageLink(workspaceId, page.parentId),
            ignoreBlocker: true,
          });
        else
          await navigate({
            to: workspaceWikiPath,
            params: { workspaceId },
            ignoreBlocker: true,
          });
      } else {
        void client.invalidateQueries({
          queryKey: workspaceWikiPageOptions(workspaceId, page.id).queryKey,
        });
      }
      void client.invalidateQueries({
        queryKey: workspaceWikiListOptions(workspaceId).queryKey,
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
    <>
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
        <DropdownMenuContent align="end" className="min-w-56">
          <DropdownMenuItem onClick={copyId}>
            <Hash aria-hidden="true" />
            {t("common:wiki.copyPageId")}
            <MenuShortcut>
              <ShortcutKeys id="copyTaskId" tone="muted" />
            </MenuShortcut>
          </DropdownMenuItem>
          <DropdownMenuItem onClick={copyTitle}>
            <Copy aria-hidden="true" />
            {t("common:wiki.copyPageTitle")}
            <MenuShortcut>
              <ShortcutKeys id="copyTaskTitle" tone="muted" />
            </MenuShortcut>
          </DropdownMenuItem>
          <DropdownMenuItem onClick={copyMarkdown}>
            <FileText aria-hidden="true" />
            {t("navigation:shortcuts.items.copyAsMarkdown")}
            <MenuShortcut>
              <ShortcutKeys id="copyAsMarkdown" tone="muted" />
            </MenuShortcut>
          </DropdownMenuItem>
          <DropdownMenuItem onClick={copyLink}>
            <Link aria-hidden="true" />
            {t("navigation:shortcuts.items.copyPageUrl")}
            <MenuShortcut>
              <ShortcutKeys id="copyPageUrl" tone="muted" />
            </MenuShortcut>
          </DropdownMenuItem>
          {canEdit && (
            <>
              {extraItems}
              <MenuSeparator />
              <DropdownMenuItem onClick={() => setDialog("move")}>
                <FolderInput aria-hidden="true" />
                {t("common:wiki.movePage")}
              </DropdownMenuItem>
              <DropdownMenuItem variant="destructive" onClick={openDelete}>
                <Trash2 aria-hidden="true" />
                {t("common:wiki.deletePageAction")}
                <MenuShortcut>
                  <ShortcutKeys id="deleteTask" tone="muted" />
                </MenuShortcut>
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {dialog && (
        <WikiPageDialog
          kind={dialog}
          page={{ ...page, title: draft.title }}
          pages={pages}
          rootLabel={t("common:wiki.title")}
          pending={update.isPending}
          onClose={() => setDialog(undefined)}
          onConfirm={(operation) => update.mutate(operation)}
        />
      )}
    </>
  );
}
