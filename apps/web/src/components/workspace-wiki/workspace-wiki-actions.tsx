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
import { ConfirmDialog } from "@/components/settings/confirm-dialog";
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
import { wikiAncestors } from "./wiki-ancestors";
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
  const [destination, setDestination] = useState(page.parentId ?? "");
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
    mutationFn: async (operation: "move" | "delete") => {
      if (operation === "delete")
        return removeWorkspaceWikiPage(workspaceId, page.id);
      return moveWorkspaceWikiPage(workspaceId, page.id, destination || null);
    },
    onSuccess: async (_, operation) => {
      setDialog(undefined);
      if (operation === "delete") {
        client.removeQueries({
          queryKey: workspaceWikiPageOptions(workspaceId, page.id).queryKey,
        });
        if (page.parentId)
          await navigate(wikiPageLink(workspaceId, page.parentId));
        else
          await navigate({
            to: workspaceWikiPath,
            params: { workspaceId },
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

  const byId = new Map(pages.map((entry) => [entry.id, entry]));
  const available =
    dialog === "move"
      ? pages.filter(
          (entry) =>
            entry.id !== page.id &&
            !wikiAncestors(entry, byId).some(
              (ancestor) => ancestor.id === page.id,
            ),
        )
      : [];
  const isMove = dialog === "move";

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
              <DropdownMenuItem
                onClick={() => {
                  setDestination(page.parentId ?? "");
                  setDialog("move");
                }}
              >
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
      <ConfirmDialog
        open={!!dialog}
        onOpenChange={(open) => {
          if (!open) setDialog(undefined);
        }}
        title={t(isMove ? "common:wiki.movePage" : "common:wiki.deletePage")}
        description={t(
          isMove
            ? "common:wiki.moveDescription"
            : "common:wiki.deleteDescription",
          { title: draft.title },
        )}
        pending={update.isPending}
        destructive={!isMove}
        confirmLabel={t(isMove ? "common:wiki.move" : "common:actions.delete")}
        confirmDisabled={isMove && destination === (page.parentId ?? "")}
        onConfirm={() => {
          if (dialog) update.mutate(dialog);
        }}
      >
        {isMove && (
          <label className="grid gap-2 text-sm">
            {t("common:wiki.parentPage")}
            <select
              className="rounded-md border border-border bg-background p-2"
              value={destination}
              onChange={(event) => setDestination(event.target.value)}
            >
              <option value="">{t("common:wiki.title")}</option>
              {available.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {[...wikiAncestors(entry, byId), entry]
                    .map((part) => part.title)
                    .join(" / ")}
                </option>
              ))}
            </select>
          </label>
        )}
      </ConfirmDialog>
    </>
  );
}
