import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "@tanstack/react-router";
import { ChevronRight, Ellipsis, FolderPlus, Plus } from "lucide-react";
import { useEffect, useState, type DragEvent } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/menu";
import {
  SidebarGroup,
  SidebarGroupLabel,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  useCreateWorkspaceWikiPage,
  useWorkspaceWiki,
  workspaceWikiListOptions,
  workspaceWikiPageOptions,
} from "@/components/workspace-wiki/workspace-wiki-data";
import {
  wikiDragType,
  WorkspaceWikiTree,
} from "@/components/workspace-wiki/workspace-wiki-tree";
import { moveWorkspaceWikiPage } from "@/fetchers/wiki/workspace";
import { toast } from "@/lib/toast";
import useActiveWorkspace from "@/hooks/queries/workspace/use-active-workspace";

export function NavWiki() {
  const { t } = useTranslation();
  const { data: workspace } = useActiveWorkspace();
  const workspaceId = workspace?.id ?? "";
  const { enabled, list } = useWorkspaceWiki(workspaceId);
  const create = useCreateWorkspaceWikiPage(workspaceId);
  const queryClient = useQueryClient();
  const move = useMutation({
    mutationFn: ({
      pageId,
      parentId,
      beforeId,
    }: {
      pageId: string;
      parentId: string | null;
      beforeId: string | null;
    }) => moveWorkspaceWikiPage(workspaceId, pageId, parentId, beforeId),
    onSuccess: (moved) => {
      queryClient.setQueryData(
        workspaceWikiPageOptions(workspaceId, moved.id).queryKey,
        moved,
      );
      void queryClient.invalidateQueries({
        queryKey: workspaceWikiListOptions(workspaceId).queryKey,
        exact: true,
      });
    },
    onError: () => toast.error(t("common:wiki.actionError")),
  });
  const { isMobile, setOpenMobile } = useSidebar();
  const { pathname } = useLocation();
  const isWikiRoute = /\/wiki(\/|$)/.test(pathname);
  const page = pathname.match(/\/wiki\/([^/]+)$/)?.[1];
  const [open, setOpen] = useState(isWikiRoute);
  const [rootDrop, setRootDrop] = useState(false);
  useEffect(() => {
    // A drag can end outside the sidebar, which never fires leave/drop on it.
    const reset = () => setRootDrop(false);
    window.addEventListener("dragend", reset);
    window.addEventListener("drop", reset);
    return () => {
      window.removeEventListener("dragend", reset);
      window.removeEventListener("drop", reset);
    };
  }, []);

  if (!enabled || list.isError) return null;

  const canMove = list.data?.canEdit === true;
  const dragOverRoot = (event: DragEvent<HTMLElement>) => {
    if (!canMove || !event.dataTransfer.types.includes(wikiDragType)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
  };
  const dropOnRoot = (event: DragEvent<HTMLElement>) => {
    setRootDrop(false);
    const pageId = event.dataTransfer.getData(wikiDragType);
    if (!canMove || !pageId) return;
    event.preventDefault();
    move.mutate({ pageId, parentId: null, beforeId: null });
  };
  // Dropping on the "Wiki" heading puts the page first at the top level.
  const dropOnHeading = (event: DragEvent<HTMLElement>) => {
    const pageId = event.dataTransfer.getData(wikiDragType);
    if (!canMove || !pageId) return;
    event.preventDefault();
    const first = list.data?.pages.find(
      (entry) => entry.parentId === null && entry.id !== pageId,
    );
    move.mutate({ pageId, parentId: null, beforeId: first?.id ?? null });
  };

  function closeMobile() {
    if (isMobile) setOpenMobile(false);
  }

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <SidebarGroup className="gap-1 p-2 pt-1 group-data-[collapsible=icon]:hidden">
        <div
          className="flex h-7 min-w-0 items-center gap-0.5"
          onDragOver={dragOverRoot}
          onDrop={dropOnHeading}
        >
          <CollapsibleTrigger
            className="data-panel-open:[&_svg]:rotate-90"
            render={
              <SidebarGroupLabel className="h-7 min-w-0 flex-1 cursor-pointer justify-start gap-1 px-0 text-sidebar-accent-foreground" />
            }
          >
            <span>{t("common:wiki.title")}</span>
            <ChevronRight
              aria-hidden="true"
              className="size-3.5 text-sidebar-foreground/60 transition-transform duration-200"
            />
          </CollapsibleTrigger>
          {open && list.data?.canEdit && (
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="size-6 shrink-0"
                    aria-label={t("common:wiki.wikiActions")}
                  />
                }
              >
                <Ellipsis aria-hidden="true" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  disabled={create.isPending}
                  onClick={() =>
                    create.mutate({ kind: "page" }, { onSuccess: closeMobile })
                  }
                >
                  <Plus aria-hidden="true" />
                  {t("common:wiki.newPage")}
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabled={create.isPending}
                  onClick={() =>
                    create.mutate(
                      { kind: "folder" },
                      { onSuccess: closeMobile },
                    )
                  }
                >
                  <FolderPlus aria-hidden="true" />
                  {t("common:wiki.newFolder")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
        <CollapsiblePanel className="-m-1 p-1">
          <nav
            aria-label={t("common:wiki.title")}
            onDragOverCapture={(event) => {
              if (!canMove || !event.dataTransfer.types.includes(wikiDragType))
                return;
              setRootDrop(
                !(event.target as HTMLElement).closest("[data-wiki-row]"),
              );
            }}
            onDragOver={dragOverRoot}
            onDragLeave={(event) => {
              if (
                !(event.relatedTarget instanceof Node) ||
                !event.currentTarget.contains(event.relatedTarget)
              )
                setRootDrop(false);
            }}
            onDrop={dropOnRoot}
          >
            {list.isPending ? (
              <p
                role="status"
                className="px-2 py-1 text-xs text-muted-foreground"
              >
                {t("common:wiki.loading")}
              </p>
            ) : !list.data?.pages.length ? (
              <p className="px-2 py-1 text-xs text-muted-foreground">
                {t("common:wiki.noPages")}
              </p>
            ) : (
              <WorkspaceWikiTree
                workspaceId={workspaceId}
                pages={list.data.pages}
                selectedId={page}
                onNavigate={closeMobile}
                onMove={
                  list.data.canEdit && !move.isPending
                    ? (pageId, parentId, beforeId) =>
                        move.mutate({ pageId, parentId, beforeId })
                    : undefined
                }
              />
            )}
            {canMove && (
              <div aria-hidden="true" className="h-8 pt-1">
                {rootDrop && (
                  <div className="mx-1.5 h-0.5 rounded-full bg-ring" />
                )}
              </div>
            )}
          </nav>
        </CollapsiblePanel>
      </SidebarGroup>
    </Collapsible>
  );
}
